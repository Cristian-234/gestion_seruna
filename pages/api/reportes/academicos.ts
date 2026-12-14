import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { initialConfig } from '@/lib/config';
import { modularCodeLabels, type SchoolModularCodes } from '@/lib/school-modular-codes';
import { levelLabels, reportTitles, type ReportCell, type ReportFilters, type ReportKind, type ReportOptions } from '@/lib/academic-reports';
import { makeReportExcel, makeReportPdf, type ReportDocument } from '@/lib/academic-report-files';
import { conceptLabel, methods, money, type Method, type TreasuryPayment } from '@/lib/treasury';

const previewLimit = 12;
const exportLimit = 5000;
const numberParam = (min: number, max: number) => z.string().regex(/^\d{1,10}$/)
  .transform(Number).pipe(z.number().int().min(min).max(max));
const filterFields = {
  tipo: z.enum(['matricula', 'calificaciones', 'asistencia', 'pagos']),
  anio: numberParam(2000, 2155),
  nivel: z.enum(['todos', 'primaria', 'secundaria']).default('todos'),
  seccion: numberParam(1, 4294967295).optional(),
  bimestre: numberParam(1, 4).optional(),
  desde: z.string().date().optional(),
  hasta: z.string().date().optional(),
  grupo: z.enum(['estudiantes', 'docentes']).optional(),
  estadoPago: z.enum(['todos', 'vigentes', 'anulados']).optional(),
};
const previewSchema = z.object(filterFields).strict();
const downloadSchema = z.object({ ...filterFields, formato: z.enum(['pdf','excel']) }).strict();
const admissions: Record<string, string> = { nuevo: 'Nuevo', traslado_entrada: 'Traslado de ingreso', reingreso: 'Reingreso', promocion: 'Promoción' };
const statuses: Record<string, string> = { activo: 'Activa', retirado: 'Retirada', trasladado_salida: 'Traslado de salida', egresado: 'Egresada', promovido: 'Promovida' };
const scopeSql = `FROM matriculas m
  JOIN estudiantes e ON e.id=m.id_estudiante AND e.deleted_at IS NULL
  JOIN grados_secciones s ON s.id=m.id_grado_seccion AND s.nivel IN ('primaria','secundaria')`;
const school = `CONCAT(CASE s.nivel WHEN 'primaria' THEN 'Primaria' ELSE 'Secundaria' END,' ',s.grado,'° ',s.seccion)`;
const student = "CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre)";
const scopeWhere = "m.anio=? AND (?='todos' OR s.nivel=?) AND (? IS NULL OR s.id=?)";
const scopeOrder = 's.nivel,s.grado,s.seccion,e.apellido_paterno,e.apellido_materno,e.nombre,e.id';
const markTypes: Record<string, string> = { entrada: 'Entrada', salida: 'Salida', clase: 'Clase' };
const markStates: Record<string, string> = { presente: 'Presente', tardanza: 'Tardanza', ausente: 'Ausente', justificado: 'Justificada' };
const documentTypes: Record<ReportKind, string> = {
  matricula: 'otro', calificaciones: 'reporte_notas', asistencia: 'reporte_asistencia', pagos: 'reporte_pagos',
};
const marked = `DATE_FORMAT(r.fecha,'%Y-%m-%d') AS fecha,r.tipo,r.estado,
  COALESCE(DATE_FORMAT(r.hora_marcacion,'%H:%i'),'') AS hora,
  CASE WHEN r.id_token_qr IS NOT NULL THEN 'QR' WHEN r.id_registro_manual IS NOT NULL THEN 'Manual' ELSE 'Sin origen' END AS origen,
  COUNT(*) OVER() AS total,
  SUM(r.estado='presente') OVER() AS presentes,SUM(r.estado='tardanza') OVER() AS tardanzas,
  SUM(r.estado='ausente') OVER() AS ausencias,SUM(r.estado='justificado') OVER() AS justificadas`;
const filterLevel = "s.nivel IN ('primaria','secundaria') AND (?='todos' OR s.nivel=?) AND (? IS NULL OR s.id=?)";
const dateLabel = (value: string) => value.split('-').reverse().join('/');

async function options(conn: PoolConnection, includeCashYears = false): Promise<ReportOptions> {
  const [anios] = await conn.query<(RowDataPacket & ReportOptions['anios'][number])[]>(
    'SELECT anio,activo FROM anio_escolar_config ORDER BY activo DESC,anio DESC',
  );
  const [secciones] = await conn.query<(RowDataPacket & ReportOptions['secciones'][number])[]>(
    "SELECT id,nivel,grado,seccion,activo FROM grados_secciones WHERE nivel IN ('primaria','secundaria') ORDER BY nivel,grado,seccion",
  );
  const [cashYears] = includeCashYears ? await conn.query<RowDataPacket[]>(`
    SELECT YEAR(UTC_TIMESTAMP()-INTERVAL 5 HOUR) AS anio
    UNION DISTINCT SELECT YEAR(fecha_pago) FROM pagos_estudiantes
    UNION DISTINCT SELECT anio FROM anio_escolar_config ORDER BY anio DESC
  `) : [[]];
  return { anios, secciones, aniosCobro: cashYears.map((row) => Number(row.anio)) };
}

async function details(conn: PoolConnection, filters: ReportFilters, limit: typeof previewLimit | typeof exportLimit) {
  const { anio, nivel, seccion, bimestre, desde, hasta, grupo, estadoPago } = filters;
  const baseParams = [anio, nivel, nivel, seccion ?? null, seccion ?? null];
  let columnas: string[], filas: ReportCell[][], total: number, resumen: string | undefined;
  if (filters.tipo === 'matricula') {
    const [rows] = await conn.execute<RowDataPacket[]>(`
      SELECT e.dni,${student} AS estudiante,${school} AS aula,m.tipo_ingreso,m.estado,
        DATE_FORMAT(m.fecha_matricula,'%Y-%m-%d') AS ingreso,DATE_FORMAT(m.fecha_retiro,'%Y-%m-%d') AS retiro,
        COUNT(*) OVER() AS total
      ${scopeSql} WHERE ${scopeWhere}
      ORDER BY ${scopeOrder} LIMIT ${limit}
    `, baseParams);
    columnas = ['Documento', 'Estudiante', 'Nivel y sección', 'Tipo de ingreso', 'Fecha de matrícula', 'Estado', 'Fecha de retiro'];
    filas = rows.map((r) => [r.dni, r.estudiante, r.aula, admissions[r.tipo_ingreso], r.ingreso, statuses[r.estado], r.retiro ?? '']);
    total = Number(rows[0]?.total ?? 0);
  } else if (filters.tipo === 'calificaciones') {
    const [rows] = await conn.execute<RowDataPacket[]>(`
      SELECT e.dni,${student} AS estudiante,${school} AS aula,a.nombre AS area,c.nombre AS capacidad,
        n.nota,n.conclusion_desc,COUNT(*) OVER() AS total
      ${scopeSql}
      JOIN calificaciones n ON n.id_matricula=m.id
      JOIN capacidades_area c ON c.id=n.id_capacidad
      JOIN areas_curriculares a ON a.id=c.id_area
      WHERE ${scopeWhere} AND n.bimestre=? AND n.nota IS NOT NULL
      ORDER BY ${scopeOrder},a.orden_display,a.nombre,a.id,c.orden,c.id LIMIT ${limit}
    `, [...baseParams, bimestre!]);
    columnas = ['Documento', 'Estudiante', 'Nivel y sección', 'Área', 'Capacidad', 'Nota', 'Conclusión descriptiva'];
    filas = rows.map((r) => [r.dni, r.estudiante, r.aula, r.area, r.capacidad, r.nota, r.conclusion_desc ?? '']);
    total = Number(rows[0]?.total ?? 0);
  } else if (filters.tipo === 'asistencia') {
    const docentes = grupo === 'docentes';
    const [rows] = docentes ? await conn.execute<RowDataPacket[]>(`
      SELECT p.dni,CONCAT_WS(' ',p.apellido_paterno,p.apellido_materno,p.nombre) AS persona,${marked}
      FROM asistencia_docentes r JOIN profesores p ON p.id=r.id_profesor AND p.deleted_at IS NULL
      WHERE r.fecha BETWEEN ? AND ?
      ORDER BY r.fecha,p.apellido_paterno,p.apellido_materno,p.nombre,r.hora_marcacion,r.id LIMIT ${limit}
    `, [desde!, hasta!]) : await conn.execute<RowDataPacket[]>(`
      SELECT e.dni,${student} AS persona,${school} AS aula,${marked}
      FROM registros_asistencia r
      JOIN estudiantes e ON e.id=r.id_estudiante AND e.deleted_at IS NULL
      JOIN matriculas m ON m.id_estudiante=e.id AND m.anio=?
      JOIN grados_secciones s ON s.id=COALESCE(r.id_grado_seccion,m.id_grado_seccion)
      WHERE ${filterLevel} AND r.fecha BETWEEN ? AND ? AND r.fecha>=m.fecha_matricula
        AND (m.fecha_retiro IS NULL OR r.fecha<=m.fecha_retiro)
      ORDER BY r.fecha,${scopeOrder},r.hora_marcacion,r.id LIMIT ${limit}
    `, [...baseParams, desde!, hasta!]);
    columnas = ['Documento', docentes ? 'Docente' : 'Estudiante', ...(docentes ? [] : ['Nivel y sección']),
      'Fecha', 'Marcación', 'Hora', 'Estado', 'Origen'];
    filas = rows.map((r) => [r.dni, r.persona, ...(docentes ? [] : [r.aula]), r.fecha, markTypes[r.tipo], r.hora, markStates[r.estado], r.origen]);
    const counts = rows[0];
    total = Number(counts?.total ?? 0);
    if (counts) resumen = `Marcaciones: ${total} · Presentes: ${counts.presentes} · Tardanzas: ${counts.tardanzas} · Ausencias: ${counts.ausencias} · Justificadas: ${counts.justificadas}`;
  } else {
    const state = estadoPago ?? 'todos';
    const [rows] = await conn.execute<(RowDataPacket & Pick<TreasuryPayment, 'tipo_cuota' | 'mes' | 'anio'>)[]>(`
      SELECT e.dni,${student} AS estudiante,${school} AS aula,c.tipo_cuota,c.mes,c.anio,
        DATE_FORMAT(p.fecha_pago,'%Y-%m-%d %H:%i') AS fecha,p.recibo_numero,p.metodo_pago,p.monto_pagado,p.anulado,
        COUNT(*) OVER() AS total,SUM(IF(p.anulado=0,p.monto_pagado,0)) OVER() AS neto,
        SUM(p.anulado=0) OVER() AS vigentes,SUM(p.anulado=1) OVER() AS anulados
      FROM pagos_estudiantes p JOIN cuotas_estudiante c ON c.id=p.id_cuota
      JOIN matriculas m ON m.id=c.id_matricula JOIN estudiantes e ON e.id=m.id_estudiante
      JOIN grados_secciones s ON s.id=m.id_grado_seccion
      WHERE ${filterLevel} AND p.fecha_pago>=? AND p.fecha_pago<DATE_ADD(?,INTERVAL 1 DAY)
        AND (?='todos' OR p.anulado=?)
      ORDER BY p.fecha_pago,p.id LIMIT ${limit}
    `, [...baseParams.slice(1), desde!, hasta!, state, state === 'anulados' ? 1 : 0]);
    columnas = ['Documento', 'Estudiante', 'Nivel y sección', 'Concepto', 'Fecha de pago', 'Recibo interno', 'Medio', 'Importe (S/)', 'Estado'];
    filas = rows.map((r) => [r.dni, r.estudiante, r.aula, conceptLabel(r), r.fecha, r.recibo_numero,
      methods[r.metodo_pago as Method], Number(r.monto_pagado), r.anulado ? 'Anulado' : 'Vigente']);
    const counts = rows[0];
    total = Number(counts?.total ?? 0);
    if (counts) resumen = `Cobrado neto: ${money(counts.neto)} · Pagos vigentes: ${counts.vigentes} · Anulados: ${counts.anulados}`;
  }
  return { columnas, filas, total, resumen };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const admin = await requireAdmin(conn, req, res);
    if (!admin) return;
    if (req.method === 'GET' && !Object.keys(req.query).length) { res.json(await options(conn, true)); return; }
    const parsed = req.method === 'GET' ? previewSchema.safeParse(req.query) :
      downloadSchema.safeParse(Object.fromEntries(
        Object.entries(req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {})
          .map(([key, value]) => [key, typeof value === 'number' ? String(value) : value]),
      ));
    if (!parsed.success) { res.status(400).json({ error: 'Los filtros del reporte no son válidos.' }); return; }
    const input = parsed.data;
    const { tipo, anio, nivel, seccion, bimestre, desde, hasta, grupo, estadoPago } = input;
    const dated = tipo === 'asistencia' || tipo === 'pagos';
    const docentes = tipo === 'asistencia' && grupo === 'docentes';
    if ((tipo === 'calificaciones' && (!seccion || !bimestre)) || (tipo !== 'calificaciones' && bimestre !== undefined)) {
      res.status(400).json({ error: 'Para calificaciones, seleccione una sección y un bimestre.' }); return;
    }
    if ((!dated && (desde || hasta)) || (tipo !== 'asistencia' && grupo) || (tipo !== 'pagos' && estadoPago) ||
        (docentes && (nivel !== 'todos' || seccion !== undefined))) {
      res.status(400).json({ error: 'Hay filtros que no corresponden a este reporte.' }); return;
    }
    if (dated && (!desde || !hasta || desde > hasta || !desde.startsWith(anio + '-') || !hasta.startsWith(anio + '-'))) {
      res.status(400).json({ error: 'Indique un rango de fechas válido dentro del año seleccionado.' }); return;
    }
    const { anios, secciones } = await options(conn);
    if (tipo !== 'pagos' && !anios.some((y) => y.anio === anio)) { res.status(404).json({ error: 'Año escolar no encontrado.' }); return; }
    const selected = seccion === undefined ? undefined : secciones.find((s) => s.id === seccion && (nivel === 'todos' || s.nivel === nivel));
    if (seccion !== undefined && !selected) { res.status(404).json({ error: 'La sección no pertenece al nivel elegido.' }); return; }
    const periodo = [
      String(anio), docentes ? 'Docentes' : selected ? `${levelLabels[selected.nivel]} ${selected.grado}° ${selected.seccion}` : levelLabels[nivel],
      ...(bimestre ? [`Bimestre ${bimestre}`] : []),
      ...(desde && hasta ? [`${dateLabel(desde)} al ${dateLabel(hasta)}`] : []),
      ...(estadoPago && estadoPago !== 'todos' ? [estadoPago === 'vigentes' ? 'Solo vigentes' : 'Solo anulados'] : []),
    ].join(' · ');
    const { columnas, filas, total, resumen } = await details(conn, input, req.method === 'GET' ? previewLimit : exportLimit);
    const titulo = reportTitles[tipo];
    if (!('formato' in input)) { res.json({ titulo, periodo, columnas, filas, total, resumen }); return; }
    if (!total) { res.status(422).json({ error: 'No hay registros para exportar con esos filtros.' }); return; }
    if (total > exportLimit) { res.status(422).json({ error: 'El reporte supera 5000 filas. Reduzca el rango de fechas o elija una sección.' }); return; }
    const [[institution]] = await conn.query<(RowDataPacket & SchoolModularCodes & { ruc: string; emitido: string })[]>(`
      SELECT ruc,codigo_modular_primaria,codigo_modular_secundaria,DATE_FORMAT(UTC_TIMESTAMP()-INTERVAL 5 HOUR,'%d/%m/%Y') AS emitido
      FROM configuracion_colegio WHERE id=1
    `);
    if (!institution) { res.status(409).json({ error: 'Configure los datos del colegio antes de emitir reportes.' }); return; }
    const report: ReportDocument = {
      tipo, titulo, periodo, columnas, filas, resumen, colegio: initialConfig.name, emitido: institution.emitido,
      membrete: [`RUC: ${institution.ruc}`, ...modularCodeLabels(institution, docentes ? 'docentes' : selected?.nivel ?? nivel)].join(' · '),
    };
    const ext = input.formato === 'pdf' ? 'pdf' : 'xlsx';
    const filename = [tipo, anio, docentes ? 'docentes' : nivel, seccion && `seccion-${seccion}`, bimestre && `bimestre-${bimestre}`,
      desde, hasta, estadoPago && estadoPago !== 'todos' && estadoPago].filter(Boolean).join('-') + '.' + ext;
    const file = input.formato === 'pdf' ? makeReportPdf(report) : await makeReportExcel(report);
    await conn.execute(`
      INSERT INTO documentos_generados (id_usuario,tipo_doc,nombre_archivo,formato,parametros)
      VALUES (?,?,?,?,?)
    `, [admin.id, documentTypes[tipo], filename, input.formato,
      JSON.stringify({ tipo, anio, nivel, seccion, bimestre, desde, hasta, grupo, estadoPago, filas: total })]);
    res.setHeader('Content-Type', input.formato === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(file);
  } catch (error) {
    const code = error instanceof Error && 'code' in error ? error.code : undefined;
    console.error('Error generando reporte académico:', code ?? (error instanceof Error ? error.name : 'operación fallida'));
    res.status(500).json({ error: 'No se pudo generar el reporte.' });
  } finally { conn?.release(); }
}

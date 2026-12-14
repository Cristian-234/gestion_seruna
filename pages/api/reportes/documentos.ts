import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import type { DocumentEnrollment, DocumentSelection } from '@/lib/student-documents';
import { makeStudentDocument, type DocumentGrade, type DocumentSchool } from '@/lib/student-document-pdf';

const id = z.number().int().min(1).max(4294967295);
const term = z.number().int().min(1).max(4);
const idQuery = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(id);
const yearQuery = z.string().regex(/^\d{4}$/).transform(Number).pipe(z.number().int().min(1901).max(2155));
const query = z.union([
  z.object({ matricula: idQuery }).strict(),
  z.object({ anio: yearQuery, q: z.string().trim().min(2).max(120) }).strict(),
  z.object({}).strict(),
]);
const issue = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('certificado_matricula'), matricula: id }).strict(),
  z.object({ tipo: z.literal('boleta_notas'), matricula: id, bimestre: term }).strict(),
]);

const roster = `
  SELECT m.id,m.anio,CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) AS nombre,e.dni,
    s.nivel,s.grado,s.seccion,DATE_FORMAT(m.fecha_matricula,'%Y-%m-%d') AS fecha,
    DATE_FORMAT(m.fecha_retiro,'%Y-%m-%d') AS fechaRetiro,m.estado
  FROM matriculas m JOIN estudiantes e ON e.id=m.id_estudiante AND e.deleted_at IS NULL
  JOIN grados_secciones s ON s.id=m.id_grado_seccion AND s.nivel IN ('primaria','secundaria')
`;

async function enrollment(conn: PoolConnection, matricula: number) {
  const [[row]] = await conn.execute<(RowDataPacket & DocumentEnrollment)[]>(`${roster} WHERE m.id=?`, [matricula]);
  return row;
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
    if (req.method === 'GET') {
      const parsed = query.safeParse(req.query);
      if (!parsed.success) { res.status(400).json({ error: 'Revise los filtros de búsqueda.' }); return; }
      if ('matricula' in parsed.data) {
        const m = await enrollment(conn, parsed.data.matricula);
        if (!m) { res.status(404).json({ error: 'Matrícula no encontrada.' }); return; }
        const [bimestres] = await conn.execute<(RowDataPacket & DocumentSelection['bimestres'][number])[]>(`
          SELECT bimestre,COUNT(*) AS notas FROM v_boleta_notas
          WHERE id_matricula=? AND nota IS NOT NULL GROUP BY bimestre ORDER BY bimestre
        `, [m.id]);
        res.json({ matricula: m, bimestres } satisfies DocumentSelection);
      } else if ('anio' in parsed.data) {
        const { anio, q } = parsed.data;
        const part = '%' + q.replace(/[!%_]/g, '!$&') + '%';
        const [matriculas] = await conn.execute<(RowDataPacket & DocumentEnrollment)[]>(`
          ${roster}
          WHERE m.anio=? AND (
            e.dni LIKE ? ESCAPE '!' OR CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) LIKE ? ESCAPE '!'
            OR CONCAT_WS(' ',e.nombre,e.apellido_paterno,e.apellido_materno) LIKE ? ESCAPE '!'
          )
          ORDER BY e.apellido_paterno,e.apellido_materno,e.nombre,m.id LIMIT 40
        `, [anio, part, part, part]);
        res.json({ matriculas });
      } else {
        const [anios] = await conn.query<RowDataPacket[]>(
          'SELECT anio,activo FROM anio_escolar_config ORDER BY activo DESC,anio DESC',
        );
        res.json({ anios });
      }
      return;
    }

    const parsed = issue.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Indique una matrícula y, para la boleta, un bimestre válido.' }); return; }
    const data = parsed.data;
    const m = await enrollment(conn, data.matricula);
    if (!m) { res.status(404).json({ error: 'Matrícula no encontrada.' }); return; }
    const [[school]] = await conn.query<(RowDataPacket & DocumentSchool)[]>(`
      SELECT ruc,codigo_modular_primaria,codigo_modular_secundaria,ugel,direccion,distrito,nombre_director,
        DATE_FORMAT(UTC_TIMESTAMP()-INTERVAL 5 HOUR,'%Y-%m-%d') AS fechaEmision
      FROM configuracion_colegio WHERE id=1
    `);
    if (!school) { res.status(409).json({ error: 'Configure el membrete del colegio antes de emitir documentos.' }); return; }
    let notas: DocumentGrade[] = [];
    if (data.tipo === 'boleta_notas') {
      [notas] = await conn.execute<(RowDataPacket & DocumentGrade)[]>(`
        SELECT area,capacidad,nota,conclusion_desc FROM v_boleta_notas
        WHERE id_matricula=? AND bimestre=? AND nota IS NOT NULL
        ORDER BY area,cod_area,cod_capacidad,capacidad
      `, [m.id, data.bimestre]);
      if (!notas.length) { res.status(422).json({ error: 'No hay calificaciones registradas para este bimestre.' }); return; }
    }
    const body = data.tipo === 'boleta_notas' ? { bimestre: data.bimestre, filas: notas.length } : { estado: m.estado };
    const filename = data.tipo === 'boleta_notas' ? `boleta-notas-${m.anio}-${m.id}-b${data.bimestre}.pdf` :
      `constancia-matricula-${m.anio}-${m.id}.pdf`;
    await conn.beginTransaction();
    const [log] = await conn.execute<ResultSetHeader>(`
      INSERT INTO documentos_generados (id_usuario,tipo_doc,nombre_archivo,formato,parametros)
      VALUES (?,?,?,'pdf',?)
    `, [admin.id, data.tipo, filename, JSON.stringify({ matricula: m.id, anio: m.anio, ...body })]);
    const folio = `SERUNA-${school.fechaEmision.slice(0, 4)}-${String(log.insertId).padStart(6, '0')}`;
    const pdf = data.tipo === 'boleta_notas' ?
      await makeStudentDocument({ tipo: data.tipo, colegio: school, matricula: m, folio, bimestre: data.bimestre, notas }) :
      await makeStudentDocument({ tipo: data.tipo, colegio: school, matricula: m, folio });
    await conn.commit();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Folio-Documento', folio);
    res.send(pdf);
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    const code = error instanceof Error && 'code' in error ? error.code : undefined;
    console.error('Error emitiendo documento escolar:', code ?? (error instanceof Error ? error.name : 'operación fallida'));
    res.status(500).json({ error: 'No se pudo emitir el documento.' });
  } finally { conn?.release(); }
}

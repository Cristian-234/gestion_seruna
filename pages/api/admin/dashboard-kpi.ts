import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { effectiveDue } from '@/lib/morosidad';
import type { DashboardData, DashboardResponse, DashboardYear } from '@/lib/admin-dashboard';

const numeric = (min: number, max: number) => z.string().regex(/^\d{1,4}$/)
  .transform(Number).pipe(z.number().int().min(min).max(max));
const filterSchema = z.object({
  anio: numeric(2000, 2155).optional(),
  nivel: z.enum(['todos', 'primaria', 'secundaria']).default('todos'),
  mes: numeric(1, 12).optional(),
  bimestre: numeric(0, 4).default('0'),
}).strict();

const schoolLevels = "s.nivel IN ('primaria','secundaria') AND (?='todos' OR s.nivel=?)";
const cohort = `FROM matriculas m
  JOIN grados_secciones s ON s.id=m.id_grado_seccion
  JOIN estudiantes e ON e.id=m.id_estudiante AND e.deleted_at IS NULL
  WHERE m.anio=? AND ${schoolLevels}`;
const cents = (expression: string) => `CAST(COALESCE(${expression},0)*100 AS SIGNED)`;

async function metrics(
  conn: PoolConnection, anios: DashboardYear[], filtros: DashboardData['filtros'], fechaCorte: string,
): Promise<DashboardData> {
  const { anio, nivel, mes, bimestre } = filtros;
  const scope = [anio, nivel, nivel];
  const [enroll] = await conn.execute<(RowDataPacket & DashboardData['matricula'])[]>(`
    SELECT COUNT(*) AS total,COUNT(IF(m.estado='activo',1,NULL)) AS activas,
      COUNT(IF(m.tipo_ingreso='nuevo',1,NULL)) AS nuevas,
      COUNT(IF(m.tipo_ingreso='traslado_entrada',1,NULL)) AS traslados,
      COUNT(IF(m.estado IN ('retirado','trasladado_salida'),1,NULL)) AS salidas,
      COUNT(IF(m.estado IN ('promovido','egresado'),1,NULL)) AS concluidas
    ${cohort}
  `, scope);
  const [sections] = await conn.execute<(RowDataPacket & DashboardData['secciones'][number])[]>(`
    WITH ocupacion AS (
      SELECT m.id_grado_seccion,
        COUNT(IF(m.estado IN ('activo','promovido','egresado'),1,NULL)) AS ocupadas
      ${cohort} GROUP BY m.id_grado_seccion
    )
    SELECT s.id,s.nivel,s.grado,s.seccion,s.turno,s.activo AS activa,s.capacidad_max AS capacidad,
      COALESCE(o.ocupadas,0) AS ocupadas
    FROM grados_secciones s LEFT JOIN ocupacion o ON o.id_grado_seccion=s.id
    WHERE ${schoolLevels} AND (s.activo=1 OR o.id_grado_seccion IS NOT NULL)
    ORDER BY s.nivel,s.grado,s.seccion,s.id
  `, [...scope, nivel, nivel]);
  const [income] = await conn.execute<(RowDataPacket & { mes: number; centimos: number })[]>(`
    WITH grupo AS (SELECT m.id ${cohort})
    SELECT MONTH(p.fecha_pago) AS mes,${cents('SUM(p.monto_pagado)')} AS centimos
    FROM grupo g JOIN cuotas_estudiante c ON c.id_matricula=g.id AND c.estado<>'anulado'
    JOIN pagos_estudiantes p ON p.id_cuota=c.id AND p.anulado=0
    WHERE p.fecha_pago>=? AND p.fecha_pago<? GROUP BY MONTH(p.fecha_pago)
  `, [...scope, `${anio}-01-01`, `${anio + 1}-01-01`]);
  const [receivables] = await conn.execute<(RowDataPacket & DashboardData['cobros']['pension'] & DashboardData['morosidad'] & { vencido: number })[]>(`
    WITH grupo AS (SELECT m.id,m.id_estudiante,m.estado ${cohort}), cuotas AS (
      SELECT c.id,g.id_estudiante,g.estado AS estado_matricula,c.tipo_cuota,c.mes,c.estado,
        c.monto_final,${effectiveDue} AS vence
      FROM grupo g JOIN cuotas_estudiante c ON c.id_matricula=g.id
      WHERE c.anio=? AND c.estado<>'anulado'
    ), abonos AS (
      SELECT p.id_cuota,SUM(p.monto_pagado) AS pagado
      FROM cuotas q JOIN pagos_estudiantes p ON p.id_cuota=q.id AND p.anulado=0
      GROUP BY p.id_cuota
    ), saldo_cuotas AS (
      SELECT q.*,COALESCE(a.pagado,0) AS pagado
      FROM cuotas q LEFT JOIN abonos a ON a.id_cuota=q.id
    ), saldo AS (
      SELECT *,GREATEST(monto_final-pagado,0) AS pendiente,
        estado_matricula='activo' AND estado IN ('pendiente','pagado_parcial') AND vence<? AND monto_final>pagado AS mora,
        tipo_cuota='pension' AND mes=? AND estado_matricula IN ('activo','promovido','egresado') AS pension
      FROM saldo_cuotas
    )
    SELECT ${cents('SUM(IF(pension,monto_final,0))')} AS programado,
      ${cents('SUM(IF(pension,pagado,0))')} AS abonado,${cents('SUM(IF(pension,pendiente,0))')} AS saldo,
      COUNT(DISTINCT IF(mora,id_estudiante,NULL)) AS estudiantes,
      COUNT(IF(mora,1,NULL)) AS cuotas,${cents('SUM(IF(mora,pendiente,0))')} AS vencido
    FROM saldo
  `, [...scope, anio, fechaCorte, mes]);
  const [grades] = await conn.execute<(RowDataPacket & DashboardData['rendimiento'][number])[]>(`
    WITH grupo AS (SELECT m.id,s.nivel ${cohort})
    SELECT ar.id,ar.nombre AS area,g.nivel,
      COUNT(IF(n.nota='AD',1,NULL)) AS ad,COUNT(IF(n.nota='A',1,NULL)) AS a,
      COUNT(IF(n.nota='B',1,NULL)) AS b,COUNT(IF(n.nota='C',1,NULL)) AS c
    FROM grupo g JOIN calificaciones n ON n.id_matricula=g.id
    JOIN capacidades_area cap ON cap.id=n.id_capacidad JOIN areas_curriculares ar ON ar.id=cap.id_area
    WHERE n.nota IS NOT NULL AND (?=0 OR n.bimestre=?)
    GROUP BY g.nivel,ar.id,ar.nombre,ar.orden_display ORDER BY g.nivel,ar.orden_display,ar.nombre
  `, [...scope, bimestre, bimestre]);
  const { programado, abonado, saldo, estudiantes, cuotas, vencido } = receivables[0];
  return {
    anios, filtros, fechaCorte, matricula: enroll[0], secciones: sections,
    cobros: {
      serie: Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, centimos: income.find((r) => r.mes === i + 1)?.centimos ?? 0 })),
      pension: { programado, abonado, saldo },
    },
    morosidad: { estudiantes, cuotas, saldo: vencido }, rendimiento: grades,
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); res.status(405).json({ error: 'Método no permitido.' }); return; }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    if (!await requireAdmin(conn, req, res)) return;
    const input = filterSchema.safeParse(req.query);
    if (!input.success) { res.status(400).json({ error: 'El año, nivel, mes o bimestre no es válido.' }); return; }
    await conn.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await conn.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
    const [years] = await conn.query<(RowDataPacket & DashboardYear)[]>('SELECT anio,activo FROM anio_escolar_config ORDER BY activo DESC,anio DESC');
    const [[clock]] = await conn.query<RowDataPacket[]>("SELECT DATE_FORMAT(UTC_TIMESTAMP()-INTERVAL 5 HOUR,'%Y-%m-%d') AS fecha");
    const fechaCorte: string = clock.fecha;
    const anio = input.data.anio ?? years[0]?.anio;
    if (anio !== undefined && !years.some((y) => y.anio === anio)) {
      await conn.rollback();
      res.status(404).json({ error: 'El año escolar no está configurado.' }); return;
    }
    const mes = input.data.mes ?? (anio === Number(fechaCorte.slice(0, 4)) ? Number(fechaCorte.slice(5, 7)) : 12);
    const data: DashboardResponse = anio === undefined ? { anios: [], fechaCorte, filtros: null } :
      await metrics(conn, years, { ...input.data, anio, mes }, fechaCorte);
    await conn.commit();
    res.json(data);
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    console.error('Error consultando indicadores administrativos:', error instanceof Error ? error.name : 'operación fallida');
    res.status(500).json({ error: 'No se pudieron cargar los indicadores.' });
  } finally { conn?.release(); }
}

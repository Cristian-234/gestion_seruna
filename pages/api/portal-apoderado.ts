import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { guardianModule, type GuardianModule, type LinkedStudent } from '@/lib/guardian-portal';
import { effectiveDue } from '@/lib/morosidad';

const permissions = {
  notas: 'puede_ver_notas', asistencia: 'puede_ver_asistencia', pagos: 'puede_ver_pagos', observaciones: 'puede_ver_obs',
} as const;
const idParam = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().positive().max(4294967295));
const monthParam = z.string().regex(/^\d{1,2}$/).transform(Number).pipe(z.number().int().min(1).max(12));
const linked = `FROM apoderado_estudiante ae JOIN estudiantes e ON e.id=ae.id_estudiante
  JOIN usuarios ue ON ue.id=e.id_usuario AND ue.deleted_at IS NULL AND ue.rol='estudiante'`;
const validLink = 'ae.id_apoderado=? AND ae.activo=1 AND e.deleted_at IS NULL';
const sectionJoin = "JOIN grados_secciones s ON s.id=m.id_grado_seccion AND s.nivel IN ('primaria','secundaria')";

async function directory(conn: PoolConnection, guardian: number) {
  const [students] = await conn.execute<RowDataPacket[]>(`
    SELECT e.id,CONCAT_WS(' ',e.nombre,e.apellido_paterno,e.apellido_materno) AS nombre,ae.parentesco,
      ae.puede_ver_notas,ae.puede_ver_asistencia,ae.puede_ver_pagos,ae.puede_ver_obs
    ${linked} WHERE ${validLink} ORDER BY nombre,e.id
  `, [guardian]);
  const [matriculas] = await conn.execute<(RowDataPacket & LinkedStudent['matriculas'][number])[]>(`
    SELECT m.id,m.id_estudiante,m.anio,m.estado,s.nivel,s.grado,s.seccion
    ${linked} JOIN matriculas m ON m.id_estudiante=e.id ${sectionJoin}
    WHERE ${validLink} ORDER BY m.anio DESC,m.id DESC
  `, [guardian]);
  return students.map((s): LinkedStudent => ({
    id: s.id, nombre: s.nombre, parentesco: s.parentesco,
    permisos: Object.fromEntries(Object.entries(permissions).map(([module, field]) => [module, s[field] === 1])) as LinkedStudent['permisos'],
    matriculas: matriculas.filter((m) => m.id_estudiante === s.id)
      .map(({ id, anio, nivel, grado, seccion, estado }) => ({ id, anio, nivel, grado, seccion, estado })),
  }));
}

async function readModule(conn: PoolConnection, module: GuardianModule, mat: number, month: number | null) {
  if (module === 'notas') {
    const [notas] = await conn.execute<RowDataPacket[]>(`
      SELECT g.id,a.nombre AS area,p.nombre AS capacidad,g.bimestre,g.nota,g.conclusion_desc
      FROM calificaciones g JOIN capacidades_area p ON p.id=g.id_capacidad
      JOIN areas_curriculares a ON a.id=p.id_area
      WHERE g.id_matricula=? AND g.nota IS NOT NULL
      ORDER BY g.bimestre,a.orden_display,a.nombre,p.orden,g.id
    `, [mat]);
    return { notas };
  }
  if (module === 'asistencia') {
    const [asistencia] = await conn.execute<RowDataPacket[]>(`
      SELECT r.id,DATE_FORMAT(r.fecha,'%Y-%m-%d') AS fecha,DATE_FORMAT(r.hora_marcacion,'%H:%i') AS hora,r.tipo,r.estado
      FROM matriculas m JOIN registros_asistencia r ON r.id_estudiante=m.id_estudiante
      WHERE m.id=? AND r.fecha BETWEEN GREATEST(m.fecha_matricula,CAST(CONCAT(m.anio,'-01-01') AS DATE))
        AND LEAST(COALESCE(m.fecha_retiro,CAST(CONCAT(m.anio,'-12-31') AS DATE)),CAST(CONCAT(m.anio,'-12-31') AS DATE))
        AND (? IS NULL OR MONTH(r.fecha)=?)
      ORDER BY r.fecha DESC,r.hora_marcacion DESC,r.id DESC
    `, [mat, month, month]);
    return { asistencia };
  }
  if (module === 'observaciones') {
    const [observaciones] = await conn.execute<RowDataPacket[]>(`
      SELECT id,tipo,bimestre,DATE_FORMAT(created_at,'%Y-%m-%d') AS fecha,contenido
      FROM observaciones_estudiantes WHERE id_matricula=? AND visible_apoderado=1
      ORDER BY created_at DESC,id DESC
    `, [mat]);
    return { observaciones };
  }
  const [cuotas] = await conn.execute<RowDataPacket[]>(`
    SELECT c.id,c.tipo_cuota,c.mes,c.anio,c.monto_final,c.estado,
      DATE_FORMAT(${effectiveDue},'%Y-%m-%d') AS fecha_vencimiento,
      COALESCE(SUM(p.monto_pagado),0.00) AS abonado,
      IF(c.estado='anulado',0.00,GREATEST(c.monto_final-COALESCE(SUM(p.monto_pagado),0.00),0.00)) AS saldo,
      (c.estado IN ('pendiente','pagado_parcial') AND ${effectiveDue}<DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR)
        AND c.monto_final>COALESCE(SUM(p.monto_pagado),0.00)) AS vencida
    FROM cuotas_estudiante c LEFT JOIN pagos_estudiantes p ON p.id_cuota=c.id AND p.anulado=0
    WHERE c.id_matricula=? GROUP BY c.id ORDER BY fecha_vencimiento,c.id
  `, [mat]);
  const [pagos] = await conn.execute<RowDataPacket[]>(`
    SELECT p.id,p.recibo_numero,DATE_FORMAT(p.fecha_pago,'%Y-%m-%d') AS fecha,
      p.monto_pagado,p.metodo_pago,p.anulado,c.tipo_cuota,c.mes,c.anio
    FROM pagos_estudiantes p JOIN cuotas_estudiante c ON c.id=p.id_cuota
    WHERE c.id_matricula=? ORDER BY p.fecha_pago DESC,p.id DESC
  `, [mat]);
  return { cuotas, pagos };
}

async function canReadModule(conn: PoolConnection, guardian: number, mat: number, module: GuardianModule) {
  // The same current-link check protects initial data and later tab requests.
  const [[row]] = await conn.execute<RowDataPacket[]>(`
    SELECT ae.${permissions[module]} AS permitido
    ${linked} JOIN matriculas m ON m.id_estudiante=e.id ${sectionJoin}
    WHERE ${validLink} AND m.id=? LOCK IN SHARE MODE
  `, [guardian, mat]);
  return row?.permitido === 1;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) { res.status(401).json({ error: 'Sesión inválida o expirada.' }); return; }
    if (user.rol !== 'apoderado' || user.profile_id === null) {
      res.status(403).json({ error: 'Esta consulta es para apoderados.' });
      return;
    }
    if (req.query.matricula === undefined && req.query.modulo === undefined) {
      if (req.query.vista !== 'inicio') {
        res.json({ estudiantes: await directory(conn, user.profile_id) });
        return;
      }
      await conn.beginTransaction();
      const estudiantes = await directory(conn, user.profile_id);
      const first = estudiantes[0];
      const mat = first?.matriculas[0]?.id;
      const initialModule = (Object.keys(permissions) as GuardianModule[]).find(item => first?.permisos[item]);
      const inicio = mat && initialModule && await canReadModule(conn, user.profile_id, mat, initialModule)
        ? { matricula: mat, modulo: initialModule, datos: await readModule(conn, initialModule, mat, null) }
        : null;
      await conn.commit();
      res.json({ estudiantes, inicio });
      return;
    }
    const mat = idParam.parse(req.query.matricula);
    const selectedModule = guardianModule.parse(req.query.modulo);
    const month = req.query.mes === undefined ? null : monthParam.parse(req.query.mes);
    await conn.beginTransaction();
    // Check the current link and keep it stable until the read for this module ends.
    if (!await canReadModule(conn, user.profile_id, mat, selectedModule)) {
      await conn.rollback();
      res.status(403).json({ error: 'No tiene permiso para consultar este módulo de la matrícula solicitada.' });
      return;
    }
    const data = await readModule(conn, selectedModule, mat, month);
    await conn.commit();
    res.json(data);
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    if (error instanceof z.ZodError) res.status(400).json({ error: 'Matrícula, módulo o mes inválido.' });
    else {
      console.error('Error en portal de apoderados:', error instanceof Error ? error.name : 'operación fallida');
      res.status(500).json({ error: 'No se pudo cargar la información familiar.' });
    }
  } finally { conn?.release(); }
}

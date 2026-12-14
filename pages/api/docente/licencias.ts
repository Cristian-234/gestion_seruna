import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { academicId } from '@/lib/academico';
import { teacherLeaveInput } from '@/lib/school-leave';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!['GET', 'POST', 'DELETE'].includes(req.method ?? '')) {
    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) return res.status(401).json({ error: 'Sesión inválida o expirada.' });
    if (user.rol !== 'docente' || user.profile_id === null) return res.status(403).json({ error: 'Se requiere una sesión docente.' });
    if (req.method === 'GET') {
      const [rows] = await conn.execute<RowDataPacket[]>(`
        SELECT id,tipo,motivo AS descripcion,DATE_FORMAT(fecha_inicio,'%Y-%m-%d') AS fecha_inicio,
          DATE_FORMAT(fecha_fin,'%Y-%m-%d') AS fecha_fin,
          DATE_FORMAT(created_at,'%Y-%m-%dT%H:%i:%s') AS fecha_solicitud,
          CASE estado WHEN 'aprobada' THEN 'Aprobado' WHEN 'rechazada' THEN 'Rechazado'
            WHEN 'retirada' THEN 'Retirada' ELSE 'Pendiente' END AS estado
        FROM solicitudes_licencia_docentes WHERE id_profesor=? ORDER BY created_at DESC,id DESC
      `, [user.profile_id]);
      return res.json(rows);
    }
    if (req.method === 'POST') {
      const { type, description, startDate, endDate } = teacherLeaveInput.parse(req.body);
      const [result] = await conn.execute<ResultSetHeader>(`
        INSERT INTO solicitudes_licencia_docentes (id_profesor,tipo,fecha_inicio,fecha_fin,motivo)
        VALUES (?,?,?,?,?)
      `, [user.profile_id, type, startDate, endDate, description]);
      return res.status(201).json({ id: result.insertId });
    }
    const { id } = z.object({ id: academicId }).strict().parse(req.body);
    const [result] = await conn.execute<ResultSetHeader>(`
      UPDATE solicitudes_licencia_docentes SET estado='retirada'
      WHERE id=? AND id_profesor=? AND estado='pendiente'
    `, [id, user.profile_id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'No se encontró una solicitud propia pendiente.' });
    return res.json({ id });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.issues[0]?.message ?? 'Solicitud inválida.' });
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    if (code === 'ER_NO_SUCH_TABLE') return res.status(503).json({ error: 'Licencias docentes aún no está habilitado. Contacte con administración.' });
    console.error('Error en licencias docentes:', code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudo completar la operación de licencias.' });
  } finally { conn?.release(); }
}

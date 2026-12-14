import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { academicId } from '@/lib/academico';

const decision = z.object({
  id: academicId, estado: z.enum(['Aprobado', 'Rechazado']), rol: z.enum(['profesor', 'estudiante']),
}).strict();
const dates = `DATE_FORMAT(l.fecha_inicio,'%Y-%m-%d') AS fecha_inicio,
  DATE_FORMAT(l.fecha_fin,'%Y-%m-%d') AS fecha_fin,
  DATE_FORMAT(l.created_at,'%Y-%m-%dT%H:%i:%s') AS fecha_solicitud`;
const status = `CASE l.estado WHEN 'aprobada' THEN 'Aprobado' WHEN 'rechazada' THEN 'Rechazado' ELSE 'Pendiente' END`;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'PUT') {
    res.setHeader('Allow', 'GET, PUT');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const admin = await requireAdmin(conn, req, res);
    if (!admin) return;
    if (req.method === 'GET') {
      const [teachers] = await conn.query<RowDataPacket[]>(`
        SELECT l.id,l.tipo,${dates},${status} AS estado,l.motivo AS descripcion,'profesor' AS rol,
          CONCAT_WS(' ',p.nombre,p.apellido_paterno,p.apellido_materno) AS nombre_personal
        FROM solicitudes_licencia_docentes l JOIN profesores p ON p.id=l.id_profesor
        WHERE l.estado<>'retirada' ORDER BY l.created_at DESC,l.id DESC
      `);
      if (req.query.rol === 'profesor') return res.json(teachers);
      const [students] = await conn.query<RowDataPacket[]>(`
        SELECT l.id,'Permiso escolar' AS tipo,${dates},${status} AS estado,l.motivo AS descripcion,'estudiante' AS rol,
          CONCAT_WS(' ',e.nombre,e.apellido_paterno,e.apellido_materno) AS nombre_personal
        FROM solicitudes_licencia_estudiantes l JOIN estudiantes e ON e.id=l.id_estudiante
        ORDER BY l.created_at DESC,l.id DESC
      `);
      return res.json([...teachers, ...students].sort((a, b) => b.fecha_solicitud.localeCompare(a.fecha_solicitud)));
    }
    const { id, estado, rol } = decision.parse(req.body);
    const table = rol === 'profesor' ? 'solicitudes_licencia_docentes' : 'solicitudes_licencia_estudiantes';
    const [result] = await conn.execute<ResultSetHeader>(`
      UPDATE ${table} SET estado=?,id_revisor=?,fecha_revision=NOW() WHERE id=? AND estado='pendiente'
    `, [estado === 'Aprobado' ? 'aprobada' : 'rechazada', admin.id, id]);
    if (!result.affectedRows) return res.status(409).json({ error: 'La solicitud ya no está pendiente o no está disponible.' });
    return res.json({ id });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'Solicitud o decisión inválida.' });
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    if (code === 'ER_NO_SUCH_TABLE') return res.status(503).json({ error: 'Aplique la migración de licencias docentes.' });
    console.error('Error en revisión de licencias:', code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudieron gestionar las licencias.' });
  } finally { conn?.release(); }
}

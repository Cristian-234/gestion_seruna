import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { taskSubmittedTitle, type StudentTaskInbox, type StudentTaskNotice } from '@/lib/student-task-notices';

const readSchema = z.object({ id: z.string().regex(/^[1-9]\d{0,19}$/)
  .refine((value) => value.length < 20 || value <= '18446744073709551615') }).strict();

const visible = `FROM cursos c
  JOIN grados_secciones gs ON gs.id=c.id_grado_seccion AND gs.activo=1 AND gs.nivel IN ('primaria','secundaria')
  JOIN areas_curriculares a ON a.id=c.id_area AND a.activo=1
  JOIN anio_escolar_config y ON y.anio=c.anio AND y.activo=1
  JOIN tareas t ON t.id_curso=c.id
  JOIN entregas e ON e.id_tarea=t.id AND e.estado<>'pendiente'
  JOIN estudiantes s ON s.id=e.id_estudiante AND s.deleted_at IS NULL
  JOIN matriculas m ON m.id_estudiante=s.id AND m.anio=c.anio AND m.id_grado_seccion=c.id_grado_seccion
  JOIN notificaciones n ON n.id_usuario=? AND n.url_accion=CONCAT('/teacher/courses/',c.id,'/tasks?tarea=',t.id,'&entrega=',e.id)
  WHERE c.id_profesor=? AND c.activo=1 AND n.tipo='otro' AND n.titulo=?`;

async function inbox(conn: PoolConnection, args: (string | number)[]): Promise<StudentTaskInbox> {
  const [rows] = await conn.execute<(RowDataPacket & StudentTaskNotice & { sinLeer: number | string })[]>(`
    SELECT CAST(n.id AS CHAR) AS id,n.tipo,n.url_accion AS href,t.titulo AS tarea,c.nombre AS curso,
      CONCAT_WS(' ',s.apellido_paterno,s.apellido_materno,s.nombre) AS estudiante,
      DATE_FORMAT(n.created_at,'%Y-%m-%d') AS fecha,n.leida,SUM(1-n.leida) OVER () AS sinLeer
    ${visible} ORDER BY n.leida,n.created_at DESC,n.id DESC LIMIT 50
  `, args);
  return {
    sinLeer: Number(rows[0]?.sinLeer ?? 0),
    notificaciones: rows.map(({ id, tipo, href, tarea, curso, fecha, leida, estudiante }) =>
      ({ id, tipo, href, tarea, curso, fecha, leida: Number(leida), estudiante })),
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) return res.status(401).json({ error: 'Sesión inválida o expirada.' });
    if (user.rol !== 'docente' || user.profile_id === null) {
      return res.status(403).json({ error: 'Esta consulta es para docentes.' });
    }
    const args = [user.id, user.profile_id, taskSubmittedTitle];
    if (req.method === 'POST') {
      const input = readSchema.safeParse(req.body);
      if (!input.success) return res.status(400).json({ error: 'Aviso inválido.' });
      const [rows] = await conn.execute<RowDataPacket[]>(`
        SELECT n.id ${visible} AND n.id=CAST(? AS UNSIGNED) LIMIT 1
      `, [...args, input.data.id]);
      if (!rows.length) return res.status(404).json({ error: 'El aviso ya no está disponible.' });
      await conn.execute('UPDATE notificaciones SET leida=1,fecha_lectura=NOW() WHERE id=CAST(? AS UNSIGNED) AND id_usuario=? AND leida=0',
        [input.data.id, user.id]);
    }
    return res.json(await inbox(conn, args));
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    console.error('Error en notificaciones docentes:', code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudieron consultar las notificaciones.' });
  } finally { conn?.release(); }
}

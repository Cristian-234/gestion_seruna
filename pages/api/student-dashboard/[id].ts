import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { assignedCourses, currentEnrollment, currentScope, readStudentOverview, studentCourses } from '@/lib/student-overview';

const nowLima = '(UTC_TIMESTAMP() - INTERVAL 5 HOUR)';

async function dashboard(conn: PoolConnection, id: number) {
  const cursos = await studentCourses(conn, id);
  const [eventos] = await conn.query<RowDataPacket[]>(`
    SELECT id,titulo,DATE_FORMAT(fecha_inicio,'%Y-%m-%dT%H:%i:%s-05:00') AS fecha,tipo
    FROM eventos_escolares WHERE COALESCE(fecha_fin,fecha_inicio)>=${nowLima}
    ORDER BY fecha_inicio,id LIMIT 5
  `);
  const [avisos] = await conn.query<RowDataPacket[]>(`
    SELECT titulo,DATE_FORMAT(fecha_pub,'%Y-%m-%dT%H:%i:%s-05:00') AS fecha
    FROM comunicados WHERE activo=1 AND publico_objetivo IN ('todos','estudiantes')
      AND fecha_pub<=${nowLima} AND (fecha_exp IS NULL OR fecha_exp>=${nowLima})
    ORDER BY fecha_pub DESC,id DESC LIMIT 3
  `);
  const [anuncios] = await conn.execute<RowDataPacket[]>(`
    SELECT n.titulo,DATE_FORMAT(n.created_at,'%Y-%m-%dT%H:%i:%s') AS fecha,c.nombre AS remitente
    ${currentEnrollment} ${assignedCourses} JOIN anuncios_cursos n ON n.id_curso=c.id
    WHERE ${currentScope} ORDER BY n.created_at DESC,n.id DESC LIMIT 3
  `, [id]);
  const [[grades]] = await conn.execute<RowDataPacket[]>(`
    SELECT COUNT(*) AS total ${currentEnrollment} JOIN calificaciones n ON n.id_matricula=m.id
    WHERE ${currentScope} AND n.nota IS NOT NULL
  `, [id]);
  const [tareas] = await conn.execute<RowDataPacket[]>(`
    SELECT t.titulo,t.fecha_entrega,c.nombre AS curso
    ${currentEnrollment} ${assignedCourses}
    JOIN tareas t ON t.id_curso=c.id AND t.activo=1
    LEFT JOIN entregas e ON e.id_tarea=t.id AND e.id_estudiante=m.id_estudiante
    WHERE ${currentScope} AND (e.id IS NULL OR e.estado='pendiente') AND t.fecha_entrega>=${nowLima}
    ORDER BY t.fecha_entrega,t.id LIMIT 3
  `, [id]);
  const [[asistencia]] = await conn.execute<RowDataPacket[]>(`
    SELECT COUNT(CASE WHEN r.estado='presente' THEN 1 END) AS Presente,
           COUNT(CASE WHEN r.estado='ausente' THEN 1 END) AS Ausente,
           COUNT(CASE WHEN r.estado='tardanza' THEN 1 END) AS Tarde,
           COUNT(CASE WHEN r.estado='justificado' THEN 1 END) AS Justificado
    ${currentEnrollment} JOIN registros_asistencia r ON r.id_estudiante=m.id_estudiante
      AND r.fecha>=m.fecha_matricula AND YEAR(r.fecha)=m.anio
    WHERE ${currentScope} AND r.tipo IN ('entrada','clase')
  `, [id]);
  return { cursos, eventos, notificaciones: { avisos, anuncios }, totalCalificaciones: Number(grades.total), tareas, asistencia };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  await readStudentOverview(req, res, dashboard);
}

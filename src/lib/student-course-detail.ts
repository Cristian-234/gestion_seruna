import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { assignedCourses, currentEnrollment, currentScope } from '@/lib/student-overview';
import type { SectionLevel } from '@/lib/academico';
import type { CourseTask } from '@/lib/course-work';

interface CourseDetails {
  nombre: string; descripcion: string | null; area: string; codigo_siagie: string; anio: number;
  grado: number; seccion: string; nivel: SectionLevel; docente: string | null;
}

interface CourseAnnouncement {
  id: number; titulo: string; contenido: string; fecha: string | null;
}

const courseFrom = `${currentEnrollment} ${assignedCourses}`;
const courseWhere = `WHERE ${currentScope} AND c.id=?`;

export function parseStudentCourseId(value: unknown) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 && id <= 4294967295 ? id : null;
}

export async function studentCourseDetail(conn: PoolConnection, student: number, course: number) {
  const [rows] = await conn.execute<(RowDataPacket & CourseDetails)[]>(`
    SELECT c.nombre,c.descripcion,a.nombre AS area,a.codigo_siagie,c.anio,s.grado,s.seccion,s.nivel,
      IF(u.id IS NULL,NULL,CONCAT_WS(' ',p.nombre,p.apellido_paterno,p.apellido_materno)) AS docente
    ${courseFrom}
    LEFT JOIN profesores p ON p.id=c.id_profesor AND p.deleted_at IS NULL AND p.activo=1
    LEFT JOIN usuarios u ON u.id=p.id_usuario AND u.deleted_at IS NULL AND u.activo=1 AND u.rol='docente'
    ${courseWhere}
  `, [student, course]);
  return rows[0] ?? null;
}

export async function studentCourseAnnouncements(conn: PoolConnection, student: number, course: number) {
  const [rows] = await conn.execute<(RowDataPacket & CourseAnnouncement)[]>(`
    SELECT n.id,n.titulo,n.contenido,DATE_FORMAT(n.created_at,'%Y-%m-%d') AS fecha
    ${courseFrom} JOIN anuncios_cursos n ON n.id_curso=c.id
    ${courseWhere} ORDER BY n.created_at DESC,n.id DESC
  `, [student, course]);
  return rows;
}

export async function studentCourseTasks(conn: PoolConnection, student: number, course: number) {
  const [rows] = await conn.execute<(RowDataPacket & CourseTask)[]>(`
    SELECT t.id,t.titulo,t.descripcion,t.activo,DATE_FORMAT(t.fecha_entrega,'%Y-%m-%dT%H:%i:%s-05:00') AS fecha_entrega,
      COALESCE(e.estado,'pendiente') AS estado,(e.archivo_url IS NOT NULL) AS tiene_archivo,t.max_puntos,
      CASE WHEN e.estado='calificado' THEN e.puntos_obtenidos END AS puntos_obtenidos,
      CASE WHEN e.estado='calificado' THEN e.retroaliment END AS retroaliment,
      COALESCE(e.fecha_entrega>t.fecha_entrega,0) AS fue_tardia
    ${courseFrom} JOIN tareas t ON t.id_curso=c.id
    LEFT JOIN entregas e ON e.id_tarea=t.id AND e.id_estudiante=m.id_estudiante
    ${courseWhere} AND (t.activo=1 OR e.estado<>'pendiente') ORDER BY t.activo DESC,t.fecha_entrega,t.id
  `, [student, course]);
  return rows;
}

export async function readStudentCourseContent(req: NextApiRequest, res: NextApiResponse, view: 'anuncios' | 'tareas') {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  const course = parseStudentCourseId(req.query.id);
  if (course === null) return res.status(400).json({ error: 'Curso inválido.' });
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) return res.status(401).json({ error: 'Sesión inválida o expirada.' });
    if (user.rol !== 'estudiante' || user.profile_id === null) {
      return res.status(403).json({ error: 'Se requiere una sesión de estudiante.' });
    }
    if (!await studentCourseDetail(conn, user.profile_id, course)) return res.status(404).json({ error: 'Curso no disponible.' });
    const load = view === 'anuncios' ? studentCourseAnnouncements : studentCourseTasks;
    return res.json(await load(conn, user.profile_id, course));
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    console.error('Error al consultar el contenido del curso:', code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudo consultar el contenido del curso.' });
  } finally { conn?.release(); }
}

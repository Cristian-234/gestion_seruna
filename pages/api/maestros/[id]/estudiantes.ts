import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { teacherRosterScope } from '@/lib/teacher-roster-scope';
import type { RosterCourse, RosterSection, RosterStudent, TeacherRoster } from '@/lib/teacher-roster';

type RosterRow = RowDataPacket & RosterSection & {
  anio: number | null;
  id_curso: number | null;
  curso: string;
  id_estudiante: number | null;
  nombre: string;
  dni: string | null;
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) return res.status(401).json({ error: 'Sesión inválida o expirada.' });
    if (user.rol !== 'docente' || user.profile_id === null || req.query.id !== String(user.profile_id)) {
      return res.status(403).json({ error: 'No tiene acceso a esta lista de estudiantes.' });
    }

    const [rows] = await conn.execute<RosterRow[]>(`
      WITH ${teacherRosterScope}
      SELECT y.anio,c.id AS id_curso,c.nombre AS curso,c.id_grado_seccion,c.nivel,c.grado,c.seccion,
        e.id AS id_estudiante,e.dni,CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) AS nombre
      FROM vigente y LEFT JOIN asignados c ON TRUE
      LEFT JOIN matriculados m ON m.id_grado_seccion=c.id_grado_seccion
      LEFT JOIN estudiantes e ON e.id=m.id_estudiante
      ORDER BY FIELD(c.nivel,'primaria','secundaria'),c.grado,c.seccion,nombre,e.id,c.nombre,c.id
    `, [user.profile_id]);
    const courses = new Map<number, RosterCourse>();
    const students = new Map<number, RosterStudent>();
    for (const { id_curso, curso, id_estudiante, nombre, dni, id_grado_seccion, nivel, grado, seccion } of rows) {
      if (id_curso === null) continue;
      const section = { id_grado_seccion, nivel, grado, seccion };
      courses.set(id_curso, { ...section, id: id_curso, nombre: curso });
      if (id_estudiante !== null && dni !== null) students.set(id_estudiante, { ...section, id: id_estudiante, nombre, dni });
    }
    const result: TeacherRoster = { anio: rows[0].anio, courses: [...courses.values()], students: [...students.values()] };
    return res.json(result);
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    console.error('Error en la lista de estudiantes del docente:', code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudieron cargar tus estudiantes.' });
  } finally {
    conn?.release();
  }
}

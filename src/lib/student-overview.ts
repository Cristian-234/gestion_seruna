import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

export interface StudentCourse {
  id: number; nombre: string; descripcion: string | null;
  instructor: string | null; avatar_instructor: string | null;
}

export const currentEnrollment = `FROM matriculas m
  JOIN anio_escolar_config y ON y.anio=m.anio AND y.activo=1
  JOIN grados_secciones s ON s.id=m.id_grado_seccion AND s.activo=1 AND s.nivel IN ('primaria','secundaria')`;
export const activeEnrollment = "m.estado='activo' AND m.fecha_matricula<=DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR)";
export const currentScope = `m.id_estudiante=? AND ${activeEnrollment}`;
export const assignedCourses = `JOIN cursos c ON c.id_grado_seccion=m.id_grado_seccion AND c.anio=m.anio AND c.activo=1
  JOIN areas_curriculares a ON a.id=c.id_area AND a.activo=1`;

export async function studentCourses(conn: PoolConnection, id: number) {
  const [rows] = await conn.execute<(RowDataPacket & StudentCourse)[]>(`
    SELECT c.id,c.nombre,c.descripcion,
      IF(p.id IS NULL,NULL,CONCAT_WS(' ',p.nombre,p.apellido_paterno,p.apellido_materno)) AS instructor,
      u.avatar_url AS avatar_instructor
    ${currentEnrollment} ${assignedCourses}
    LEFT JOIN profesores p ON p.id=c.id_profesor AND p.deleted_at IS NULL AND p.activo=1
    LEFT JOIN usuarios u ON u.id=p.id_usuario AND u.deleted_at IS NULL AND u.activo=1
    WHERE ${currentScope} ORDER BY c.nombre,c.id
  `, [id]);
  return rows;
}

export async function readStudentOverview(
  req: NextApiRequest, res: NextApiResponse, load: (conn: PoolConnection, id: number) => Promise<unknown>,
  { allowAdmin = false, idParam = 'id' } = {},
) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  const param = req.query[idParam];
  const id = typeof param === 'string' && /^\d+$/.test(param) ? Number(param) : NaN;
  if (!Number.isSafeInteger(id) || id < 1 || id > 4294967295) {
    return res.status(400).json({ error: 'ID de estudiante inválido.' });
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) return res.status(401).json({ error: 'Sesión inválida o expirada.' });
    const ownProfile = user.rol === 'estudiante' && user.profile_id === id;
    if (!ownProfile && !(allowAdmin && user.rol === 'admin')) {
      return res.status(403).json({ error: 'No tiene acceso a estos datos del estudiante.' });
    }
    return res.json(await load(conn, id));
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    console.error('Error al consultar el portal del estudiante:', code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudieron consultar los datos del estudiante.' });
  } finally { conn?.release(); }
}

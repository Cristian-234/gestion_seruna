import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import type { TeacherCourse, TeacherOverview } from '@/lib/teacher-overview';

type OverviewRow = RowDataPacket & Omit<TeacherOverview, 'courses'> & {
  id: number | null;
} & Omit<TeacherCourse, 'id'>;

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
    if (user.rol !== 'docente' || user.profile_id === null || req.query.id !== String(user.profile_id)) {
      res.status(403).json({ error: 'No tiene acceso a este panel.' });
      return;
    }
    const [rows] = await conn.execute<OverviewRow[]>(`
      WITH vigente AS (
        SELECT MAX(anio) AS anio FROM anio_escolar_config WHERE activo=1
      ), asignados AS (
        SELECT c.id,c.nombre,c.descripcion,c.id_grado_seccion,s.nivel,s.grado,s.seccion,
          a.nombre AS area,a.codigo_siagie
        FROM cursos c JOIN vigente y ON y.anio=c.anio
        JOIN grados_secciones s ON s.id=c.id_grado_seccion AND s.activo=1
        JOIN areas_curriculares a ON a.id=c.id_area AND a.activo=1
        WHERE c.id_profesor=? AND c.activo=1 AND s.nivel IN ('primaria','secundaria')
      ), secciones AS (
        SELECT DISTINCT id_grado_seccion FROM asignados
      ), matriculados AS (
        SELECT m.id_estudiante,m.id_grado_seccion
        FROM matriculas m JOIN vigente y ON y.anio=m.anio
        JOIN secciones s ON s.id_grado_seccion=m.id_grado_seccion
        JOIN estudiantes e ON e.id=m.id_estudiante AND e.deleted_at IS NULL
        WHERE m.estado='activo' AND m.fecha_matricula<=DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR)
      ), por_seccion AS (
        SELECT id_grado_seccion,COUNT(*) AS estudiantes FROM matriculados GROUP BY id_grado_seccion
      ), totales AS (
        SELECT (SELECT COUNT(*) FROM asignados) AS coursesCount,
          (SELECT COUNT(*) FROM secciones) AS sectionsCount,
          (SELECT COUNT(DISTINCT id_estudiante) FROM matriculados) AS studentsCount,
          (SELECT COUNT(DISTINCT r.id_estudiante) FROM registros_asistencia r
            JOIN matriculados m ON m.id_estudiante=r.id_estudiante AND m.id_grado_seccion=r.id_grado_seccion
            WHERE r.fecha=DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR) AND r.tipo='entrada'
              AND r.id_token_qr IS NOT NULL AND r.estado IN ('presente','tardanza')) AS todayQrEntries
      )
      SELECT y.anio,t.*,c.*,COALESCE(p.estudiantes,0) AS estudiantes
      FROM vigente y CROSS JOIN totales t LEFT JOIN asignados c ON TRUE
      LEFT JOIN por_seccion p ON p.id_grado_seccion=c.id_grado_seccion
      ORDER BY FIELD(c.nivel,'primaria','secundaria'),c.grado,c.seccion,c.nombre,c.id
    `, [user.profile_id]);
    const { anio, coursesCount, sectionsCount, studentsCount, todayQrEntries } = rows[0];
    const courses = rows.flatMap(({ id, nombre, descripcion, area, codigo_siagie, id_grado_seccion, nivel, grado, seccion, estudiantes }) =>
      id === null ? [] : [{ id, nombre, descripcion, area, codigo_siagie, id_grado_seccion, nivel, grado, seccion, estudiantes: Number(estudiantes) }]);
    const result: TeacherOverview = { anio, coursesCount: Number(coursesCount), sectionsCount: Number(sectionsCount),
      studentsCount: Number(studentsCount), todayQrEntries: Number(todayQrEntries), courses };
    res.json(result);
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    console.error('Error en el panel docente:', code ?? 'operación fallida');
    res.status(500).json({ error: 'No se pudo cargar el panel docente.' });
  } finally { conn?.release(); }
}

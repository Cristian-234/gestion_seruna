import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';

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
    const [rows] = await conn.execute<RowDataPacket[]>(`
      WITH asignados AS (
        SELECT c.id,c.id_grado_seccion,c.anio
        FROM cursos c JOIN anio_escolar_config y ON y.anio=c.anio AND y.activo=1
        JOIN grados_secciones s ON s.id=c.id_grado_seccion AND s.activo=1
        JOIN areas_curriculares a ON a.id=c.id_area AND a.activo=1
        WHERE c.id_profesor=? AND c.activo=1 AND s.nivel IN ('primaria','secundaria')
      ), matriculados AS (
        SELECT DISTINCT m.id_estudiante,m.id_grado_seccion
        FROM matriculas m JOIN asignados c ON c.id_grado_seccion=m.id_grado_seccion AND c.anio=m.anio
        JOIN estudiantes e ON e.id=m.id_estudiante AND e.deleted_at IS NULL
        WHERE m.estado='activo' AND m.fecha_matricula<=DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR)
      )
      SELECT (SELECT COUNT(*) FROM asignados) AS coursesCount,
        (SELECT COUNT(DISTINCT id_estudiante) FROM matriculados) AS studentsCount,
        (SELECT COUNT(DISTINCT r.id_estudiante) FROM registros_asistencia r
          JOIN matriculados m ON m.id_estudiante=r.id_estudiante AND m.id_grado_seccion=r.id_grado_seccion
          WHERE r.fecha=DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR) AND r.tipo='entrada'
            AND r.id_token_qr IS NOT NULL AND r.estado IN ('presente','tardanza')) AS todayQrEntries
    `, [user.profile_id]);
    res.json(rows[0]);
  } catch (error) {
    console.error('Error en el panel docente:', error instanceof Error ? error.name : 'operación fallida');
    res.status(500).json({ error: 'No se pudo cargar el panel docente.' });
  } finally { conn?.release(); }
}

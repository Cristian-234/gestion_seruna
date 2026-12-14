import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import type { WeeklyClass, WeeklySchedule } from '@/lib/school-schedule';

type ScheduleRow = RowDataPacket & Omit<WeeklyClass, 'id'> & { anio: number | null; id: number | null };

export async function personalWeeklySchedule(req: NextApiRequest, res: NextApiResponse, role: 'docente' | 'estudiante') {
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
    if (user.rol !== role || user.profile_id === null || req.query.id !== String(user.profile_id)) {
      return res.status(403).json({ error: 'No tiene acceso a este horario.' });
    }
    const scope = role === 'docente' ? 'c.id_profesor=?' : `EXISTS (
      SELECT 1 FROM matriculas m
      WHERE m.id_estudiante=? AND m.anio=c.anio AND m.id_grado_seccion=c.id_grado_seccion
        AND m.estado='activo' AND m.fecha_matricula<=DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR)
    )`;
    const [rows] = await conn.execute<ScheduleRow[]>(`
      WITH vigente AS (SELECT MAX(anio) AS anio FROM anio_escolar_config WHERE activo=1),
      clases AS (
        SELECT h.id,c.anio,c.nombre AS curso,h.dia,TIME_FORMAT(h.hora_inicio,'%H:%i') AS hora_inicio,
          TIME_FORMAT(h.hora_fin,'%H:%i') AS hora_fin,s.nivel,s.grado,s.seccion,
          IF(p.id IS NULL,NULL,CONCAT_WS(' ',p.apellido_paterno,p.apellido_materno,p.nombre)) AS docente
        FROM vigente y JOIN cursos c ON c.anio=y.anio AND c.activo=1
        JOIN horarios_curso h ON h.id_curso=c.id
        JOIN grados_secciones s ON s.id=c.id_grado_seccion AND s.activo=1 AND s.nivel IN ('primaria','secundaria')
        JOIN areas_curriculares a ON a.id=c.id_area AND a.activo=1
        LEFT JOIN v_profesores_activos p ON p.id=c.id_profesor
        WHERE ${scope}
      )
      SELECT y.anio,h.id,h.curso,h.dia,h.hora_inicio,h.hora_fin,h.nivel,h.grado,h.seccion,h.docente
      FROM vigente y LEFT JOIN clases h ON h.anio=y.anio
      ORDER BY h.dia,h.hora_inicio,h.id
    `, [user.profile_id]);
    const result: WeeklySchedule = {
      anio: rows[0].anio,
      clases: rows.flatMap(({ id, curso, dia, hora_inicio, hora_fin, nivel, grado, seccion, docente }) =>
        id === null ? [] : [{ id, curso, dia, hora_inicio, hora_fin, nivel, grado, seccion, docente }]),
    };
    return res.json(result);
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    if (code === 'ER_NO_SUCH_TABLE') return res.status(503).json({ error: 'El horario aún no está disponible.' });
    console.error('Error consultando horario personal:', code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudo cargar tu horario.' });
  } finally { conn?.release(); }
}

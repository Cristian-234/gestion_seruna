import type { RowDataPacket } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    if (req.method !== 'GET') {
      return res.status(405).json({ error: 'Metodo no permitido' });
    }

    const { clase_id, curso, nivel, grado, seccion } = req.query;
    const courseId = curso || clase_id;

    if (courseId && typeof courseId === 'string') {
      const [rows] = await conn.query(`
        SELECT
          e.id,
          e.nombre,
          e.primer_nombre,
          e.apellido,
          e.url_avatar,
          ec.id_curso
        FROM estudiantes_cursos ec
        INNER JOIN estudiantes e ON ec.id_estudiante = e.id
        WHERE ec.id_curso = ?
        ORDER BY e.apellido, e.nombre
      `, [courseId]);

      return res.status(200).json(rows);
    }

    if (!nivel || !grado || !seccion) {
      return res.status(400).json({ error: 'nivel, grado y seccion son requeridos.' });
    }

    const [courseRows] = await conn.query<RowDataPacket[]>(`
      SELECT id
      FROM cursos
      WHERE nivel = ? AND grado = ? AND seccion = ?
      ORDER BY id
      LIMIT 1
    `, [nivel, grado, seccion]);

    const selectedCourseId = Array.isArray(courseRows) && courseRows[0]?.id ? courseRows[0].id : null;

    const [rows] = await conn.query(`
      SELECT
        e.id,
        e.nombre,
        e.primer_nombre,
        e.apellido,
        e.url_avatar,
        ? AS id_curso
      FROM estudiantes e
      WHERE
        LOWER(COALESCE(e.nivel_grado, e.id_clase, '')) LIKE ?
        AND CAST(NULLIF(REGEXP_SUBSTR(COALESCE(e.nivel_grado, e.id_clase, ''), '[0-9]+'), '') AS UNSIGNED) = ?
        AND e.seccion = ?
      ORDER BY e.apellido, e.nombre
    `, [
      selectedCourseId,
      `%${String(nivel).toLowerCase().slice(0, 3)}%`,
      Number(grado),
      seccion,
    ]);

    return res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener estudiantes para asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

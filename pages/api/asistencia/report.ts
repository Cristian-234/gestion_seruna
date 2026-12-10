import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Metodo no permitido' });
  }

  const { clase_id, curso, nivel, grado, seccion, date } = req.query;
  const courseId = curso || clase_id;

  if (!date || typeof date !== 'string') {
    return res.status(400).json({ error: 'date es requerido.' });
  }

  const conn = await getConnection();
  try {
    let query = `
      SELECT
        ra.id,
        COALESCE(ra.nombre_estudiante, e.nombre) AS nombre_estudiante,
        ra.estado
      FROM registros_asistencia ra
      LEFT JOIN estudiantes e ON ra.id_estudiante = e.id
      LEFT JOIN cursos c ON ra.id_curso = c.id
      WHERE DATE(ra.fecha) = ?
    `;
    const params: (string | string[])[] = [date];

    if (courseId) {
      query += ' AND ra.id_curso = ?';
      params.push(courseId);
    } else {
      if (!nivel || !grado || !seccion) {
        return res.status(400).json({ error: 'nivel, grado y seccion son requeridos.' });
      }
      query += ' AND c.nivel = ? AND c.grado = ? AND c.seccion = ?';
      params.push(nivel, grado, seccion);
    }

    query += ' ORDER BY nombre_estudiante';

    const [rows] = await conn.query(query, params);
    res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener el historial de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor.', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

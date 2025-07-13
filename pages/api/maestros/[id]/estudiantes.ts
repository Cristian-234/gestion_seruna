
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  const { id } = req.query;

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID de profesor es requerido' });
  }

  const conn = await getConnection();

  try {
    const [rows] = await conn.query(`
      SELECT DISTINCT
        e.id,
        e.nombre,
        e.primer_nombre,
        e.apellido,
        e.url_avatar,
        e.correo,
        e.telefono,
        e.nivel,
        e.grado,
        e.seccion,
        e.nombre_tutor
      FROM
        profesores p
      JOIN
        cursos c ON p.id = c.id_instructor
      JOIN
        estudiantes_cursos ec ON c.id = ec.id_curso
      JOIN
        estudiantes e ON ec.id_estudiante = e.id
      WHERE
        p.id = ?
      ORDER BY
        e.apellido, e.primer_nombre;
    `, [id]);

    res.status(200).json(rows);

  } catch (error) {
    console.error('Error fetching students for teacher:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

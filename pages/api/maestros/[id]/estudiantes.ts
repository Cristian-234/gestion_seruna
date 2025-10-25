import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  const { id } = req.query; // 'id' is the professor's 'identificador'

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
        e.apellido,
        e.imagen as url_avatar,
        e.correo,
        e.telefono,
        c.nombre as clase_nombre,
        c.seccion
      FROM
        profesores p
      JOIN
        clases c ON p.clase_id = c.id
      JOIN
        estudiantes e ON c.id = e.clase_id
      WHERE
        p.identificador = ?
      ORDER BY
        e.apellido, e.nombre;
    `, [id]);

    res.status(200).json(rows);

  } catch (error) {
    console.error('Error fetching students for teacher:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

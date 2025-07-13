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
      SELECT
        id,
        nombre,
        nivel,
        grado
      FROM
        cursos
      WHERE
        id_instructor = ?
      ORDER BY
        nivel, grado, nombre;
    `, [id]);

    res.status(200).json(rows);

  } catch (error) {
    console.error('Error fetching courses for teacher:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

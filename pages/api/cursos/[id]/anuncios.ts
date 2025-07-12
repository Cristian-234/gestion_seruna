
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }
  if (!id) {
    return res.status(400).json({ error: 'ID del curso es requerido' });
  }
  
  const conn = await getConnection();
  try {
    const [rows] = await conn.query(
      'SELECT * FROM anuncios_cursos WHERE id_curso = ? ORDER BY fecha DESC',
      [id]
    );
    res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener anuncios del curso:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
}

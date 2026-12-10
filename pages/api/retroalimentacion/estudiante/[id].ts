import type { RowDataPacket } from 'mysql2/promise';
import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  const conn = await getConnection();
  
  try {
    if (req.method === 'GET') {
      const [comentarios] = await conn.query<RowDataPacket[]>(`
        SELECT 
          ce.id,
          ce.id_estudiante,
          ce.autor,
          ce.comentario,
          ce.fecha,
          e.nombre as nombre_estudiante,
          e.primer_nombre,
          e.apellido,
          e.url_avatar
        FROM comentarios_estudiantes ce
        JOIN estudiantes e ON ce.id_estudiante = e.id
        WHERE ce.id_estudiante = ?
        ORDER BY ce.fecha ASC
      `, [id]);

      res.status(200).json(comentarios);
    } else {
      res.setHeader('Allow', ['GET']);
      res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en comentarios de estudiante:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
} 
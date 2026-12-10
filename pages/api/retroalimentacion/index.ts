import type { RowDataPacket } from 'mysql2/promise';
import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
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
        ORDER BY ce.fecha ASC
      `);

      res.status(200).json(comentarios);
    } else if (req.method === 'POST') {
      const { id_estudiante, autor, comentario } = req.body;

      if (!id_estudiante || !autor || !comentario) {
        return res.status(400).json({ error: 'Faltan campos obligatorios' });
      }

      await conn.query(`
        INSERT INTO comentarios_estudiantes (id_estudiante, autor, comentario, fecha)
        VALUES (?, ?, ?, UTC_TIMESTAMP())
      `, [id_estudiante, autor, comentario]);

      res.status(201).json({ mensaje: 'Comentario enviado exitosamente' });
    } else {
      res.setHeader('Allow', ['GET', 'POST']);
      res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en retroalimentación:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
} 
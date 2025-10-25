import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  
  try {
    if (req.method === 'GET') {
      const { clase_id } = req.query;

      if (!clase_id) {
        return res.status(400).json({ error: 'clase_id es requerido.' });
      }
      
      const query = `
        SELECT 
          e.id,
          e.nombre,
          e.apellido,
          e.imagen as url_avatar,
          e.clase_id
        FROM estudiantes e
        WHERE e.clase_id = ?
        ORDER BY e.apellido, e.nombre
      `;
      
      const [rows] = await conn.query(query, [clase_id]);
      return res.status(200).json(rows);
    }
    
    res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    console.error('Error al obtener estudiantes para asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

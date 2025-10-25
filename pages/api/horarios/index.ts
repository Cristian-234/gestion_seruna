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
          id,
          clase_id,
          hora_inicio,
          hora_fin,
          lunes,
          martes,
          miercoles,
          jueves,
          viernes,
          sabado
        FROM horarios 
        WHERE clase_id = ?
        ORDER BY hora_inicio
      `;
      
      const [horarios] = await conn.query(query, [clase_id]);
      
      res.status(200).json(horarios);
    } else {
      res.setHeader('Allow', ['GET']);
      res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en API de horarios:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

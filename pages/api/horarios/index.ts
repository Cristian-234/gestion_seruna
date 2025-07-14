
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      const { nivel, grado, seccion } = req.query;

      if (!nivel || !grado || !seccion) {
        return res.status(400).json({ error: 'Nivel, grado y sección son requeridos.' });
      }

      const query = `
        SELECT 
          id,
          nombre,
          horario,
          instructor
        FROM cursos 
        WHERE nivel = ? AND grado = ? AND seccion = ?
        ORDER BY nombre
      `;
      // Convert grade to number as it's a TINYINT in the DB
      const params = [nivel, Number(grado), seccion];
      
      const [courses] = await conn.query(query, params);
      
      res.status(200).json(courses);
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

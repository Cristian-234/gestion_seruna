import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  
  try {
    if (req.method === 'GET') {
      const query = `
        SELECT DISTINCT
          nombre,
          seccion
        FROM clases
        ORDER BY nombre, seccion
      `;
      
      const [rows] = await conn.query(query);
      
      const clases = [...new Set((rows as any[]).map(row => row.nombre))];
      const secciones = [...new Set((rows as any[]).map(row => row.seccion).filter(Boolean))].sort();
      
      return res.status(200).json({
        clases,
        secciones
      });
    }
    
    res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    console.error('Error al obtener opciones de filtros:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

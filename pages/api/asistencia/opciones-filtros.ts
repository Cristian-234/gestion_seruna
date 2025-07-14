
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  
  try {
    if (req.method === 'GET') {
      const query = `
        SELECT DISTINCT
          c.nivel,
          c.grado,
          c.seccion
        FROM cursos c
        WHERE c.nivel IS NOT NULL AND c.grado IS NOT NULL AND c.seccion IS NOT NULL
        ORDER BY c.nivel, c.grado, c.seccion
      `;
      
      const [rows] = await conn.query(query);
      
      const niveles = [...new Set((rows as any[]).map(row => row.nivel))];
      const grados = [...new Set((rows as any[]).map(row => row.grado))].sort((a, b) => a - b);
      const secciones = [...new Set((rows as any[]).map(row => row.seccion).filter(Boolean))].sort();
      
      return res.status(200).json({
        niveles,
        grados,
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

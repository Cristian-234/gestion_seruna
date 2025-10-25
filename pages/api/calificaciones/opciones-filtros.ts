import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      const [rows] = await conn.query(`
        SELECT id, nombre, seccion FROM clases ORDER BY nombre, seccion
      `);
      
      const clases = (rows as any[]).map(row => ({
        id: row.id,
        displayName: `${row.nombre} - ${row.seccion}`
      }));
      
      const sesiones = ['2025-26', '2024-25', '2023-24']; // Mocked sessions
      
      res.status(200).json({ clases, sesiones });
    } else {
      res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    console.error('Error en opciones de filtros:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
}

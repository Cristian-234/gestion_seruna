import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      const [rows] = await conn.query(`
        SELECT DISTINCT nivel, grado, seccion FROM cursos WHERE nivel IS NOT NULL ORDER BY nivel, grado, seccion
      `);
      const niveles = [...new Set((rows as any[]).map(row => row.nivel))];
      const grados = [...new Set((rows as any[]).map(row => row.grado))].sort((a, b) => a - b);
      const secciones = [...new Set((rows as any[]).map(row => row.seccion).filter(Boolean))].sort();
      // Sesiones simuladas (puedes adaptar a tu lógica real)
      const sesiones = ['2025-26', '2024-25', '2023-24'];
      res.status(200).json({ niveles, grados, secciones, sesiones });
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
import type { RowDataPacket } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    if (req.method === 'GET') {
      const [rows] = await conn.query(`
        SELECT DISTINCT nivel, grado, seccion
        FROM cursos
        WHERE nivel IS NOT NULL OR grado IS NOT NULL OR seccion IS NOT NULL
        ORDER BY nivel, grado, seccion
      `);

      const data = rows as RowDataPacket[];
      const niveles = [...new Set(data.map(row => row.nivel).filter(Boolean))].sort();
      const grados = [...new Set(data.map(row => row.grado).filter((value) => value !== null && value !== undefined))]
        .sort((a, b) => Number(a) - Number(b));
      const secciones = [...new Set(data.map(row => row.seccion).filter(Boolean))].sort();

      return res.status(200).json({
        niveles,
        grados,
        secciones,
        clases: niveles,
      });
    }

    res.status(405).json({ error: 'Metodo no permitido' });
  } catch (error) {
    console.error('Error al obtener opciones de filtros:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

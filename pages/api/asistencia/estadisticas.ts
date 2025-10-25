import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  
  try {
    if (req.method === 'GET') {
      const { clase_id, fecha, periodo } = req.query;
      
      let whereClause = 'WHERE 1=1';
      const params: any[] = [];
      
      if (clase_id) {
        whereClause += ' AND a.clase_id = ?';
        params.push(clase_id);
      }
      
      if (fecha) {
        whereClause += ' AND DATE(a.fecha) = ?';
        params.push(fecha);
      }
      
      if (periodo) {
        const [inicio, fin] = (periodo as string).split('_');
        whereClause += ' AND DATE(a.fecha) BETWEEN ? AND ?';
        params.push(inicio, fin);
      }
      
      const generalStatsQuery = `
        SELECT 
          IF(presente, 'Presente', 'Ausente') as estado,
          COUNT(*) as total,
          CASE 
            WHEN presente = 1 THEN 'hsl(var(--chart-1))'
            ELSE 'hsl(var(--chart-2))'
          END as color_relleno
        FROM asistencia a
        ${whereClause}
        GROUP BY presente
        ORDER BY total DESC
      `;
      
      const [generalStats] = await conn.query(generalStatsQuery, params);
      
      return res.status(200).json({
        generalStats
      });
    }
    
    res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    console.error('Error al obtener estadísticas de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

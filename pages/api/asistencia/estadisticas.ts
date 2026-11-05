import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    if (req.method === 'GET') {
      const { clase_id, curso, fecha, periodo } = req.query;

      let whereClause = 'WHERE 1=1';
      const params: any[] = [];
      const courseId = curso || clase_id;

      if (courseId) {
        whereClause += ' AND a.id_curso = ?';
        params.push(courseId);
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

      const [generalStats] = await conn.query(`
        SELECT
          estado,
          COUNT(*) as total,
          CASE
            WHEN estado = 'Presente' THEN 'hsl(var(--chart-1))'
            WHEN estado = 'Ausente' THEN 'hsl(var(--chart-2))'
            WHEN estado = 'Tarde' THEN 'hsl(var(--chart-3))'
            ELSE 'hsl(var(--chart-4))'
          END as color_relleno
        FROM registros_asistencia a
        ${whereClause}
        GROUP BY estado
        ORDER BY total DESC
      `, params);

      return res.status(200).json({ generalStats });
    }

    res.status(405).json({ error: 'Metodo no permitido' });
  } catch (error) {
    console.error('Error al obtener estadisticas de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

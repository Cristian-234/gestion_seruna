import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const { clase_id, date } = req.query;

  if (!clase_id || !date || typeof date !== 'string') {
    return res.status(400).json({ error: 'clase_id y date son requeridos.' });
  }

  const conn = await getConnection();
  try {
    const [rows] = await conn.query(
      `SELECT
        a.id,
        CONCAT(e.nombre, ' ', e.apellido) as nombre_estudiante,
        IF(a.presente, 'Presente', 'Ausente') as estado
       FROM asistencia a
       JOIN estudiantes e ON a.estudiante_id = e.id
       WHERE a.clase_id = ? AND DATE(a.fecha) = ?
       ORDER BY e.apellido, e.nombre`,
      [clase_id, date]
    );
    res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener el historial de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor.', details: (error as Error).message });
  } finally {
    conn.release();
  }
}


import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const { courseId, date } = req.query;

  if (!courseId || typeof courseId !== 'string') {
    return res.status(400).json({ error: 'ID del curso es requerido.' });
  }
  if (!date || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'Fecha es requerida y debe estar en formato YYYY-MM-DD.' });
  }

  const conn = await getConnection();
  try {
    const [rows] = await conn.query(
      `SELECT
        ra.id,
        e.nombre as nombre_estudiante,
        ra.estado
       FROM registros_asistencia ra
       JOIN estudiantes e ON ra.id_estudiante = e.id
       WHERE ra.id_curso = ? AND ra.fecha = ?
       ORDER BY e.apellido, e.primer_nombre`,
      [courseId, date]
    );
    res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener el historial de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor.', details: (error as Error).message });
  } finally {
    conn.release();
  }
}


import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const { nivel, grado, seccion, date } = req.query;

  if (!nivel || !grado || !seccion || !date || typeof date !== 'string') {
    return res.status(400).json({ error: 'Nivel, grado, sección y fecha son requeridos.' });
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
       JOIN cursos c ON ra.id_curso = c.id
       WHERE c.nivel = ? AND c.grado = ? AND c.seccion = ? AND ra.fecha = ?
       ORDER BY e.apellido, e.primer_nombre`,
      [nivel, grado, seccion, date]
    );
    res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener el historial de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor.', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

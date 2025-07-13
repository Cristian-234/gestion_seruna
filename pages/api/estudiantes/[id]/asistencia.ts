
import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

export interface AttendanceRecord {
  id: string;
  fecha: string;
  estado: "Presente" | "Ausente" | "Tarde" | "Justificado";
  id_curso: string;
  nombre_curso: string;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  const { id, courseId, startDate, endDate } = req.query;

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID de estudiante es requerido.' });
  }

  const conn = await getConnection();

  try {
    let query = `
      SELECT 
        a.id,
        a.fecha,
        a.estado,
        a.id_curso,
        c.nombre AS nombre_curso
      FROM asistencia a
      JOIN cursos c ON a.id_curso = c.id
      WHERE a.id_estudiante = ?
    `;
    
    const params: (string | Date)[] = [id];

    if (courseId && courseId !== 'all') {
      query += ' AND a.id_curso = ?';
      params.push(courseId as string);
    }

    if (startDate && typeof startDate === 'string') {
      query += ' AND a.fecha >= ?';
      params.push(new Date(startDate));
    }
    
    if (endDate && typeof endDate === 'string') {
        query += ' AND a.fecha <= ?';
        params.push(new Date(endDate));
    }

    query += ' ORDER BY a.fecha DESC';
    
    const [rows] = await conn.query(query, params);
    res.status(200).json(rows);
    
  } catch (error) {
    console.error('Error fetching attendance:', error);
    res.status(500).json({ error: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

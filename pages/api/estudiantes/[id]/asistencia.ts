
import type { RowDataPacket } from 'mysql2/promise';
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
        id,
        fecha,
        estado,
        id_curso,
        nombre_curso
      FROM registros_asistencia
      WHERE id_estudiante = ?
    `;
    
    const params: (string | Date)[] = [id];

    if (courseId && courseId !== 'all') {
      query += ' AND id_curso = ?';
      params.push(courseId as string);
    }

    if (startDate && typeof startDate === 'string') {
      query += ' AND fecha >= ?';
      params.push(new Date(startDate));
    }
    
    if (endDate && typeof endDate === 'string') {
        query += ' AND fecha <= ?';
        params.push(new Date(endDate));
    }

    query += ' ORDER BY fecha DESC';
    
    const [rows] = await conn.query(query, params);
    
    // Formatear la fecha para evitar problemas de zona horaria en el cliente
    const formattedRows = (rows as RowDataPacket[]).map(row => ({
      ...row,
      fecha: new Date(row.fecha).toISOString().split('T')[0]
    }));

    res.status(200).json(formattedRows);
    
  } catch (error) {
    console.error('Error fetching attendance:', error);
    res.status(500).json({ error: 'Error interno del servidor.', details: (error as Error).message });
  } finally {
    conn.release();
  }
}


import type { RowDataPacket } from 'mysql2/promise';
import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

type ScheduleEntry = {
  hora_inicio: string;
  hora_fin: string;
  materia: string;
};

type ScheduleData = {
  Lunes: ScheduleEntry[];
  Martes: ScheduleEntry[];
  Miercoles: ScheduleEntry[];
  Jueves: ScheduleEntry[];
  Viernes: ScheduleEntry[];
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  const { id } = req.query; // This will be the teacher's ID

  if (req.method !== 'GET' || !id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID de profesor es requerido.' });
  }

  const conn = await getConnection();
  try {
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT dia, hora_inicio, hora_fin, materia FROM horarios WHERE id_docente = ? ORDER BY dia, hora_inicio`,
      [id]
    );

    const schedule: ScheduleData = {
      Lunes: [],
      Martes: [],
      Miercoles: [],
      Jueves: [],
      Viernes: [],
    };
    
    const dayMapping: { [key: string]: keyof ScheduleData } = {
      'Lunes': 'Lunes',
      'Martes': 'Martes',
      'Miércoles': 'Miercoles', // Handle accent
      'Jueves': 'Jueves',
      'Viernes': 'Viernes',
    };

    for (const row of rows) {
       const dayKey = dayMapping[row.dia as keyof typeof dayMapping];
       if (dayKey) {
          schedule[dayKey].push({
            hora_inicio: row.hora_inicio,
            hora_fin: row.hora_fin,
            materia: row.materia,
          });
       }
    }
    
    // Sort each day's schedule
    for (const day in schedule) {
      schedule[day as keyof ScheduleData].sort((a, b) => {
        return a.hora_inicio.localeCompare(b.hora_inicio);
      });
    }

    res.status(200).json(schedule);
  } catch (error) {
    console.error('Error fetching teacher schedule:', error);
    res.status(500).json({ error: 'Error interno del servidor.', details: (error as Error).message });
  } finally {
    conn.release();
  }
}


import type { RowDataPacket } from 'mysql2/promise';
import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

type ScheduleEntry = {
  time: string;
  subject: string;
  instructor: string;
};

type ScheduleData = {
  lunes: ScheduleEntry[];
  martes: ScheduleEntry[];
  miercoles: ScheduleEntry[];
  jueves: ScheduleEntry[];
  viernes: ScheduleEntry[];
};

const dayMapping: { [key: string]: keyof ScheduleData } = {
  'Lun': 'lunes',
  'Mar': 'martes',
  'Mié': 'miercoles',
  'Jue': 'jueves',
  'Vie': 'viernes',
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  const { id } = req.query; // This will be the teacher's ID

  if (req.method !== 'GET' || !id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID de profesor es requerido.' });
  }

  const conn = await getConnection();
  try {
    const [courses] = await conn.query<RowDataPacket[]>(
      `SELECT nombre, horario, instructor FROM cursos WHERE id_instructor = ?`,
      [id]
    );

    const schedule: ScheduleData = {
      lunes: [], martes: [], miercoles: [], jueves: [], viernes: [],
    };

    for (const course of courses) {
      if (course.horario) {
        const parts = course.horario.split(' ');
        if (parts.length < 2) continue;
        
        const time = parts.pop();
        const daysPart = parts.join(' ');
        const days = daysPart.replace(/,/g, '').split(' ').filter(Boolean);
        
        days.forEach((dayAbbr: string) => {
          const dayKey = dayMapping[dayAbbr as keyof typeof dayMapping];
          if (dayKey) {
            schedule[dayKey].push({
              time: time,
              subject: course.nombre,
              instructor: course.instructor,
            });
          }
        });
      }
    }

    // Sort each day's schedule by start time
    for (const day in schedule) {
      schedule[day as keyof ScheduleData].sort((a, b) => {
        const timeA = a.time.split('-')[0].replace(':', '');
        const timeB = b.time.split('-')[0].replace(':', '');
        return timeA.localeCompare(timeB);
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

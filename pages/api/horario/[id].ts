import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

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
  const { id } = req.query;

  if (req.method !== 'GET' || !id) {
    return res.status(400).json({ error: 'ID de estudiante es requerido.' });
  }

  const conn = await getConnection();
  try {
    const [enrolledCourses]: any[] = await conn.query(
      `SELECT c.nombre, c.horario, c.instructor
       FROM estudiantes_cursos ec
       JOIN cursos c ON c.id = ec.id_curso
       WHERE ec.id_estudiante = ?`,
      [id]
    );

    const schedule: ScheduleData = {
      lunes: [], martes: [], miercoles: [], jueves: [], viernes: [],
    };

    for (const course of enrolledCourses) {
      if (course.horario) {
        // Example: "Lun, Mié, Vie 10:00-11:30"
        const parts = course.horario.split(' ');
        const time = parts.pop(); // "10:00-11:30"
        if (!time) continue;

        const days = parts.join(' ').replace(/,/g, '').split(' ').filter(Boolean); // ["Lun", "Mié", "Vie"]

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

    // Sort each day's schedule by time
    for (const day in schedule) {
      schedule[day as keyof ScheduleData].sort((a, b) => {
        const timeA = a.time.split('-')[0].replace(':', '');
        const timeB = b.time.split('-')[0].replace(':', '');
        return timeA.localeCompare(timeB);
      });
    }

    res.status(200).json(schedule);
  } catch (error) {
    console.error('Error fetching schedule:', error);
    res.status(500).json({ error: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

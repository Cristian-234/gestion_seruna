import { PageTitle } from "@/components/common/PageTitle";
import { CalendarClock } from "lucide-react";
import { getConnection } from "@/lib/db";
import { unstable_noStore as noStore } from 'next/cache';
import { StudentScheduleView } from "@/components/calendar/StudentScheduleView";
import { useAuth } from '@/hooks/useAuth'; // We can't use this hook directly, but we need the concept
import { cookies } from 'next/headers'; // A way to get user session on server

// NOTE: This page currently uses a mocked student ID. 
// In a real app, you would get this from the user's session.
const MOCKED_STUDENT_ID = 'S001';

export type ScheduleEntry = {
  time: string;
  subject: string;
  instructor: string;
};

export type ScheduleData = {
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

async function getSchedule(studentId: string): Promise<ScheduleData> {
  noStore();
  const conn = await getConnection();
  try {
    const [enrolledCourses]: any[] = await conn.query(
      `SELECT c.nombre, c.horario, c.instructor
       FROM estudiantes_cursos ec
       JOIN cursos c ON c.id = ec.id_curso
       WHERE ec.id_estudiante = ?`,
      [studentId]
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

    return schedule;
  } finally {
    conn.release();
  }
}

export default async function StudentSchedulePage() {
    // In a real app, this would come from the server session
    // const cookieStore = cookies()
    // const session = cookieStore.get('session')?.value
    // const user = session ? JSON.parse(session).user : null
    // const studentId = user?.identificador || MOCKED_STUDENT_ID;
    
    // For now, we continue with a mocked ID as the session part is not fully implemented
    const studentId = MOCKED_STUDENT_ID;
    const scheduleData = await getSchedule(studentId);

  return (
    <div className="space-y-6">
      <PageTitle title="Mi Horario" subtitle="Tu horario de clases semanal." icon={CalendarClock} />
      <StudentScheduleView scheduleData={scheduleData} />
    </div>
  );
}

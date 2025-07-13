import { PageTitle } from "@/components/common/PageTitle";
import { CalendarClock } from "lucide-react";
import { getConnection } from "@/lib/db";
import { unstable_noStore as noStore } from 'next/cache';
import { StudentScheduleView } from "@/components/calendar/StudentScheduleView";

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
        const parts = course.horario.split(' ');
        const time = parts.pop();
        if (!time) continue;

        const days = parts.map((d: string) => d.replace(',', ''));

        days.forEach((dayAbbr: string) => {
          const dayKey = dayMapping[dayAbbr];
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
      schedule[day as keyof ScheduleData].sort((a, b) => a.time.localeCompare(b.time));
    }

    return schedule;
  } finally {
    conn.release();
  }
}

export default async function StudentSchedulePage() {
  const scheduleData = await getSchedule(MOCKED_STUDENT_ID);

  return (
    <div className="space-y-6">
      <PageTitle title="Mi Horario" subtitle="Tu horario de clases semanal." icon={CalendarClock} />
      <StudentScheduleView scheduleData={scheduleData} />
    </div>
  );
}

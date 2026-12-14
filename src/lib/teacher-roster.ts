import type { TeacherCourse } from '@/lib/teacher-overview';

export type RosterSection = Pick<TeacherCourse, 'id_grado_seccion' | 'nivel' | 'grado' | 'seccion'>;

export type RosterCourse = RosterSection & Pick<TeacherCourse, 'id' | 'nombre'>;

export type RosterStudent = RosterSection & {
  id: number;
  nombre: string;
  dni: string;
};

export interface TeacherRoster {
  anio: number | null;
  courses: RosterCourse[];
  students: RosterStudent[];
}

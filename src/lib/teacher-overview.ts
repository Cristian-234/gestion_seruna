import type { SectionLevel } from '@/lib/academico';

export interface TeacherCourse {
  id: number;
  nombre: string;
  descripcion: string | null;
  area: string;
  codigo_siagie: string;
  id_grado_seccion: number;
  nivel: SectionLevel;
  grado: number;
  seccion: string;
  estudiantes: number;
}

export interface TeacherOverview {
  anio: number | null;
  coursesCount: number;
  sectionsCount: number;
  studentsCount: number;
  todayQrEntries: number;
  courses: TeacherCourse[];
}

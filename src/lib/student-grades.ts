import type { Mark } from '@/lib/gradebook';

export interface StudentGrade {
  anio: number;
  bimestre: number;
  id_area: number;
  curso: string;
  codigo_siagie: string;
  id_capacidad: number;
  capacidad: string;
  codigo_capacidad: string;
  nota: NonNullable<Mark['nota']>;
  conclusion_desc: string | null;
}

export interface StudentGrades {
  years: { anio: number; activo: number }[];
  grades: StudentGrade[];
}

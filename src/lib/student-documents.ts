import type { enrollmentStates } from '@/lib/enrollment';

export const documentTitles = {
  boleta_notas: 'Boleta de notas',
  certificado_matricula: 'Constancia de matrícula',
} as const;

export type StudentDocumentKind = keyof typeof documentTitles;

export interface DocumentEnrollment {
  id: number;
  anio: number;
  nombre: string;
  dni: string;
  nivel: 'primaria' | 'secundaria';
  grado: number;
  seccion: string;
  fecha: string;
  fechaRetiro: string | null;
  estado: keyof typeof enrollmentStates;
}

export interface DocumentSelection {
  matricula: DocumentEnrollment;
  bimestres: { bimestre: number; notas: number }[];
}

export const peruDate = (date: string) => date.split('-').reverse().join('/');

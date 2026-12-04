export const reportTitles = {
  matricula: 'Nómina de matrícula',
  calificaciones: 'Reporte de calificaciones',
  asistencia: 'Reporte de asistencia',
  pagos: 'Reporte de pagos de estudiantes',
} as const;

export type ReportKind = keyof typeof reportTitles;
export type ReportFormat = 'pdf' | 'excel';
export type ReportLevel = 'todos' | 'primaria' | 'secundaria';
export type ReportCell = string | number;
export type AttendanceGroup = 'estudiantes' | 'docentes';
export type PaymentStatus = 'todos' | 'vigentes' | 'anulados';

export interface ReportFilters {
  tipo: ReportKind;
  anio: number;
  nivel: ReportLevel;
  seccion?: number;
  bimestre?: number;
  desde?: string;
  hasta?: string;
  grupo?: AttendanceGroup;
  estadoPago?: PaymentStatus;
}
export interface ReportOptions {
  anios: { anio: number; activo: number }[];
  aniosCobro: number[];
  secciones: { id: number; nivel: Exclude<ReportLevel, 'todos'>; grado: number; seccion: string; activo: number }[];
}
export interface ReportPreview {
  titulo: string;
  periodo: string;
  columnas: string[];
  filas: ReportCell[][];
  total: number;
  resumen?: string;
}

export const levelLabels: Record<ReportLevel, string> = {
  todos: 'Primaria y secundaria',
  primaria: 'Primaria',
  secundaria: 'Secundaria',
};

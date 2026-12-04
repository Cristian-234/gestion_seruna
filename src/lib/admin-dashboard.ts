export type SchoolLevel = 'primaria' | 'secundaria';
export type DashboardLevel = 'todos' | SchoolLevel;

export interface DashboardYear { anio: number; activo: number }
export interface DashboardSection {
  id: number; nivel: SchoolLevel; grado: number; seccion: string; turno: string;
  activa: number; capacidad: number; ocupadas: number;
}
export interface DashboardGrades {
  ad: number; a: number; b: number; c: number;
}
export interface DashboardData {
  anios: DashboardYear[];
  filtros: { anio: number; nivel: DashboardLevel; mes: number; bimestre: number };
  fechaCorte: string;
  matricula: { total: number; activas: number; nuevas: number; traslados: number; salidas: number; concluidas: number };
  secciones: DashboardSection[];
  cobros: {
    serie: { mes: number; centimos: number }[];
    pension: { programado: number; abonado: number; saldo: number };
  };
  morosidad: { estudiantes: number; cuotas: number; saldo: number };
  rendimiento: (DashboardGrades & { id: number; area: string; nivel: SchoolLevel })[];
}
export type DashboardResponse = DashboardData | { anios: []; fechaCorte: string; filtros: null };

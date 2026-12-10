export const maxTaskFileSize = 4 * 1024 * 1024;
export const submissionLabels = { pendiente: 'Pendiente', entregado: 'Entregada', calificado: 'Calificada', tardio: 'Entrega tardía' };
export type SubmissionStatus = keyof typeof submissionLabels;
export type TaskScore = number | string;

export interface CourseTask {
  id: number;
  titulo: string;
  descripcion: string | null;
  fecha_entrega: string;
  estado: SubmissionStatus;
  tiene_archivo: number;
  puntos_obtenidos: TaskScore | null;
  max_puntos: TaskScore;
  retroaliment: string | null;
  fue_tardia: number;
  activo: number;
}

export interface TeacherTask {
  id: number;
  titulo: string;
  descripcion: string | null;
  fecha_entrega: string;
  entregadas: number;
  max_puntos: TaskScore;
  activo: number;
  con_entregas: number;
}

export interface TeacherSubmission {
  id: number;
  estudiante: string;
  comentario: string | null;
  fecha: string | null;
  estado: SubmissionStatus;
  tiene_archivo: number;
  puntos_obtenidos: TaskScore | null;
  retroaliment: string | null;
  fue_tardia: number;
}

const deadlineFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' });
export const formatCourseDeadline = (date: string) => deadlineFormat.format(new Date(date));
const pointsFormat = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });
export const formatTaskPoints = (points: TaskScore) => pointsFormat.format(Number(points));

export const taskPublishedTitle = 'Tarea nueva';
export const taskReviewedTitle = 'Entrega corregida';
export const taskSubmittedTitle = 'Nueva entrega';

export const taskNoticeHref = (course: number, task: number) => `/student/courses/${course}#tarea-${task}`;
export const deliveryNoticeHref = (course: number, task: number, delivery: number) =>
  `/teacher/courses/${course}/tasks?tarea=${task}&entrega=${delivery}`;

export interface StudentTaskNotice {
  id: string;
  tipo: 'recordatorio' | 'otro';
  href: string;
  tarea: string;
  curso: string;
  fecha: string;
  leida: number;
  estudiante?: string;
}

export interface StudentTaskInbox {
  notificaciones: StudentTaskNotice[];
  sinLeer: number;
}

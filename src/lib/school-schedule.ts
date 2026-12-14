import { z } from 'zod';
import type { SectionLevel } from '@/lib/academico';

export const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const;
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Ingrese horas válidas.');
export const scheduleBlockLimit = 35;
export const scheduleBlocks = z.array(z.object({
  dia: z.number().int().min(1).max(7), hora_inicio: time, hora_fin: time,
}).strict().refine((block) => block.hora_inicio < block.hora_fin, {
  message: 'La hora de fin debe ser posterior a la de inicio.',
})).max(scheduleBlockLimit);

export type ScheduleBlock = z.infer<typeof scheduleBlocks>[number];
export interface WeeklyClass extends ScheduleBlock {
  id: number;
  curso: string;
  nivel: SectionLevel;
  grado: number;
  seccion: string;
  docente: string | null;
}
export interface WeeklySchedule { anio: number | null; clases: WeeklyClass[] }

export function overlaps(a: ScheduleBlock, b: ScheduleBlock) {
  return a.dia === b.dia && a.hora_inicio < b.hora_fin && b.hora_inicio < a.hora_fin;
}

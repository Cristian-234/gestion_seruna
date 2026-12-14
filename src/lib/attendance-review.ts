import { z } from 'zod';
import { cardGroups, type AttendanceMark, type CardGroup, type MarkType } from './asistencia-qr';

export const attendanceStates = {
  presente: 'Presente', tardanza: 'Tardanza', ausente: 'Ausente', justificado: 'Justificado',
} as const;
export type AttendanceState = keyof typeof attendanceStates;
export const weekNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const hourMinute = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Ingrese una hora válida.');
export const idSchema = z.number().int().positive().max(4294967295);
const scope = { grupo: cardGroups, destino: idSchema };
const day = z.number().int().min(1).max(7);
const days = z.array(day).min(1).max(7).refine((value) => new Set(value).size === value.length);
const year = z.number().int().min(1901).max(2155);
const date = z.string().date();
const reason = z.string().trim().min(3, 'Ingrese el motivo.').max(300);
const markVersion = z.string().regex(/^\d+:\d+$/).max(40).nullable();
export const scheduleSave = z.object({ accion: z.literal('programar'), ...scope, anio: year, dias: days,
  inicio: hourMinute, fin: hourMinute, tolerancia: z.number().int().min(0).max(120),
}).strict().refine(({ inicio, fin, tolerancia }) => seconds(inicio) + tolerancia * 60 < seconds(fin),
  'La hora de cierre debe ser posterior al ingreso más la tolerancia.');

const scheduleDelete = z.object({ accion: z.literal('quitar_jornada'), ...scope, anio: year, dia: day }).strict();
const reviewScope = { grupo: cardGroups, destino: idSchema.optional(), fecha: date, motivo: reason };
const absence = z.object({ accion: z.literal('ausencia'), ...reviewScope,
  personas: z.array(idSchema).min(1).max(250).refine((value) => new Set(value).size === value.length),
}).strict();
const correction = z.object({ accion: z.literal('correccion'), ...reviewScope, persona: idSchema,
  tipo: z.enum(['entrada', 'salida']), hora: hourMinute,
  version: markVersion,
}).strict();
const justification = z.object({ accion: z.literal('justificacion'), ...reviewScope, persona: idSchema,
  version: markVersion,
}).strict();
const batchJustification = z.object({ accion: z.literal('justificacion_lote'), ...reviewScope,
  personas: z.array(z.object({ id: idSchema, version: markVersion }).strict()).min(1).max(250)
    .refine((people) => new Set(people.map(person => person.id)).size === people.length),
}).strict();
export const attendanceWrite = z.union([scheduleSave, scheduleDelete, absence, correction, justification, batchJustification]);
export type ReviewWrite = z.infer<typeof absence | typeof correction | typeof justification | typeof batchJustification>;

export type AttendanceOptions = {
  hoy: string; anios: { anio: number; activo: number }[];
  secciones: { id: number; nombre: string }[]; docentes: { id: number; nombre: string }[];
};
export type ScheduleDay = { dia: number; inicio: string; fin: string; tolerancia: number };
export type DailyMark = { id: number; hora: string | null; estado: AttendanceState; origen: AttendanceMark['origen']; version: string };
export type DailyPerson = {
  id: number; nombre: string; seccion: number | null; entrada: DailyMark | null; salida: DailyMark | null;
  jornada: Omit<ScheduleDay, 'dia'> | null; puedeCerrar: boolean;
};
export type AttendanceReview = { personas: DailyPerson[] };

function seconds(time: string) {
  const [h, m, s = 0] = time.split(':').map(Number);
  return h * 3600 + m * 60 + s;
}

export function entryState(time: string, schedule?: Pick<ScheduleDay, 'inicio' | 'tolerancia'> | null): 'presente' | 'tardanza' {
  return schedule && Math.floor(seconds(time) / 60) > seconds(schedule.inicio) / 60 + schedule.tolerancia ? 'tardanza' : 'presente';
}

export function attendanceTarget(group: CardGroup) {
  return group === 'estudiante'
    ? { table: 'registros_asistencia', person: 'id_estudiante', target: 'id_grado_seccion', profile: 'estudiantes' } as const
    : { table: 'asistencia_docentes', person: 'id_profesor', target: 'id_profesor', profile: 'profesores' } as const;
}

export function canCloseDay(fecha: string, fin: string, now: string) {
  return `${fecha} ${fin}:00` <= now;
}

export function findDailyMark(person: DailyPerson, tipo: MarkType) {
  return tipo === 'entrada' ? person.entrada : person.salida;
}

export function canJustify(person: DailyPerson) {
  return person.entrada ? person.entrada.estado !== 'justificado' : person.puedeCerrar;
}

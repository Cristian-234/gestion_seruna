import { z } from 'zod';

export const cardAlphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const manualPattern = new RegExp(`^[${cardAlphabet}]{16}$`);
const printedPattern = new RegExp(`^SERUNA2\\.[${cardAlphabet}]{16}$`);
export const qrPattern = new RegExp(`^SERUNA1\\.[A-Za-z0-9_-]{43}$|${printedPattern.source}`);

export function normalizeAttendanceCode(value: string) {
  const text = value.trim();
  if (qrPattern.test(text)) return text;
  const upper = text.toUpperCase();
  if (printedPattern.test(upper)) return upper;
  const manual = upper.replace(/[\s-]/g, '');
  return manualPattern.test(manual) ? `SERUNA2.${manual}` : null;
}

export const cardGroups = z.enum(['estudiante', 'docente']);
const profileId = z.number().int().positive().max(4294967295);
export const attendanceDni = z.string().trim().regex(/^\d{8}$/, 'El DNI debe tener 8 dígitos.');
const markType = z.enum(['entrada', 'salida']);
export const qrAction = z.union([
  z.object({ action: z.literal('marcar'), codigo: z.string().max(80)
    .transform(normalizeAttendanceCode).pipe(z.string({ invalid_type_error: 'El código no corresponde a un carné Seruna.' })),
    tipo: markType }),
  z.object({ action: z.literal('buscar_dni'), dni: attendanceDni }).strict(),
  z.object({ action: z.literal('marcar_dni'), dni: attendanceDni, grupo: cardGroups, id: profileId, tipo: markType }).strict(),
  z.object({ action: z.enum(['emitir', 'revocar']) }).and(z.union([
    z.object({ estudiante: profileId, docente: z.never().optional() }),
    z.object({ docente: profileId, estudiante: z.never().optional() }),
  ])),
]);

export type CardGroup = z.infer<typeof cardGroups>;
export type MarkType = 'entrada' | 'salida';
export interface CardRow {
  id: number; nombre: string; dni: string; nivel: string | null; grado: number | null; seccion: string | null;
  anio: number; emitido: number; vence: string;
  foto_url?: string | null;
}
export interface AttendanceMark {
  id: number; nombre: string; nivel: string | null; grado: number | null; seccion: string | null;
  hora: string; fecha: string; tipo: MarkType; grupo: CardGroup;
  origen: 'qr' | 'manual';
  estado: 'presente' | 'tardanza' | 'ausente' | 'justificado';
}
export type AttendancePerson = Pick<AttendanceMark, 'id' | 'nombre' | 'nivel' | 'grado' | 'seccion' | 'grupo'>;
export interface AttendanceCardDetails extends Omit<CardRow, 'dni' | 'emitido'> {
  colegio: string;
  grupo: CardGroup;
}
export interface IssuedCard extends AttendanceCardDetails {
  codigo: string;
}

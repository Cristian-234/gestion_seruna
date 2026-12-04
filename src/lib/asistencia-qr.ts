import { z } from 'zod';

export const qrPattern = /^SERUNA1\.[A-Za-z0-9_-]{43}$/;
export const qrAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('emitir'), estudiante: z.number().int().positive().max(4294967295) }),
  z.object({ action: z.literal('revocar'), estudiante: z.number().int().positive().max(4294967295) }),
  z.object({ action: z.literal('marcar'), codigo: z.string().trim().regex(qrPattern, 'Este código no corresponde a un carnet Seruna.'),
    tipo: z.enum(['entrada', 'salida']) }),
]);

export type MarkType = 'entrada' | 'salida';
export interface StudentCardRow {
  id: number; nombre: string; dni: string; nivel: string; grado: number; seccion: string;
  anio: number; emitido: number; vence: string;
}
export interface AttendanceMark {
  id: number; nombre: string; nivel: string | null; grado: number | null; seccion: string | null;
  hora: string; fecha: string; tipo: MarkType;
}
export interface IssuedCard extends Omit<StudentCardRow, 'dni' | 'emitido'> { codigo: string; colegio: string }

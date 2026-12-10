import { z } from 'zod';

export const qrPattern = /^SERUNA1\.[A-Za-z0-9_-]{43}$/;
export const cardGroups = z.enum(['estudiante', 'docente']);
const profileId = z.number().int().positive().max(4294967295);
export const qrAction = z.union([
  z.object({ action: z.literal('marcar'), codigo: z.string().trim().regex(qrPattern, 'Este código no corresponde a un carnet Seruna.'),
    tipo: z.enum(['entrada', 'salida']) }),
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
}
export interface AttendanceMark {
  id: number; nombre: string; nivel: string | null; grado: number | null; seccion: string | null;
  hora: string; fecha: string; tipo: MarkType; grupo: CardGroup;
}
export interface IssuedCard extends Omit<CardRow, 'dni' | 'emitido'> { codigo: string; colegio: string; grupo: CardGroup }

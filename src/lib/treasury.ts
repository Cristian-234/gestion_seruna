import { z } from 'zod';

export const concepts = { cuota_ingreso: 'Cuota de ingreso', matricula: 'Matrícula', pension: 'Pensión' } as const;
export const methods = { efectivo: 'Efectivo', transferencia: 'Transferencia', yape: 'Yape', plin: 'Plin', otro: 'Otro' } as const;
export const feeStates = { pendiente: 'Pendiente', pagado_parcial: 'Pago parcial', pagado: 'Pagada', anulado: 'Anulada' } as const;
export const treasuryId = z.coerce.number().int().positive().max(4294967295);
const amount = z.string().trim().regex(/^\d{1,6}(?:\.\d{1,2})?$/, 'Ingrese un importe con hasta dos decimales.');
const reason = z.string().trim().min(1, 'Indique el motivo.').max(300);
export const treasuryAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('cobrar'), id: treasuryId, importe: amount.refine((v) => Number(v) > 0, 'Ingrese un importe mayor a cero.'),
    metodo: z.enum(['efectivo', 'transferencia', 'yape', 'plin', 'otro']), operacion: z.string().trim().max(50).optional() }),
  z.object({ action: z.literal('descuento'), id: treasuryId, importe: amount, motivo: reason }),
  z.object({ action: z.literal('anular'), id: treasuryId, motivo: reason }),
]);

export type Concept = keyof typeof concepts;
export type Method = keyof typeof methods;
export type FeeState = keyof typeof feeStates;
export interface TreasuryEnrollment { id: number; nombre: string; dni: string; nivel: string; grado: number; seccion: string; estado: string; }
export interface TreasuryFee {
  id: number; tipo_cuota: Concept; mes: number | null; anio: number; fecha_vencimiento: string;
  monto_original: string; descuento: string; recargo_mora: string; monto_final: string;
  abonado: string; saldo: string; vencida: number; estado: FeeState;
}
export interface TreasuryPayment {
  id: number; id_cuota: number; recibo_numero: string; fecha: string; monto_pagado: string;
  tipo_cuota: Concept; mes: number | null; anio: number; metodo_pago: Method;
  anulado: number; motivo_anulacion: string | null; numero_operacion: string | null;
}
export interface TreasuryStatement { alumno: TreasuryEnrollment; cuotas: TreasuryFee[]; pagos: TreasuryPayment[]; }
export const money = (value: number | string) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value));
export function conceptLabel(row: { tipo_cuota: Concept; mes: number | null; anio: number }) {
  const month = row.mes ? new Intl.DateTimeFormat('es-PE', { month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2020, row.mes - 1, 1))) : '';
  return [concepts[row.tipo_cuota], month, row.anio].filter(Boolean).join(' · ');
}

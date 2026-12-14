import { z } from 'zod';

export const payrollYear = z.coerce.number().int().min(1901).max(2155);
export const payrollMonth = z.coerce.number().int().min(1).max(12);
const id = z.number().int().positive().max(4294967295);
const monetary = z.string().trim().regex(/^\d{1,6}(?:\.\d{1,2})?$/, 'Use un importe con hasta dos decimales.');
const hours = z.string().trim().regex(/^\d{1,4}(?:\.\d)?$/, 'Use hasta un decimal en las horas.');
const positiveRate = monetary.refine((value) => Number(value) > 0, 'El importe debe ser mayor a cero.');
const period = { id, mes: z.number().int().min(1).max(12) };
const hoursPeriod = { ...period, id_horas: id.optional() };
const comment = z.string().trim().max(300).default('');
const contractData = z.object({
  id: id.optional(), id_profesor: id, anio: payrollYear,
  tipo: z.enum(['sueldo_fijo', 'por_horas']), importe: positiveRate, horas_max_mes: hours.optional(),
  fecha_inicio: z.string().date(), fecha_fin: z.string().date().optional(),
  observaciones: comment, activo: z.boolean().default(true),
});
export const payrollAction = z.discriminatedUnion('action', [
  contractData.extend({ action: z.literal('contrato') }),
  z.object({ action: z.literal('horas'), ...hoursPeriod, desde: z.string().date().optional(), hasta: z.string().date().optional(),
    horas: hours, enviar: z.boolean(), observacion: comment }),
  z.object({ action: z.literal('revisar'), ...hoursPeriod, aprobar: z.boolean(), observacion: comment }),
  z.object({ action: z.literal('pagar'), ...hoursPeriod, fecha_pago: z.string().date(),
    metodo_pago: z.enum(['efectivo', 'transferencia', 'otro']),
    numero_operacion: z.string().trim().max(50).default(''),
    descuentos: monetary, bonificaciones: monetary, confirmar_mes_parcial: z.boolean().default(false),
  }),
]);

export const contractLabels = { sueldo_fijo: 'Sueldo fijo', por_horas: 'Por horas' } as const;
export const hourLabels = { borrador: 'Borrador', enviado: 'Por revisar', aprobado: 'Aprobadas', rechazado: 'Rechazadas' } as const;
export const paymentMethods = { efectivo: 'Efectivo', transferencia: 'Transferencia', otro: 'Otro' } as const;
export interface PayrollHours {
  id: number; id_contrato: number; desde: string | null; hasta: string | null;
  horas: string; estado: keyof typeof hourLabels; observacion: string | null;
  id_pago: number | null; base: string;
}
export interface PayrollPayment {
  id: number; id_contrato: number; id_horas: number | null; fecha: string;
  metodo: keyof typeof paymentMethods; referencia: string | null;
  base: string; neto: string; descuentos: string; bonificaciones: string;
}
export interface PayrollContract {
  id: number; id_profesor: number; anio: number; nombre: string; dni: string; activo: number;
  tipo_contrato: keyof typeof contractLabels; sueldo_mensual: string | null; tarifa_hora: string | null;
  horas_max_mes: string | null; fecha_inicio: string; fecha_fin: string | null; observaciones: string | null;
  con_movimientos: number; mes_habilitado: number;
  horas_trabajadas: string | null; estado_horas: keyof typeof hourLabels | null; observacion_horas: string | null;
  base: string | null; id_pago: number | null; monto_base: string | null; monto_neto: string | null;
  descuentos: string | null; bonificaciones: string | null; fecha_pago: string | null;
  metodo_pago: keyof typeof paymentMethods | null; numero_operacion: string | null;
  tramos: PayrollHours[]; pagos: PayrollPayment[];
}
export interface PayrollData {
  years: { anio: number; activo: number }[];
  teachers: { id: number; nombre: string; dni: string }[];
  contracts: PayrollContract[];
  today: string;
}

import { z } from 'zod';
import type { Mark } from '@/lib/gradebook';
import type { Concept, FeeState, Method } from '@/lib/treasury';

export const guardianModule = z.enum(['notas', 'asistencia', 'pagos', 'observaciones']);
export type GuardianModule = z.infer<typeof guardianModule>;
export const guardianLabels = {
  notas: 'Notas', asistencia: 'Asistencia', pagos: 'Pagos', observaciones: 'Observaciones',
} as const;

export interface LinkedStudent {
  id: number; nombre: string; parentesco: string; permisos: Record<GuardianModule, boolean>;
  matriculas: { id: number; anio: number; nivel: string; grado: number; seccion: string; estado: string }[];
}
export interface GuardianGrade extends Mark {
  id: number; area: string; capacidad: string; bimestre: number;
}
export interface GuardianAttendance {
  id: number; fecha: string; hora: string | null; tipo: 'entrada' | 'salida' | 'clase';
  estado: 'presente' | 'tardanza' | 'ausente' | 'justificado';
}
export interface GuardianFee {
  id: number; tipo_cuota: Concept; mes: number | null; anio: number; fecha_vencimiento: string;
  monto_final: string; abonado: string; saldo: string; estado: FeeState; vencida: number;
}
export interface GuardianPayment {
  id: number; recibo_numero: string; fecha: string; monto_pagado: string; metodo_pago: Method;
  tipo_cuota: Concept; mes: number | null; anio: number; anulado: number;
}
export interface GuardianObservation { id: number; tipo: string; bimestre: number | null; fecha: string; contenido: string; }
export interface GuardianModules {
  notas: { notas: GuardianGrade[] };
  asistencia: { asistencia: GuardianAttendance[] };
  pagos: { cuotas: GuardianFee[]; pagos: GuardianPayment[] };
  observaciones: { observaciones: GuardianObservation[] };
}

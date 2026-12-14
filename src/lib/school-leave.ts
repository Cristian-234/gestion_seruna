import { z } from 'zod';

const day = z.string().date('Ingrese una fecha válida.');
export const teacherLeaveInput = z.object({
  type: z.enum(['Enfermedad', 'Asunto Personal', 'Capacitación', 'Otro']),
  description: z.string().trim().min(1, 'Ingrese el motivo.').max(2000),
  startDate: day,
  endDate: day,
}).strict().refine((value) => value.startDate <= value.endDate, 'La fecha de fin no puede ser anterior a la de inicio.');

export type LeaveStatus = 'Pendiente' | 'Aprobado' | 'Rechazado' | 'Retirada';
export interface LeaveRequest {
  id: number; tipo: string; fecha_solicitud: string; estado: LeaveStatus;
  descripcion: string; fecha_inicio: string; fecha_fin: string;
}
export interface AdminLeaveRequest extends LeaveRequest {
  rol: 'profesor' | 'estudiante'; nombre_personal: string;
}

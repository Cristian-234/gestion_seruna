import { z } from 'zod';

export const entryLabels = {
  nuevo: 'Nuevo', promocion: 'Promoción', reingreso: 'Reingreso',
  traslado_entrada: 'Traslado de entrada',
} as const;

export const enrollmentStates = {
  activo: 'Activa', retirado: 'Retiro', trasladado_salida: 'Traslado de salida',
  egresado: 'Egreso', promovido: 'Promoción',
} as const;

export const schoolDate = z.string().date('Ingrese una fecha válida.');
const id = z.number().int().positive().max(4294967295);

export const enrollmentSchema = z.object({
  id_estudiante: id,
  id_grado_seccion: id,
  anio: z.number().int().min(1901).max(2155),
  tipo_ingreso: z.enum(['nuevo', 'promocion', 'reingreso', 'traslado_entrada']),
  fecha_matricula: schoolDate,
  colegio_origen: z.string().trim().max(200).optional(),
  codigo_modular_origen: z.string().trim().max(20).optional(),
  bimestre_ingreso: z.number().int().min(1).max(4).optional(),
  mes_inicio_cobro: z.number().int().min(1).max(12).optional(),
  notas_bimestres_ant: z.string().trim().max(8000).optional(),
  cuota_ingreso_aplicada: z.boolean(),
  observaciones: z.string().trim().max(2000).optional(),
}).superRefine((value, ctx) => {
  if (Number(value.fecha_matricula.slice(0, 4)) !== value.anio) {
    ctx.addIssue({ code: 'custom', path: ['fecha_matricula'], message: 'La fecha debe corresponder al año escolar.' });
  }
  if (value.tipo_ingreso !== 'traslado_entrada') return;
  if (!value.colegio_origen) ctx.addIssue({ code: 'custom', path: ['colegio_origen'], message: 'Indique el colegio de origen.' });
  if (!value.bimestre_ingreso) ctx.addIssue({ code: 'custom', path: ['bimestre_ingreso'], message: 'Indique el bimestre de ingreso.' });
  if (!value.mes_inicio_cobro || value.mes_inicio_cobro < Number(value.fecha_matricula.slice(5, 7))) {
    ctx.addIssue({ code: 'custom', path: ['mes_inicio_cobro'], message: 'El primer mes de cobro no puede ser anterior al mes de ingreso.' });
  }
});

export const departureSchema = z.object({
  id,
  estado: z.enum(['retirado', 'trasladado_salida']),
  fecha_retiro: schoolDate,
  motivo_retiro: z.string().trim().min(1, 'Ingrese el motivo.').max(300),
});

export type EnrollmentInput = z.infer<typeof enrollmentSchema>;
export type DepartureInput = z.infer<typeof departureSchema>;

export interface EnrollmentData {
  anio: number | null;
  years: { anio: number; activo: number; inicio: string }[];
  students: { id: number; nombre: string; dni: string }[];
  sections: { id: number; nivel: string; grado: number; seccion: string; capacidad_max: number; ocupadas: number }[];
  enrollments: {
    id: number; nombre: string; dni: string; nivel: string; grado: number; seccion: string;
    tipo_ingreso: keyof typeof entryLabels; estado: keyof typeof enrollmentStates;
    fecha_matricula: string; fecha_retiro: string | null; motivo_retiro: string | null;
    colegio_origen: string | null; codigo_modular_origen: string | null; bimestre_ingreso: number | null;
    mes_inicio_cobro: number | null; notas_bimestres_ant: unknown; observaciones: string | null;
  }[];
}

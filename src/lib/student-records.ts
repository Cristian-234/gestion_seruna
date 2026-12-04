import { z } from 'zod';

export const recordId = z.number().int().positive().max(4294967295);
export const observationKinds = {
  academico: 'Académica', logro: 'Logro', mejora: 'Mejora', asistencia: 'Asistencia',
  comportamiento: 'Comportamiento', otro: 'Otra',
} as const;
export const incidentKinds = {
  comportamiento: 'Comportamiento', agresion_verbal: 'Agresión verbal', agresion_fisica: 'Agresión física',
  inasistencia_injustificada: 'Inasistencia injustificada', falta_uniforme: 'Falta de uniforme',
  uso_celular: 'Uso de celular', dano_material: 'Daño material', plagio: 'Plagio', otro: 'Otra',
} as const;
export const seriousness = { leve: 'Leve', moderado: 'Moderada', grave: 'Grave' } as const;
const optionalText = z.string().trim().max(3000).default('');
const requiredText = z.string().trim().min(1, 'Escriba el detalle del registro.').max(3000);

export const recordAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('observacion'), matricula: recordId,
    tipo: z.enum(['comportamiento', 'academico', 'asistencia', 'logro', 'mejora', 'otro']),
    bimestre: z.number().int().min(1).max(4).nullable(), contenido: requiredText, visible_apoderado: z.boolean(),
  }),
  z.object({ action: z.literal('incidencia'), matricula: recordId,
    tipo: z.enum(['comportamiento', 'agresion_verbal', 'agresion_fisica', 'inasistencia_injustificada',
      'falta_uniforme', 'uso_celular', 'dano_material', 'plagio', 'otro']),
    gravedad: z.enum(['leve', 'moderado', 'grave']), descripcion: requiredText,
    medida: optionalText, fecha: z.string().date().nullable(),
  }),
  z.object({ action: z.literal('seguimiento'), id: recordId,
    medida: optionalText, seguimiento: optionalText, notificado: z.boolean(),
  }),
]);

export interface StudentRecordEnrollment {
  id: number; nombre: string; dni: string; nivel: string; grado: number; seccion: string;
  anio: number; estado: string; editable: boolean;
}
export interface Observation {
  id: number; tipo: keyof typeof observationKinds; fecha: string; bimestre: number | null;
  contenido: string; visible_apoderado: number; docente: string | null;
}
export interface Incident {
  id: number; tipo: keyof typeof incidentKinds; fecha: string; nivel_gravedad: keyof typeof seriousness;
  descripcion: string; medida_tomada: string | null; observacion_seguim: string | null;
  notificado_apoderado: number; fecha_notif_apo: string | null; docente: string | null;
}
export interface StudentRecordDetail {
  alumno: StudentRecordEnrollment; observaciones: Observation[]; incidencias: Incident[];
}

import { z } from 'zod';
import { scheduleBlocks, type ScheduleBlock } from '@/lib/school-schedule';

export const academicId = z.number().int().positive().max(4294967295);
export const academicYear = z.number().int().min(1901).max(2155);
export const areaLevels = { inicial: 'Inicial', primaria: 'Primaria', secundaria: 'Secundaria',
  ambos: 'Primaria y secundaria', todos: 'Todos los niveles' } as const;
export type AreaLevel = keyof typeof areaLevels;
export type SectionLevel = 'primaria' | 'secundaria';

export function matchesLevel(area: AreaLevel, section: SectionLevel) {
  return area === section || area === 'ambos' || area === 'todos';
}

export const academicAction = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('area'), id: academicId.optional(),
    codigo_siagie: z.string().trim().min(1).max(10).regex(/^[A-Za-z0-9_-]+$/, 'Use un código SIAGIE válido.'),
    nombre: z.string().trim().min(1).max(150),
    nivel: z.enum(['inicial', 'primaria', 'secundaria', 'ambos', 'todos']),
    orden_display: z.number().int().min(0).max(255), activo: z.boolean(),
  }),
  z.object({
    action: z.literal('capacidad'), id: academicId.optional(), id_area: academicId,
    codigo: z.string().trim().min(1).max(10).regex(/^[A-Za-z0-9_.-]+$/, 'Use un código de capacidad válido.'),
    nombre: z.string().trim().min(1).max(200), orden: z.number().int().min(1).max(255), activo: z.boolean(),
  }),
  z.object({
    action: z.literal('curso'), id_area: academicId, id_grado_seccion: academicId, anio: academicYear,
    nombre: z.string().trim().min(1).max(150), descripcion: z.string().trim().max(2000).default(''),
    id_profesor: academicId.nullable(),
    bloques: scheduleBlocks.optional(),
  }),
  z.object({ action: z.literal('editar_curso'), id: academicId,
    nombre: z.string().trim().min(1).max(150), descripcion: z.string().trim().max(2000).default(''),
    activo: z.boolean(), id_profesor: academicId.nullable(), bloques: scheduleBlocks.optional(),
  }),
]);

export interface AcademicArea {
  id: number; codigo_siagie: string; nombre: string; nivel: AreaLevel;
  activo: number; orden_display: number; en_uso: number; capacidades: number;
}
export interface AcademicCapability {
  id: number; codigo: string; nombre: string; orden: number; activo: number; en_uso: number;
}
export interface AcademicSection { id: number; grado: number; seccion: string; nivel: SectionLevel; activo: number }
export interface AcademicTeacher { id: number; nombre: string; especialidad: string | null }
export interface AcademicCourse {
  id: number; id_area: number; id_grado_seccion: number; anio: number; nombre: string;
  descripcion: string | null; activo: number; id_profesor: number | null; profesor: string | null;
  profesor_disponible: number; area: string; codigo_siagie: string;
  bloques: ScheduleBlock[];
}
export interface AcademicCatalog {
  areas: AcademicArea[]; teachers: AcademicTeacher[]; sections: AcademicSection[]; years: { anio: number; activo: number }[];
}

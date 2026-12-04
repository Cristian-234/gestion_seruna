import { z } from 'zod';

export const gradeId = z.number().int().positive().max(4294967295);
export const terms = z.number().int().min(1).max(4);
export const grades = ['C', 'B', 'A', 'AD'] as const;
const mark = z.object({
  nota: z.enum(grades).nullable(),
  conclusion_desc: z.string().trim().max(3000).nullable().transform((value) => value || null),
});
export const sheetSchema = z.object({ curso: gradeId, capacidad: gradeId, bimestre: terms });
export const saveGradesSchema = sheetSchema.extend({
  cambios: z.array(mark.extend({ matricula: gradeId, anterior: mark })).min(1).max(255),
}).refine(({ cambios }) => new Set(cambios.map((row) => row.matricula)).size === cambios.length,
  'No se puede repetir una matrícula en el mismo envío.');

export type Mark = z.infer<typeof mark>;
export function requiresConclusion(level: string, grade: Mark['nota']) {
  return grade === 'C' || (level === 'primaria' && grade === 'B');
}
export interface GradebookCourse {
  id: number; nombre: string; anio: number; nivel: string; grado: number; seccion: string; activo: number;
}
export interface GradebookCapability { id: number; codigo: string; nombre: string; orden: number; }
export interface GradebookRow extends Mark {
  matricula: number; nombre: string; estado: string; bimestre_ingreso: number | null; editable: boolean;
}
export interface GradebookSheet { rows: GradebookRow[]; }

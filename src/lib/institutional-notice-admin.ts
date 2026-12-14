import { z } from 'zod';

export const noticeAudiences = {
  todos: 'Toda la comunidad',
  docentes: 'Docentes',
  estudiantes: 'Estudiantes',
  apoderados: 'Apoderados',
  admin: 'Administración',
} as const;

export const noticeInput = z.object({
  titulo: z.string().trim().min(1, 'Ingrese el título.').max(200),
  contenido: z.string().trim().min(1, 'Ingrese el mensaje.').max(5000),
  publico_objetivo: z.enum(['todos', 'docentes', 'estudiantes', 'apoderados', 'admin']),
  fecha_exp: z.string().date('Ingrese una fecha válida.').nullable(),
  activo: z.boolean(),
}).strict();

export type InstitutionalNoticeInput = z.infer<typeof noticeInput>;
export type InstitutionalNotice = Omit<InstitutionalNoticeInput, 'activo'> & {
  id: number;
  activo: number;
  autor: string;
  fecha_pub: string | null;
  estado: 'publicado' | 'no_publicado' | 'vencido' | 'programado';
};

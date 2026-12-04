import { z } from 'zod';

export const recordId = z.number().int().positive().max(4294967295);
const optionalText = (length: number) => z.string().trim().max(length).default('');
const httpsUrl = z.string().max(500).url().refine((url) => url.startsWith('https://'), 'Use una URL HTTPS.');
export const profileRole = z.enum(['estudiante', 'apoderado']);
const person = z.object({
  dni: z.string().trim().min(1).max(20), nombre: z.string().trim().min(1).max(100),
  apellido_paterno: z.string().trim().min(1).max(100),
  apellido_materno: z.string().trim().max(100),
  email: z.string().trim().email().max(150), direccion: optionalText(300),
  password: z.string().min(8).refine((s) => new TextEncoder().encode(s).length <= 72, 'Máximo 72 bytes.').optional(),
});
export const profileSchema = z.discriminatedUnion('rol', [
  person.extend({
    rol: z.literal('estudiante'), codigo_siagie: optionalText(20),
    fecha_nacimiento: z.string().date('Ingrese una fecha válida.'),
    genero: z.enum(['M', 'F', 'Otro']), telefono: optionalText(20),
    foto_url: z.union([httpsUrl, z.literal('')]).default(''),
  }),
  person.extend({
    rol: z.literal('apoderado'), telefono_celular: optionalText(20), telefono_fijo: optionalText(20),
    email_contacto: z.union([z.string().trim().email().max(150), z.literal('')]).default(''),
    ocupacion: optionalText(150),
  }),
]);
export type ProfileInput = z.infer<typeof profileSchema>;
export type ProfileRow = {
  [Role in ProfileInput['rol']]: Omit<Extract<ProfileInput, { rol: Role }>, 'password'> & { id: number; activo: number };
}[ProfileInput['rol']];

export const relationships = ['padre', 'madre', 'abuelo', 'abuela', 'tio', 'tia', 'tutor', 'otro'] as const;
export const permissions = {
  es_apoderado_legal: 'Apoderado legal',
  puede_ver_pagos: 'Pagos', puede_ver_notas: 'Notas',
  puede_ver_asistencia: 'Asistencia', puede_ver_obs: 'Observaciones',
} as const;
export const relationshipSchema = z.object({
  id_estudiante: recordId, id_apoderado: recordId, parentesco: z.enum(relationships),
  es_apoderado_legal: z.boolean(), puede_ver_pagos: z.boolean(), puede_ver_notas: z.boolean(),
  puede_ver_asistencia: z.boolean(), puede_ver_obs: z.boolean(),
});
export type RelationshipInput = z.infer<typeof relationshipSchema>;
export type RelationshipRow = RelationshipInput & { id: number; activo: number; nombre: string; dni: string; cuenta_activa: number };

export const documentLabels = {
  dni: 'DNI', partida_nacimiento: 'Partida de nacimiento', certificado_estudios: 'Certificado de estudios',
  constancia_traslado: 'Constancia de traslado', ficha_matricula: 'Ficha de matrícula', foto_carnet: 'Foto de carné',
  informe_medico: 'Informe médico', autorizacion_apoderado: 'Autorización del apoderado', otros: 'Otros',
} as const;
export const documentSchema = z.object({
  id_estudiante: recordId,
  tipo: z.enum(['dni', 'partida_nacimiento', 'certificado_estudios', 'constancia_traslado',
    'ficha_matricula', 'foto_carnet', 'informe_medico', 'autorizacion_apoderado', 'otros']),
  nombre_archivo: z.string().trim().min(1).max(200).regex(/^[^/\\\x00-\x1f]+$/),
  anio_escolar: z.number().int().min(1901).max(2155).optional(),
  observacion: optionalText(300),
});
export type DocumentInput = z.infer<typeof documentSchema>;
export type DocumentRow = Omit<DocumentInput, 'anio_escolar'> & { id: number; anio_escolar: number | null; fecha: string; autor: string | null };
export const maxFileSize = 4 * 1024 * 1024;

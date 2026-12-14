import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { modularCode, sameModularCode } from '@/lib/school-modular-codes';

const schoolSchema = z.object({
  razon_social: z.string().trim().min(1).max(200),
  ruc: z.string().regex(/^\d{11}$/, 'El RUC debe tener 11 dígitos'),
  codigo_modular_primaria: modularCode.nullable(),
  codigo_modular_secundaria: modularCode.nullable(),
  ugel: z.union([z.string().max(100), z.null()]),
  dre: z.union([z.string().max(100), z.null()]),
  nivel_educativo: z.string().min(1).max(150),
  direccion: z.string().min(1).max(300),
  distrito: z.union([z.string().max(100), z.null()]),
  provincia: z.union([z.string().max(100), z.null()]),
  departamento: z.union([z.string().max(100), z.null()]),
  telefono: z.union([z.string().max(20), z.null()]),
  email: z.union([z.string().email().max(150), z.literal(''), z.null()]),
  sitio_web: z.union([z.string().max(200), z.null()]),
  logo_url: z.union([z.string().max(500), z.null()]),
  nombre_director: z.union([z.string().max(200), z.null()]),
  dni_director: z.union([z.string().max(12), z.null()]),
  firma_director_url: z.union([z.string().max(500), z.null()]),
  sello_url: z.union([z.string().max(500), z.null()]),
  resolucion_autorizacion: z.union([z.string().max(100), z.null()]),
}).refine((data) => !sameModularCode(data.codigo_modular_primaria, data.codigo_modular_secundaria),
  { message: 'Primaria y secundaria deben tener códigos modulares distintos.' });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    const admin = await requireAdmin(conn, req, res);
    if (!admin) return;
    if (req.method === 'GET') {
      const [rows] = await conn.query('SELECT * FROM configuracion_colegio WHERE id = 1 LIMIT 1');
      return res.status(200).json({ config: Array.isArray(rows) ? rows[0] ?? null : null });
    }
    if (req.method !== 'PUT') {
      res.setHeader('Allow', 'GET, PUT');
      return res.status(405).json({ error: 'Método no permitido' });
    }
    const parsed = schoolSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    const value = parsed.data;
    await conn.execute(`UPDATE configuracion_colegio SET
      razon_social=?, ruc=?, codigo_modular_primaria=?, codigo_modular_secundaria=?, ugel=?, dre=?, nivel_educativo=?, direccion=?, distrito=?, provincia=?,
      departamento=?, telefono=?, email=?, sitio_web=?, logo_url=?, nombre_director=?, dni_director=?, firma_director_url=?,
      sello_url=?, resolucion_autorizacion=? WHERE id=1`, [
      value.razon_social, value.ruc, value.codigo_modular_primaria || null, value.codigo_modular_secundaria || null,
      value.ugel || null, value.dre || null,
      value.nivel_educativo, value.direccion, value.distrito || null, value.provincia || null, value.departamento || null,
      value.telefono || null, value.email || null, value.sitio_web || null, value.logo_url || null,
      value.nombre_director || null, value.dni_director || null, value.firma_director_url || null,
      value.sello_url || null, value.resolucion_autorizacion || null,
    ]);
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Error actualizando configuración institucional:', error);
    return res.status(500).json({ error: 'No se pudo guardar la configuración institucional' });
  } finally {
    conn.release();
  }
}

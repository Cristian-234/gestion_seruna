import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

const sectionSchema = z.object({
  nivel: z.enum(['primaria', 'secundaria']),
  grado: z.coerce.number().int().min(1).max(6),
  seccion: z.string().trim().min(1).max(2).transform((value) => value.toUpperCase()),
  turno: z.enum(['mañana', 'tarde', 'noche']),
  capacidad_max: z.coerce.number().int().min(1).max(255),
  activo: z.boolean(),
}).superRefine((value, context) => {
  if (value.nivel === 'secundaria' && value.grado > 5) context.addIssue({ code: 'custom', path: ['grado'], message: 'Secundaria comprende del 1.° al 5.° grado' });
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    const admin = await requireAdmin(conn, req, res);
    if (!admin) return;
    if (req.method === 'GET') {
      const [sections] = await conn.query<RowDataPacket[]>('SELECT * FROM grados_secciones ORDER BY nivel, grado, seccion');
      return res.status(200).json({ sections });
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      const parsed = sectionSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
      const value = parsed.data;
      if (req.method === 'POST') {
        const [result] = await conn.execute<ResultSetHeader>('INSERT INTO grados_secciones (nivel, grado, seccion, turno, capacidad_max, activo) VALUES (?, ?, ?, ?, ?, ?)', [value.nivel, value.grado, value.seccion, value.turno, value.capacidad_max, value.activo ? 1 : 0]);
        return res.status(201).json({ id: result.insertId });
      }
      const id = Number(req.query.id);
      if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'ID de sección inválido' });
      const [existingSection] = await conn.execute<RowDataPacket[]>('SELECT id FROM grados_secciones WHERE id=?', [id]);
      if (!existingSection.length) return res.status(404).json({ error: 'Sección no encontrada' });
      const [result] = await conn.execute<ResultSetHeader>('UPDATE grados_secciones SET nivel=?, grado=?, seccion=?, turno=?, capacidad_max=?, activo=? WHERE id=?', [value.nivel, value.grado, value.seccion, value.turno, value.capacidad_max, value.activo ? 1 : 0, id]);
      void result;
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'DELETE') {
      const id = Number(req.query.id);
      if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'ID de sección inválido' });
      const [existingSection] = await conn.execute<RowDataPacket[]>('SELECT id FROM grados_secciones WHERE id=?', [id]);
      if (!existingSection.length) return res.status(404).json({ error: 'Sección no encontrada' });
      const [result] = await conn.execute<ResultSetHeader>('UPDATE grados_secciones SET activo=0 WHERE id=?', [id]);
      void result;
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return res.status(405).json({ error: 'Método no permitido' });
  } catch (error: unknown) {
    if (isDuplicateKey(error)) return res.status(409).json({ error: 'El grado y la sección ya están registrados' });
    console.error('Error administrando secciones:', error);
    return res.status(500).json({ error: 'No se pudo completar la operación' });
  } finally {
    conn.release();
  }
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY';
}

import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

const amount = z.coerce.number().min(0).max(999999.99);
const yearSchema = z.object({
  anio: z.coerce.number().int().min(2000).max(2155),
  monto_cuota_ingreso_inicial: amount, monto_matricula_inicial: amount, monto_pension_inicial: amount,
  monto_cuota_ingreso_primaria: amount, monto_matricula_primaria: amount, monto_pension_primaria: amount,
  monto_cuota_ingreso_secundaria: amount, monto_matricula_secundaria: amount, monto_pension_secundaria: amount,
  dias_mora: z.coerce.number().int().min(0).max(255), porcentaje_mora: z.coerce.number().min(0).max(999.99),
  fecha_inicio_anio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), fecha_fin_anio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  activo: z.boolean(),
}).superRefine((value, context) => {
  for (const level of ['inicial', 'primaria', 'secundaria'] as const) {
    if (value[`monto_matricula_${level}`] > value[`monto_pension_${level}`]) {
      context.addIssue({ code: 'custom', path: [`monto_matricula_${level}`], message: `La matrícula de ${level} no puede superar la pensión` });
    }
  }
  if (value.fecha_fin_anio < value.fecha_inicio_anio) context.addIssue({ code: 'custom', path: ['fecha_fin_anio'], message: 'La fecha de fin debe ser posterior al inicio' });
});

const columns = ['anio','monto_cuota_ingreso_inicial','monto_matricula_inicial','monto_pension_inicial','monto_cuota_ingreso_primaria','monto_matricula_primaria','monto_pension_primaria','monto_cuota_ingreso_secundaria','monto_matricula_secundaria','monto_pension_secundaria','dias_mora','porcentaje_mora','fecha_inicio_anio','fecha_fin_anio','activo'] as const;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    const admin = await requireAdmin(conn, req, res);
    if (!admin) return;
    if (req.method === 'GET') {
      const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM anio_escolar_config ORDER BY activo DESC, anio DESC');
      return res.status(200).json({ years: rows });
    }
    if (req.method !== 'PUT' && req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST, PUT');
      return res.status(405).json({ error: 'Método no permitido' });
    }
    const parsed = yearSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    const value = parsed.data;
    await conn.beginTransaction();
    if (req.method === 'POST') {
      if (value.activo) {
        await conn.query('SELECT id FROM anio_escolar_config FOR UPDATE');
        await conn.execute('UPDATE anio_escolar_config SET activo=0');
      }
      const columnsSql = columns.join(', ');
      const placeholders = columns.map(() => '?').join(', ');
      const [insert] = await conn.execute<ResultSetHeader>(`INSERT INTO anio_escolar_config (${columnsSql}) VALUES (${placeholders})`, [
        value.anio, value.monto_cuota_ingreso_inicial, value.monto_matricula_inicial, value.monto_pension_inicial,
        value.monto_cuota_ingreso_primaria, value.monto_matricula_primaria, value.monto_pension_primaria,
        value.monto_cuota_ingreso_secundaria, value.monto_matricula_secundaria, value.monto_pension_secundaria,
        value.dias_mora, value.porcentaje_mora, value.fecha_inicio_anio, value.fecha_fin_anio, value.activo ? 1 : 0,
      ]);
      await conn.commit();
      return res.status(201).json({ id: insert.insertId });
    }
    const id = Number(req.query.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      await conn.rollback();
      return res.status(400).json({ error: 'ID del año escolar inválido' });
    }
    if (value.activo) {
      const [existingYears] = await conn.query<RowDataPacket[]>('SELECT id FROM anio_escolar_config FOR UPDATE');
      if (!existingYears.some((year) => Number(year.id) === id)) {
        await conn.rollback();
        return res.status(404).json({ error: 'Año escolar no encontrado' });
      }
      await conn.execute('UPDATE anio_escolar_config SET activo=0 WHERE id<>?', [id]);
    } else {
      const [existingYear] = await conn.execute<RowDataPacket[]>('SELECT id FROM anio_escolar_config WHERE id=? FOR UPDATE', [id]);
      if (!existingYear.length) {
        await conn.rollback();
        return res.status(404).json({ error: 'Año escolar no encontrado' });
      }
    }
    const assignments = columns.map((column) => `${column}=?`).join(', ');
    const [result] = await conn.execute<ResultSetHeader>(`UPDATE anio_escolar_config SET ${assignments} WHERE id=?`, [
      value.anio, value.monto_cuota_ingreso_inicial, value.monto_matricula_inicial, value.monto_pension_inicial,
      value.monto_cuota_ingreso_primaria, value.monto_matricula_primaria, value.monto_pension_primaria,
      value.monto_cuota_ingreso_secundaria, value.monto_matricula_secundaria, value.monto_pension_secundaria,
      value.dias_mora, value.porcentaje_mora, value.fecha_inicio_anio, value.fecha_fin_anio, value.activo ? 1 : 0, id,
    ]);
    void result;
    await conn.commit();
    return res.status(200).json({ ok: true });
  } catch (error: unknown) {
    await conn.rollback().catch(() => undefined);
    if (isDuplicateKey(error)) return res.status(409).json({ error: 'Ya existe una configuración para ese año' });
    console.error('Error actualizando año escolar:', error);
    return res.status(500).json({ error: 'No se pudo guardar el año escolar' });
  } finally {
    conn.release();
  }
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY';
}

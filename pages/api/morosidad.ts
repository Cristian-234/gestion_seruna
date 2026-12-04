import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection } from 'mysql2/promise';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { listMorosidad, processMorosidad } from '@/lib/morosidad';

const schoolYear = z.coerce.number().int().min(1901).max(2155);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const admin = await requireAdmin(conn, req, res);
    if (!admin) return;
    const year = schoolYear.parse(req.method === 'GET' ? req.query.anio : req.body?.anio);
    if (req.method === 'GET') {
      const q = z.string().trim().max(100).parse(req.query.q ?? '');
      res.json({ cuotas: await listMorosidad(conn, year, q) });
    } else res.json(await processMorosidad(conn, year, admin.id));
  } catch (error) {
    if (error instanceof z.ZodError) res.status(400).json({ error: 'Año escolar o búsqueda inválidos.' });
    else {
      console.error('Error aplicando morosidad:', error instanceof Error ? error.name : 'operación fallida');
      res.status(500).json({ error: 'No se completó el proceso. Puede volver a ejecutarlo sin duplicar recargos.' });
    }
  } finally { conn?.release(); }
}

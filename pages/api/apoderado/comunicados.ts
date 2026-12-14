import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection } from 'mysql2/promise';
import { getConnection } from '@/lib/db';
import { institutionalNotices } from '@/lib/school-notices';
import { getSessionUser } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) return res.status(401).json({ error: 'Sesión inválida o expirada.' });
    if (user.rol !== 'apoderado') return res.status(403).json({ error: 'Se requiere una sesión de apoderado.' });
    return res.json(await institutionalNotices(conn, 'apoderados'));
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    console.error('Error en comunicados para apoderados:', code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudieron consultar los comunicados.' });
  } finally { conn?.release(); }
}

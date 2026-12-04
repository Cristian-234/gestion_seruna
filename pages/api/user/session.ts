import type { NextApiRequest, NextApiResponse } from 'next';
import { serialize } from 'cookie';
import { getConnection } from '@/lib/db';
import { getSessionUser, toPublicUser } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido' });
  }
  const conn = await getConnection();
  try {
    const user = await getSessionUser(conn, req);
    if (!user) {
      res.setHeader('Set-Cookie', serialize('auth_token', '', { httpOnly: true, path: '/', maxAge: 0 }));
      return res.status(401).json({ error: 'No autenticado' });
    }
    return res.status(200).json({ user: toPublicUser(user) });
  } catch (error) {
    console.error('Error al validar sesión:', error);
    return res.status(500).json({ error: 'No se pudo validar la sesión' });
  } finally {
    conn.release();
  }
}

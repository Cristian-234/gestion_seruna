
import type { NextApiRequest, NextApiResponse } from 'next';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const token = req.cookies.auth_token;

  if (!token) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  try {
    const user = JSON.parse(token);
    res.status(200).json({ user });
  } catch (error) {
    res.status(400).json({ error: 'Token inválido' });
  }
}

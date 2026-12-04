import type { NextApiRequest, NextApiResponse } from 'next';

export default function handler(_req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Allow', 'GET');
  return res.status(410).json({ error: 'La configuración de tema no forma parte del esquema Seruna v3.2' });
}

import type { NextApiRequest, NextApiResponse } from 'next';

export default function retiredApi(_req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(410).json({ error: 'Esta ruta fue retirada. Use el módulo vigente de Seruna.' });
}

import type { RowDataPacket } from 'mysql2/promise';
import { NextApiRequest, NextApiResponse } from 'next';
import {getConnection} from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;

  if (req.method !== 'GET') return res.status(405).end('Método no permitido');
  const conn = await getConnection();
  try {
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT ROUND(AVG(promedio), 2) AS promedio_general 
       FROM notas_bimestre 
       WHERE id_estudiante = ?`,
      [id]
    );

    res.status(200).json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener promedio', detalle: error });
  } finally {
      conn.release();
  }
}

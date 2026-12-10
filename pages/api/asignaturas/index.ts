import type { RowDataPacket } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  if (req.method === 'GET') {
    try {
      const { clase_id } = req.query;
      
      let query = 'SELECT id, nombre FROM asignaturas';
      const params = [];
      if(clase_id) {
        query += ' WHERE clase_id = ?';
        params.push(clase_id);
      }
      query += ' ORDER BY nombre';

      const [rows] = await conn.query(query, params);
      conn.release();

      const subjects = (rows as RowDataPacket[]).map((row) => ({
        id: row.id,
        name: row.nombre
      }));

      res.status(200).json(subjects);
    } catch (error) {
      console.error('Error al obtener materias:', error);
      conn.release();
      res.status(500).json({ error: 'Error interno del servidor' });
    }
    return;
  }

  return res.status(405).json({ error: 'Método no permitido' });
}

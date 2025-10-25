import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import type { RowDataPacket } from 'mysql2';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      let { clase_id } = req.query;
      if (!clase_id) {
        return res.status(400).json({ error: 'Falta el filtro requerido: clase_id' });
      }
      if (Array.isArray(clase_id)) clase_id = clase_id[0];
      
      let query = `
        SELECT id, nombre, apellido, imagen as url_avatar, correo, clase_id
        FROM estudiantes
        WHERE clase_id = ?
      `;
      const params: (string | number)[] = [clase_id];
      
      query += ` ORDER BY apellido, nombre`;
      
      const [estudiantes] = await conn.query(query, params) as RowDataPacket[][];
      res.status(200).json({ estudiantes });
    } else {
      res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    console.error('Error en estudiantes:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
}

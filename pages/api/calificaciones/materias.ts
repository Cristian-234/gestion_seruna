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
      
      const [materiasRows] = await conn.query(
        'SELECT nombre FROM asignaturas WHERE clase_id = ? ORDER BY id',
        [clase_id]
      ) as RowDataPacket[][];
      
      const materias = (materiasRows as RowDataPacket[]).map((row: any) => row.nombre);
      res.status(200).json({ materias });
    } else {
      res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    console.error('Error en materias:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
}

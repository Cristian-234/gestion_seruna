import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import type { RowDataPacket } from 'mysql2';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      let { nivel, grado, seccion } = req.query;
      if (!nivel || !grado || !seccion) {
        return res.status(400).json({ error: 'Faltan filtros requeridos: nivel, grado y sección' });
      }
      if (Array.isArray(nivel)) nivel = nivel[0];
      if (Array.isArray(grado)) grado = grado[0];
      if (Array.isArray(seccion)) seccion = seccion[0];
      const [estudiantes] = await conn.query(
        `SELECT id, nombre, primer_nombre, apellido, url_avatar, correo, nivel, grado, seccion
         FROM estudiantes
         WHERE nivel = ? AND grado = ? AND seccion = ?
         ORDER BY apellido, primer_nombre`,
        [nivel, grado, seccion]
      ) as RowDataPacket[][];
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
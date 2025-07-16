import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import type { RowDataPacket } from 'mysql2';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      let { nivel, grado, seccion } = req.query;
      if (!nivel || !grado) { // Section is now optional for this endpoint
        return res.status(400).json({ error: 'Faltan filtros requeridos: nivel y grado' });
      }
      if (Array.isArray(nivel)) nivel = nivel[0];
      if (Array.isArray(grado)) grado = grado[0];
      if (Array.isArray(seccion)) seccion = seccion[0];
      
      let query = `
        SELECT id, nombre, primer_nombre, apellido, url_avatar, correo, nivel, grado, seccion, fecha_matricula
        FROM estudiantes
        WHERE nivel = ? AND grado = ? AND estado = 'Activo'
      `;
      const params: (string | number)[] = [nivel, Number(grado)];
      
      if (seccion) {
        query += ` AND seccion = ?`;
        params.push(seccion);
      }
      
      query += ` ORDER BY apellido, primer_nombre`;
      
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

import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  const { id } = req.query;
  try {
    if (req.method === 'GET') {
      const [rows] = await conn.query('SELECT * FROM comunicados WHERE id = ?', [id]);
      if (Array.isArray(rows) && rows.length > 0) {
        return res.status(200).json(rows[0]);
      } else {
        return res.status(404).json({ mensaje: 'Comunicado no encontrado' });
      }
    }
    if (req.method === 'PUT') {
      const {
        titulo,
        fecha,
        remitente,
        estado,
        contenido,
        nombre_archivo,
        tamano_archivo,
        tipo_archivo
      } = req.body;
      await conn.query(
        `UPDATE comunicados SET titulo=?, fecha=?, remitente=?, estado=?, contenido=?, nombre_archivo=?, tamano_archivo=?, tipo_archivo=? WHERE id=?`,
        [titulo, fecha, remitente, estado, contenido, nombre_archivo, tamano_archivo, tipo_archivo, id]
      );
      return res.status(200).json({ mensaje: 'Comunicado actualizado correctamente' });
    }
    if (req.method === 'DELETE') {
      await conn.query('DELETE FROM comunicados WHERE id = ?', [id]);
      return res.status(200).json({ mensaje: 'Comunicado eliminado correctamente' });
    }
    res.status(405).json({ mensaje: 'Método no permitido' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error en el servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

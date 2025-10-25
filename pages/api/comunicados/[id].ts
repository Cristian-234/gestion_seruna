import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  const { id } = req.query;
  try {
    if (req.method === 'GET') {
      const [rows] = await conn.query('SELECT * FROM avisos WHERE id = ?', [id]);
      if (Array.isArray(rows) && rows.length > 0) {
        return res.status(200).json(rows[0]);
      } else {
        return res.status(404).json({ mensaje: 'Aviso no encontrado' });
      }
    }
    if (req.method === 'PUT') {
      const {
        titulo,
        contenido,
        importancia,
        rol_destino,
        clase_id
      } = req.body;
      await conn.query(
        `UPDATE avisos SET titulo=?, contenido=?, importancia=?, rol_destino=?, clase_id=? WHERE id=?`,
        [titulo, contenido, importancia, rol_destino, clase_id, id]
      );
      return res.status(200).json({ mensaje: 'Aviso actualizado correctamente' });
    }
    if (req.method === 'DELETE') {
      await conn.query('DELETE FROM avisos WHERE id = ?', [id]);
      return res.status(200).json({ mensaje: 'Aviso eliminado correctamente' });
    }
    res.status(405).json({ mensaje: 'Método no permitido' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error en el servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

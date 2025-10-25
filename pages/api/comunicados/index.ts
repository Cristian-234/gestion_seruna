import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      const [avisos] = await conn.query('SELECT * FROM avisos ORDER BY fecha DESC');
      return res.status(200).json(avisos);
    }
    if (req.method === 'POST') {
      const {
        identificador_emisor,
        identificador_editor,
        titulo,
        contenido,
        archivo,
        importancia,
        rol_destino,
        clase_id
      } = req.body;

      await conn.query(
        'INSERT INTO avisos (identificador_emisor, identificador_editor, titulo, contenido, archivo, importancia, rol_destino, clase_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 
        [identificador_emisor, identificador_editor, titulo, contenido, archivo, importancia, rol_destino, clase_id]
      );
      return res.status(201).json({ mensaje: 'Aviso creado correctamente' });
    }
    res.status(405).json({ mensaje: 'Método no permitido' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error en el servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

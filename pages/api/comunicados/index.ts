import type { RowDataPacket } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      const [comunicados] = await conn.query('SELECT * FROM comunicados ORDER BY fecha DESC, id DESC');
      return res.status(200).json(comunicados);
    }

    if (req.method === 'POST') {
      const {
        titulo,
        contenido,
        remitente,
        estado,
        nombre_archivo,
        tamano_archivo,
        tipo_archivo,
      } = req.body;

      if (!titulo || !remitente) {
        return res.status(400).json({ mensaje: 'Titulo y remitente son obligatorios' });
      }

      const [lastRows] = await conn.query<RowDataPacket[]>('SELECT id FROM comunicados ORDER BY id DESC LIMIT 1');
      const lastId = Array.isArray(lastRows) && lastRows[0]?.id
        ? Number(String(lastRows[0].id).replace(/\D/g, ''))
        : 0;
      const id = `N${String(lastId + 1).padStart(3, '0')}`;

      await conn.query(
        'INSERT INTO comunicados (id, titulo, fecha, remitente, estado, contenido, nombre_archivo, tamano_archivo, tipo_archivo) VALUES (?, ?, CURDATE(), ?, ?, ?, ?, ?, ?)',
        [id, titulo, remitente, estado || 'normal', contenido || null, nombre_archivo || null, tamano_archivo || null, tipo_archivo || null]
      );

      return res.status(201).json({ mensaje: 'Comunicado creado correctamente', id });
    }

    res.status(405).json({ mensaje: 'Metodo no permitido' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error en el servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

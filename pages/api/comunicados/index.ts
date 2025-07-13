import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      const [comunicados] = await conn.query('SELECT * FROM comunicados ORDER BY fecha DESC');
      return res.status(200).json(comunicados);
    }
    if (req.method === 'POST') {
      const {
        id,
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
        `INSERT INTO comunicados (id, titulo, fecha, remitente, estado, contenido, nombre_archivo, tamano_archivo, tipo_archivo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, titulo, fecha, remitente, estado, contenido, nombre_archivo, tamano_archivo, tipo_archivo]
      );
      return res.status(201).json({ mensaje: 'Comunicado creado correctamente' });
    }
    res.status(405).json({ mensaje: 'Método no permitido' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error en el servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
} 
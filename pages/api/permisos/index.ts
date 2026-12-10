import type { ResultSetHeader } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET':
        noStore();
        const { identificador } = req.query;

        if (!identificador || typeof identificador !== 'string') {
          return res.status(400).json({ error: 'ID de usuario (identificador) es requerido.' });
        }

        const [rows] = await conn.query(
          'SELECT * FROM permisos WHERE identificador_emisor = ? ORDER BY fecha_envio DESC',
          [identificador]
        );

        res.status(200).json(rows);
        break;

      case 'POST':
        const {
          identificador: postIdentificador,
          tipo_permiso,
          descripcion,
          fecha_inicio,
          fecha_fin,
        } = req.body;

        if (!postIdentificador || !tipo_permiso || !descripcion || !fecha_inicio || !fecha_fin) {
          return res.status(400).json({ error: 'Faltan campos obligatorios.' });
        }

        await conn.query(
          `INSERT INTO permisos (identificador_emisor, tipo_permiso, descripcion, fecha_inicio, fecha_fin, estado)
           VALUES (?, ?, ?, ?, ?, 'pendiente')`,
          [postIdentificador, tipo_permiso, descripcion, fecha_inicio, fecha_fin]
        );

        res.status(201).json({ mensaje: 'Solicitud de permiso enviada exitosamente.' });
        break;
      
      case 'DELETE':
        const { id } = req.body;
        if (!id) {
          return res.status(400).json({ error: 'ID de la solicitud es requerido.' });
        }

        const [deleteResult] = await conn.query(
            'DELETE FROM permisos WHERE id = ?',
            [id]
        );

        if ((deleteResult as ResultSetHeader).affectedRows === 0) {
          return res.status(404).json({ error: 'Solicitud no encontrada o ya eliminada.' });
        }

        res.status(200).json({ mensaje: 'Solicitud eliminada exitosamente.' });
        break;

      default:
        res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en API de permisos:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

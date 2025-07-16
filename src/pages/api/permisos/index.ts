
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

        const [userRowsGet]: any[] = await conn.query(
            'SELECT id FROM usuarios WHERE identificador = ?',
            [identificador]
        );

        if (userRowsGet.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado.' });
        }
        const userId = userRowsGet[0].id;

        const [rows] = await conn.query(
          'SELECT * FROM solicitudes_permiso WHERE id_usuario = ? ORDER BY fecha_solicitud DESC',
          [userId]
        );

        res.status(200).json(rows);
        break;

      case 'POST':
        const {
          identificador: postIdentificador,
          type,
          description,
          startDate,
          endDate,
        } = req.body;

        if (!postIdentificador || !type || !description || !startDate || !endDate) {
          return res.status(400).json({ error: 'Faltan campos obligatorios.' });
        }
        
        const [userRowsPost]: any[] = await conn.query(
            'SELECT id FROM usuarios WHERE identificador = ?',
            [postIdentificador]
        );
        
        if (userRowsPost.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado para crear la solicitud.' });
        }
        const postUserId = userRowsPost[0].id;

        await conn.query(
          `INSERT INTO solicitudes_permiso (id_usuario, tipo, descripcion, fecha_inicio, fecha_fin, fecha_solicitud, estado)
           VALUES (?, ?, ?, ?, ?, NOW(), 'Pendiente')`,
          [postUserId, type, description, startDate, endDate]
        );

        res.status(201).json({ mensaje: 'Solicitud de permiso enviada exitosamente.' });
        break;
      
      case 'DELETE':
        const { id } = req.body;
        if (!id) {
          return res.status(400).json({ error: 'ID de la solicitud es requerido.' });
        }

        const [deleteResult] = await conn.query(
            'DELETE FROM solicitudes_permiso WHERE id = ?',
            [id]
        );

        if ((deleteResult as any).affectedRows === 0) {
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

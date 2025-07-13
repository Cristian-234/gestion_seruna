
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET':
        noStore();
        const { studentId } = req.query;

        if (!studentId || typeof studentId !== 'string') {
          return res.status(400).json({ error: 'ID de estudiante es requerido.' });
        }

        const [rows] = await conn.query(
          'SELECT * FROM solicitudes_permiso WHERE id_usuario = ? ORDER BY fecha_solicitud DESC',
          [studentId]
        );

        res.status(200).json(rows);
        break;

      case 'POST':
        const {
          studentId: postStudentId,
          type,
          description,
          startDate,
          endDate,
        } = req.body;

        if (!postStudentId || !type || !description || !startDate || !endDate) {
          return res.status(400).json({ error: 'Faltan campos obligatorios.' });
        }
        
        // El studentId que llega es el 'identificador' de la tabla de usuarios
        const [userResult]: any = await conn.query('SELECT id FROM usuarios WHERE identificador = ?', [postStudentId]);
        
        if (userResult.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado.' });
        }
        const userId = userResult[0].id;

        await conn.query(
          `INSERT INTO solicitudes_permiso (id_usuario, tipo, descripcion, fecha_inicio, fecha_fin, fecha_solicitud, estado)
           VALUES (?, ?, ?, ?, ?, NOW(), 'Pendiente')`,
          [userId, type, description, startDate, endDate]
        );

        res.status(201).json({ mensaje: 'Solicitud de permiso enviada exitosamente.' });
        break;

      default:
        res.setHeader('Allow', ['GET', 'POST']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en API de permisos:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}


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
        
        // Directamente usamos el identificador del estudiante (ej: S123456) como id_usuario en la tabla de permisos
        await conn.query(
          `INSERT INTO solicitudes_permiso (id_usuario, tipo, descripcion, fecha_inicio, fecha_fin, fecha_solicitud, estado)
           VALUES (?, ?, ?, ?, ?, NOW(), 'Pendiente')`,
          [postStudentId, type, description, startDate, endDate]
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

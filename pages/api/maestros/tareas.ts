import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';
import { ResultSetHeader, RowDataPacket } from 'mysql2';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET':
        const { claseId, examenId } = req.query;

        if (examenId) {
            const [examen] = await conn.query<RowDataPacket[]>('SELECT * FROM examenes WHERE id = ?', [examenId]);
            if (examen.length === 0) {
                return res.status(404).json({ error: 'Examen no encontrado.' });
            }
            res.status(200).json(examen[0]);
        } else if (claseId) {
            const [examenes] = await conn.query('SELECT * FROM examenes WHERE clase_id = ? ORDER BY fecha DESC', [claseId]);
            res.status(200).json(examenes);
        } else {
            return res.status(400).json({ error: 'Se requiere ID de la clase o del examen.' });
        }
        break;

      case 'POST':
        const { titulo, asignatura_id, clase_id, puntaje_total, puntaje_aprobacion } = req.body;
        if (!titulo || !asignatura_id || !clase_id || !puntaje_total || !puntaje_aprobacion) {
          return res.status(400).json({ error: 'Faltan campos obligatorios.' });
        }
        const newExamenId = `E${Date.now()}`;
        await conn.query(
          `INSERT INTO examenes (identificador, titulo, asignatura_id, clase_id, puntaje_total, puntaje_aprobacion)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [newExamenId, titulo, asignatura_id, clase_id, puntaje_total, puntaje_aprobacion]
        );
        res.status(201).json({ mensaje: 'Examen/Tarea creado exitosamente', identificador: newExamenId });
        break;

      case 'PUT':
        const { id: updateId, titulo: updateTitulo, puntaje_total: updatePuntajeTotal, puntaje_aprobacion: updatePuntajeAprobacion } = req.body;
        if (!updateId || !updateTitulo || !updatePuntajeTotal || !updatePuntajeAprobacion) {
          return res.status(400).json({ error: 'Faltan campos obligatorios para actualizar.' });
        }
        await conn.query(
          'UPDATE examenes SET titulo = ?, puntaje_total = ?, puntaje_aprobacion = ? WHERE id = ?',
          [updateTitulo, updatePuntajeTotal, updatePuntajeAprobacion, updateId]
        );
        res.status(200).json({ mensaje: 'Examen/Tarea actualizado exitosamente' });
        break;

      case 'DELETE':
        const { id: deleteId } = req.body;
        if (!deleteId) {
          return res.status(400).json({ error: 'ID del examen/tarea es requerido.' });
        }
        // Associated 'notas' will be deleted by cascade
        const [deleteResult] = await conn.query('DELETE FROM examenes WHERE id = ?', [deleteId]) as [ResultSetHeader, any];
        if (deleteResult.affectedRows === 0) {
            return res.status(404).json({ error: 'Examen no encontrado o ya eliminado.' });
        }
        res.status(200).json({ mensaje: 'Examen/Tarea eliminado exitosamente' });
        break;

      default:
        res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en API de examenes/tareas de maestro:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

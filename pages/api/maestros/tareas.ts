import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';
import { ResultSetHeader } from 'mysql2';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET':
        const { courseId } = req.query;
        if (!courseId || typeof courseId !== 'string') {
          return res.status(400).json({ error: 'ID del curso es requerido.' });
        }
        const [tasks] = await conn.query('SELECT * FROM tareas WHERE id_curso = ? ORDER BY fecha_entrega DESC', [courseId]);
        res.status(200).json(tasks);
        break;

      case 'POST':
        const { id_curso, titulo, descripcion, fecha_entrega } = req.body;
        if (!id_curso || !titulo || !descripcion || !fecha_entrega) {
          return res.status(400).json({ error: 'Faltan campos obligatorios.' });
        }
        const newTaskId = `TASK-${Date.now()}`;
        await conn.query(
          `INSERT INTO tareas (id, id_curso, titulo, descripcion, fecha_entrega, estado, fecha_publicacion)
           VALUES (?, ?, ?, ?, ?, 'Pendiente', NOW())`,
          [newTaskId, id_curso, titulo, descripcion, fecha_entrega]
        );
        res.status(201).json({ mensaje: 'Tarea creada exitosamente', id: newTaskId });
        break;

      case 'PUT':
        const { id: updateId, titulo: updateTitulo, descripcion: updateDesc, fecha_entrega: updateFecha } = req.body;
        if (!updateId || !updateTitulo || !updateDesc || !updateFecha) {
          return res.status(400).json({ error: 'Faltan campos obligatorios para actualizar.' });
        }
        await conn.query(
          'UPDATE tareas SET titulo = ?, descripcion = ?, fecha_entrega = ? WHERE id = ?',
          [updateTitulo, updateDesc, updateFecha, updateId]
        );
        res.status(200).json({ mensaje: 'Tarea actualizada exitosamente' });
        break;

      case 'DELETE':
        // Se espera que el ID venga en el body
        const { id: deleteId } = req.body;
        if (!deleteId) {
          return res.status(400).json({ error: 'ID de la tarea es requerido.' });
        }
        const [deleteResult] = await conn.query('DELETE FROM tareas WHERE id = ?', [deleteId]) as [ResultSetHeader, any];
        if (deleteResult.affectedRows === 0) {
            return res.status(404).json({ error: 'Tarea no encontrada o ya eliminada.' });
        }
        res.status(200).json({ mensaje: 'Tarea eliminada exitosamente' });
        break;

      default:
        res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en API de tareas de maestro:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

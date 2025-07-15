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
        const { courseId, taskId } = req.query;

        if (taskId) {
            // Fetch a single task by its ID
            const [task] = await conn.query<RowDataPacket[]>('SELECT * FROM tareas WHERE id = ?', [taskId]);
            if (task.length === 0) {
                return res.status(404).json({ error: 'Tarea no encontrada.' });
            }
            res.status(200).json(task[0]);
        } else if (courseId) {
            // Fetch all tasks for a specific course
            const [tasks] = await conn.query<RowDataPacket[]>('SELECT * FROM tareas WHERE id_curso = ? ORDER BY fecha_entrega DESC', [courseId]);
            
            // For each task, check if all students have been graded to update status
            for (const task of tasks) {
                const [studentsCountResult] = await conn.query<RowDataPacket[]>(
                    'SELECT COUNT(*) as total FROM estudiantes_cursos WHERE id_curso = ?',
                    [task.id_curso]
                );
                const totalStudents = studentsCountResult[0].total;

                if (totalStudents > 0) {
                    const [gradedCountResult] = await conn.query<RowDataPacket[]>(
                        `SELECT COUNT(*) as graded FROM entregas WHERE id_tarea = ? AND estado = 'Calificado'`,
                        [task.id]
                    );
                    const gradedCount = gradedCountResult[0].graded;
                    
                    if (gradedCount >= totalStudents) {
                        task.estado = 'Calificado';
                    }
                }
            }
            
            res.status(200).json(tasks);
        } else {
            return res.status(400).json({ error: 'Se requiere ID del curso o de la tarea.' });
        }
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
        
        // Also delete related submissions
        await conn.query('DELETE FROM entregas WHERE id_tarea = ?', [deleteId]);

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

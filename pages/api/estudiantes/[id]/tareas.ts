import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;

  if (req.method !== 'GET') return res.status(405).end('Método no permitido');
  
  if (!id) {
    return res.status(400).json({ error: 'ID de estudiante es requerido' });
  }

  const conn = await getConnection();

  try {
    const [rows] = await conn.query(
      `
      SELECT 
        t.id AS id_tarea,
        t.titulo,
        t.descripcion,
        t.fecha_entrega,
        t.estado AS estado_tarea,
        c.nombre AS curso,
        e.estado AS estado_entrega,
        e.fecha_entrega AS fecha_entregada,
        e.calificacion,
        e.comentario_docente
      FROM estudiantes_cursos ec
      JOIN tareas t ON t.id_curso = ec.id_curso
      JOIN cursos c ON c.id = t.id_curso
      LEFT JOIN entregas e ON e.id_tarea = t.id AND e.id_estudiante = ec.id_estudiante
      WHERE ec.id_estudiante = ?
      ORDER BY t.fecha_entrega ASC
      `,
      [id]
    );

    res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener tareas del estudiante:', error);
    res.status(500).json({ error: 'Error al obtener tareas', detalle: (error as Error).message });
  } finally {
    if (conn) {
      conn.release();
    }
  }
}

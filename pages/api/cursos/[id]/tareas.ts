
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query; // Este es el id del curso

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  if (!id) {
    return res.status(400).json({ error: 'ID del curso es requerido' });
  }
  
  // Asumimos un ID de estudiante fijo por ahora. En una app real, vendría de la sesión.
  const studentId = 'S001'; 
  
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
      FROM tareas t
      JOIN cursos c ON c.id = t.id_curso
      LEFT JOIN entregas e ON e.id_tarea = t.id AND e.id_estudiante = ?
      WHERE t.id_curso = ?
      ORDER BY t.fecha_entrega ASC
      `,
      [studentId, id]
    );

    res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener tareas del curso:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

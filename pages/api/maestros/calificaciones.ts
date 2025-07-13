import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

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
        
        // This query gets all students enrolled in a course.
        // It's a starting point for the grading UI.
        const [students] = await conn.query(
          `SELECT e.id, e.nombre, e.url_avatar 
           FROM estudiantes_cursos ec
           JOIN estudiantes e ON ec.id_estudiante = e.id
           WHERE ec.id_curso = ?
           ORDER BY e.apellido, e.primer_nombre`,
          [courseId]
        );
        
        res.status(200).json(students);
        break;

      case 'POST':
        const gradesData = req.body;
        if (!Array.isArray(gradesData) || gradesData.length === 0) {
            return res.status(400).json({ error: "Se requiere un array de calificaciones." });
        }

        await conn.beginTransaction();
        
        for (const grade of gradesData) {
            const { studentId, taskId, grade: studentGrade, feedback } = grade;
            
            if (!studentId || !taskId || studentGrade === undefined) {
                console.warn('Registro de calificación incompleto, omitiendo:', grade);
                continue; // Skip incomplete records
            }

            // Check if an 'entrega' (submission) record already exists
            const [existing]: any[] = await conn.query(
                `SELECT id FROM entregas WHERE id_tarea = ? AND id_estudiante = ?`,
                [taskId, studentId]
            );

            if (existing.length > 0) {
                // Update existing submission with the grade and feedback
                await conn.query(
                    `UPDATE entregas 
                     SET calificacion = ?, comentario_docente = ?, estado = 'Calificado', fecha_entrega = NOW()
                     WHERE id = ?`,
                    [studentGrade || null, feedback || null, existing[0].id]
                );
            } else {
                // Insert a new submission record since one doesn't exist
                // This is for cases where the teacher grades without a student submission
                await conn.query(
                    `INSERT INTO entregas (id_tarea, id_estudiante, fecha_entrega, estado, calificacion, comentario_docente)
                     VALUES (?, ?, NOW(), 'Calificado', ?, ?)`,
                    [taskId, studentId, studentGrade || null, feedback || null]
                );
            }
        }
        
        await conn.commit();
        res.status(200).json({ mensaje: 'Calificaciones guardadas exitosamente.' });
        break;

      default:
        res.setHeader('Allow', ['GET', 'POST']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    await conn.rollback();
    console.error('Error en API de calificaciones de maestro:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

import type { RowDataPacket } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET':
        const { examenId } = req.query;
        if (!examenId || typeof examenId !== 'string') {
          return res.status(400).json({ error: 'ID del examen es requerido.' });
        }
        
        // This query gets all students enrolled in a class related to the exam.
        const [students] = await conn.query(
          `SELECT e.id, e.nombre, e.imagen as url_avatar 
           FROM estudiantes e
           JOIN examenes ex ON e.clase_id = ex.clase_id
           WHERE ex.id = ?
           ORDER BY e.apellido, e.nombre`,
          [examenId]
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
            const { studentId, examenId: currentExamenId, grade: studentGrade } = grade;
            
            if (studentId === undefined || currentExamenId === undefined || studentGrade === undefined) {
                console.warn('Registro de calificación incompleto, omitiendo:', grade);
                continue;
            }

            // Check if a 'nota' (grade) record already exists
            const [existing] = await conn.query<RowDataPacket[]>(
                `SELECT id FROM notas WHERE examen_id = ? AND estudiante_id = ?`,
                [currentExamenId, studentId]
            );

            if (existing.length > 0) {
                // Update existing submission with the grade
                await conn.query(
                    `UPDATE notas SET puntaje = ? WHERE id = ?`,
                    [studentGrade, existing[0].id]
                );
            } else {
                // Insert a new submission record
                await conn.query(
                    `INSERT INTO notas (examen_id, estudiante_id, puntaje) VALUES (?, ?, ?)`,
                    [currentExamenId, studentId, studentGrade]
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


import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';

interface CourseSyllabus extends RowDataPacket {
  id: string;
  nombre: string;
  url_plan_estudios: string | null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET':
        const { teacherId, level, grade } = req.query;

        if (!teacherId || typeof teacherId !== 'string') {
          return res.status(400).json({ error: 'ID del docente es requerido.' });
        }
        if (!level || typeof level !== 'string' || !grade || typeof grade !== 'string') {
          return res.status(400).json({ error: 'Nivel y grado son requeridos.' });
        }
        
        const [rows] = await conn.query<CourseSyllabus[]>(
          `SELECT id, nombre, url_plan_estudios
           FROM cursos 
           WHERE id_instructor = ? AND nivel = ? AND grado = ?
           ORDER BY nombre`,
          [teacherId, level, grade]
        );
        
        res.status(200).json(rows);
        break;

      case 'POST':
        const { courseId, syllabusUrl } = req.body;

        if (!courseId || typeof courseId !== 'string' || !syllabusUrl || typeof syllabusUrl !== 'string') {
          return res.status(400).json({ error: 'ID del curso y URL del sílabo son requeridos.' });
        }

        const [updateResult] = await conn.query<ResultSetHeader>(
          'UPDATE cursos SET url_plan_estudios = ? WHERE id = ?',
          [syllabusUrl, courseId]
        );

        if (updateResult.affectedRows === 0) {
          return res.status(404).json({ error: 'Curso no encontrado.' });
        }

        res.status(200).json({ mensaje: 'Sílabo actualizado exitosamente.' });
        break;

      default:
        res.setHeader('Allow', ['GET', 'POST']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en API de sílabos:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

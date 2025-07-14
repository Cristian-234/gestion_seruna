
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  
  try {
    if (req.method === 'GET') {
      const { nivel, grado, seccion, fecha } = req.query;

      if (!nivel || !grado || !seccion) {
        return res.status(400).json({ error: 'Nivel, grado y sección son requeridos.' });
      }

      const fechaFiltro = fecha || new Date().toISOString().split('T')[0];

      // Primero, encontrar un curso que coincida con los filtros para obtener el id_curso
      const [cursos]: any[] = await conn.query(
        `SELECT id FROM cursos WHERE nivel = ? AND grado = ? AND seccion = ? LIMIT 1`,
        [nivel, grado, seccion]
      );

      if (cursos.length === 0) {
        // No hay cursos para esta combinación, por lo tanto no hay estudiantes
        return res.status(200).json([]);
      }
      const courseId = cursos[0].id;
      
      // Ahora obtener los estudiantes inscritos en ESE curso
      const query = `
        SELECT 
          e.id,
          e.primer_nombre,
          e.apellido,
          e.nombre,
          e.url_avatar,
          ec.id_curso
        FROM estudiantes e
        INNER JOIN estudiantes_cursos ec ON e.id = ec.id_estudiante
        WHERE ec.id_curso = ?
        ORDER BY e.apellido, e.primer_nombre
      `;
      
      const [rows] = await conn.query(query, [courseId]);
      return res.status(200).json(rows);
    }
    
    res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    console.error('Error al obtener estudiantes para asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

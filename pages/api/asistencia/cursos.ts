import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  
  try {
    if (req.method === 'GET') {
      const { instructor, nivel, grado, seccion } = req.query;
      
      let query = `
        SELECT DISTINCT
          c.id,
          c.codigo,
          c.nombre,
          c.descripcion,
          c.horario,
          c.instructor,
          c.id_instructor,
          c.avatar_instructor,
          c.cantidad_estudiantes_matriculados,
          c.capacidad,
          c.departamento,
          c.url_plan_estudios,
          c.nivel,
          c.grado,
          c.seccion,
          p.primer_nombre as nombre_instructor,
          p.apellido as apellido_instructor,
          COUNT(ec.id_estudiante) as estudiantes_matriculados,
          CONCAT(p.primer_nombre, ' ', p.apellido) as nombre_completo_instructor
        FROM cursos c
        LEFT JOIN profesores p ON c.id_instructor = p.id
        LEFT JOIN estudiantes_cursos ec ON c.id = ec.id_curso
        WHERE 1=1
      `;
      const params: any[] = [];
      
      if (instructor) {
        query += ' AND c.id_instructor = ?';
        params.push(instructor);
      }
      
      if (nivel) {
        query += ' AND c.nivel = ?';
        params.push(nivel);
      }
      
      if (grado) {
        query += ' AND c.grado = ?';
        params.push(grado);
      }
      
      if (seccion) {
        query += ' AND c.seccion = ?';
        params.push(seccion);
      }
      
      query += ' GROUP BY c.id ORDER BY c.nombre';
      
      const [rows] = await conn.query(query, params);
      return res.status(200).json(rows);
    }
    
    res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    console.error('Error al obtener cursos para asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
} 
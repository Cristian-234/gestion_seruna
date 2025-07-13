import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  
  try {
    if (req.method === 'GET') {
      const { curso, nivel, grado, seccion, fecha } = req.query;
      
      let query = `
        SELECT 
          e.id,
          e.primer_nombre,
          e.apellido,
          e.nombre,
          e.url_avatar,
          e.correo,
          e.seccion,
          e.nivel,
          e.grado,
          e.departamento,
          e.ciudad,
          c.id as id_curso,
          c.nombre as nombre_curso,
          c.codigo as codigo_curso,
          c.horario as horario_curso,
          c.instructor as instructor_curso,
          COALESCE(ra.estado, 'Pendiente') as estado_asistencia,
          ra.id as id_registro_asistencia
        FROM estudiantes e
        INNER JOIN estudiantes_cursos ec ON e.id = ec.id_estudiante
        INNER JOIN cursos c ON ec.id_curso = c.id
        LEFT JOIN (
          SELECT MIN(id) as id, id_estudiante, id_curso, fecha, estado
          FROM registros_asistencia
          WHERE fecha = ?
          GROUP BY id_estudiante, id_curso, fecha
        ) ra ON e.id = ra.id_estudiante AND c.id = ra.id_curso AND ra.fecha = ?
        WHERE 1=1
      `;
      const fechaFiltro = fecha || new Date().toISOString().split('T')[0];
      const params: any[] = [fechaFiltro, fechaFiltro];
      
      if (curso) {
        query += ' AND c.id = ?';
        params.push(curso);
      }
      
      if (nivel) {
        query += ' AND e.nivel = ?';
        params.push(nivel);
      }
      
      if (grado) {
        query += ' AND e.grado = ?';
        params.push(grado);
      }
      
      if (seccion) {
        query += ' AND e.seccion = ?';
        params.push(seccion);
      }
      
      query += ' GROUP BY e.id, c.id ORDER BY e.apellido, e.primer_nombre';
      
      const [rows] = await conn.query(query, params);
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
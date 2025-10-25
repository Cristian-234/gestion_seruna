import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import type { RowDataPacket } from 'mysql2';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      let { clase_id, sesion, id_estudiante } = req.query;
      if (!clase_id || !sesion) {
        return res.status(400).json({ error: 'Faltan filtros requeridos: clase_id y sesión' });
      }
      if (Array.isArray(clase_id)) clase_id = clase_id[0];
      if (Array.isArray(sesion)) sesion = sesion[0];
      if (Array.isArray(id_estudiante)) id_estudiante = id_estudiante[0];
      
      const [claseRows] = await conn.query('SELECT nombre, seccion FROM clases WHERE id = ?', [clase_id]) as RowDataPacket[][];
      if (claseRows.length === 0) {
        return res.status(404).json({ error: 'Clase no encontrada' });
      }
      const nombre_clase = `${claseRows[0].nombre} - ${claseRows[0].seccion}`;

      const [materiasRows] = await conn.query(
        'SELECT nombre FROM asignaturas WHERE clase_id = ? ORDER BY id',
        [clase_id]
      ) as RowDataPacket[][];
      const materias = (materiasRows as RowDataPacket[]).map((row: any) => row.nombre);
      
      let puntuacionesQuery = `
        SELECT 
          n.estudiante_id,
          CONCAT(e.nombre, ' ', e.apellido) as nombre_estudiante,
          ex.asignatura_id,
          a.nombre as materia,
          n.puntaje
        FROM notas n
        JOIN estudiantes e ON n.estudiante_id = e.id
        JOIN examenes ex ON n.examen_id = ex.id
        JOIN asignaturas a ON ex.asignatura_id = a.id
        WHERE ex.clase_id = ?
      `;
      const queryParams: (string|number)[] = [clase_id];

      if (id_estudiante) {
        puntuacionesQuery += ` AND n.estudiante_id = ?`;
        queryParams.push(id_estudiante);
      }
      puntuacionesQuery += ` ORDER BY nombre_estudiante, ex.asignatura_id`;

      const [puntuaciones] = await conn.query(puntuacionesQuery, queryParams) as RowDataPacket[][];

      const estudiantesMap: Record<string, { nombre: string, calificaciones: Record<string, number|null> }> = {};
      for (const row of puntuaciones as RowDataPacket[]) {
        if (!estudiantesMap[row.estudiante_id]) {
          estudiantesMap[row.estudiante_id] = {
            nombre: row.nombre_estudiante,
            calificaciones: {}
          };
        }
        estudiantesMap[row.estudiante_id].calificaciones[row.materia] = row.puntaje;
      }
      
      const estudiantes = Object.entries(estudiantesMap).map(([id, data]) => ({
        id_estudiante: id,
        nombre: data.nombre,
        calificaciones: materias.map((m: string) => data.calificaciones[m] ?? null)
      }));

      res.status(200).json({
        clase: nombre_clase,
        materias,
        estudiantes
      });
    } else {
      res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    console.error('Error en reporte de calificaciones:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

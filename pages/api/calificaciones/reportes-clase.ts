import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import type { RowDataPacket } from 'mysql2';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      let { nivel, grado, seccion, sesion, id_estudiante } = req.query;
      if (!nivel || !grado || !seccion || !sesion) {
        return res.status(400).json({ error: 'Faltan filtros requeridos: nivel, grado, sección y sesión' });
      }
      if (Array.isArray(nivel)) nivel = nivel[0];
      if (Array.isArray(grado)) grado = grado[0];
      if (Array.isArray(seccion)) seccion = seccion[0];
      if (Array.isArray(sesion)) sesion = sesion[0];
      if (Array.isArray(id_estudiante)) id_estudiante = id_estudiante[0];
      
      const nombre_clase = `${grado}º de ${nivel.charAt(0).toUpperCase() + nivel.slice(1)}`;
      
      const [reporteRows] = await conn.query(
        'SELECT id FROM reportes_notas WHERE nombre_clase = ?',
        [nombre_clase]
      ) as RowDataPacket[][];

      if (!Array.isArray(reporteRows) || reporteRows.length === 0) {
        return res.status(404).json({ error: 'No existe reporte para la clase seleccionada' });
      }
      
      const id_reporte = reporteRows[0].id;
      
      const [materiasRows] = await conn.query(
        'SELECT materia FROM materias_reportes_notas WHERE id_reporte_notas = ? ORDER BY id',
        [id_reporte]
      ) as RowDataPacket[][];
      const materias = (materiasRows as RowDataPacket[]).map((row: any) => row.materia);
      
      let puntuacionesQuery = `
        SELECT 
          pn.id_estudiante,
          pn.nombre_estudiante,
          vn.id_materia,
          mrn.materia,
          vn.puntuacion
        FROM puntuaciones_notas pn
        JOIN valores_puntuaciones_notas vn ON pn.id = vn.id_puntuacion_nota
        JOIN materias_reportes_notas mrn ON vn.id_materia = mrn.id
        WHERE pn.id_reporte_notas = ?
      `;
      const queryParams = [id_reporte];

      if (id_estudiante) {
        puntuacionesQuery += ` AND pn.id_estudiante = ?`;
        queryParams.push(id_estudiante);
      }
      puntuacionesQuery += ` ORDER BY pn.nombre_estudiante, mrn.id`;

      const [puntuaciones] = await conn.query(puntuacionesQuery, queryParams) as RowDataPacket[][];

      const estudiantesMap: Record<string, { nombre: string, calificaciones: Record<string, number|null> }> = {};
      for (const row of puntuaciones as RowDataPacket[]) {
        if (!estudiantesMap[row.id_estudiante]) {
          estudiantesMap[row.id_estudiante] = {
            nombre: row.nombre_estudiante,
            calificaciones: {}
          };
        }
        estudiantesMap[row.id_estudiante].calificaciones[row.materia] = row.puntuacion;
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
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
}

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      const [teacherRequests] = await conn.query(`
        SELECT
          pe.id,
          pe.tipo_permiso AS tipo,
          pe.fecha_envio AS fecha_solicitud,
          pe.fecha_inicio,
          pe.fecha_fin,
          CASE
            WHEN LOWER(pe.estado) = 'aprobado' THEN 'Aprobado'
            WHEN LOWER(pe.estado) = 'rechazado' THEN 'Rechazado'
            ELSE 'Pendiente'
          END AS estado,
          pe.descripcion,
          'profesor' AS rol,
          CONCAT(p.primer_nombre, ' ', p.apellido) AS nombre_personal
        FROM permisos pe
        LEFT JOIN profesores p ON pe.identificador_emisor = p.id
      `);

      const [studentRequests] = await conn.query(`
        SELECT
          sle.id,
          sle.tipo,
          sle.fecha_solicitud,
          NULL AS fecha_inicio,
          NULL AS fecha_fin,
          CASE
            WHEN sle.estado = 'aprobado' THEN 'Aprobado'
            WHEN sle.estado = 'rechazado' THEN 'Rechazado'
            ELSE 'Pendiente'
          END AS estado,
          sle.descripcion,
          sle.rango_fechas,
          'estudiante' AS rol,
          'Estudiante' AS nombre_personal
        FROM solicitudes_licencia_estudiantes sle
      `);

      const rows = [...(teacherRequests as RowDataPacket[]), ...(studentRequests as RowDataPacket[])]
        .sort((a, b) => String(b.fecha_solicitud || '').localeCompare(String(a.fecha_solicitud || '')));

      return res.status(200).json(rows);
    }

    if (req.method === 'PUT') {
      const { id, estado, rol } = req.body;
      if (!id || !estado || !['Aprobado', 'Rechazado'].includes(estado)) {
        return res.status(400).json({ error: 'ID y estado son requeridos.' });
      }

      if (rol === 'estudiante') {
        const estadoEstudiante = estado === 'Aprobado' ? 'aprobado' : 'rechazado';
        const [result] = await conn.query(
          'UPDATE solicitudes_licencia_estudiantes SET estado = ? WHERE id = ?',
          [estadoEstudiante, id]
        );
        if ((result as ResultSetHeader).affectedRows === 0) {
          return res.status(404).json({ error: 'Solicitud no encontrada.' });
        }
      } else {
        const [result] = await conn.query(
          'UPDATE permisos SET estado = ? WHERE id = ?',
          [estado, id]
        );
        if ((result as ResultSetHeader).affectedRows === 0) {
          return res.status(404).json({ error: 'Solicitud no encontrada.' });
        }
      }

      return res.status(200).json({ mensaje: 'Estado de la solicitud actualizado correctamente.' });
    }

    res.status(405).json({ error: 'Metodo no permitido' });
  } catch (error) {
    console.error('Error en la API de solicitudes de permiso:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

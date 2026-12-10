import type { ResultSetHeader } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      // NOTE: This query joins on `usuarios` to get the role, and then LEFT JOINs
      // on `estudiantes` and `profesores` to get the name, regardless of the role.
      // COALESCE is used to pick the first non-null name.
      const [rows] = await conn.query(`
        SELECT 
            p.id, 
            p.tipo_permiso as tipo, 
            p.fecha_envio as fecha_solicitud, 
            p.fecha_inicio, 
            p.fecha_fin, 
            p.estado, 
            p.descripcion, 
            u.rol,
            COALESCE(e.nombre, pr.nombre) AS nombre_personal
        FROM 
            permisos p
        JOIN 
            usuarios u ON p.identificador_emisor = u.identificador
        LEFT JOIN 
            estudiantes e ON u.identificador = e.identificador AND u.rol = 'estudiante'
        LEFT JOIN 
            profesores pr ON u.identificador = pr.identificador AND u.rol = 'profesor'
        ORDER BY 
            p.fecha_envio DESC;
      `);
      return res.status(200).json(rows);
    }

    if (req.method === 'PUT') {
      const { id, estado } = req.body;
      if (!id || !estado || !['Aprobado', 'Rechazado'].includes(estado)) {
        return res.status(400).json({ error: 'ID y estado son requeridos.' });
      }

      const [result] = await conn.query(
        'UPDATE permisos SET estado = ? WHERE id = ?',
        [estado, id]
      );

      if ((result as ResultSetHeader).affectedRows === 0) {
        return res.status(404).json({ error: 'Solicitud no encontrada.' });
      }

      return res.status(200).json({ mensaje: 'Estado de la solicitud actualizado correctamente.' });
    }

    res.setHeader('Allow', ['GET', 'PUT']);
    res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    console.error('Error en la API de solicitudes de permiso:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

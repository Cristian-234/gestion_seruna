
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      const [rows] = await conn.query(`
        SELECT 
            sp.id, 
            sp.tipo, 
            sp.fecha_solicitud, 
            sp.fecha_inicio, 
            sp.fecha_fin, 
            sp.estado, 
            sp.descripcion, 
            u.rol,
            COALESCE(s.nombre, CONCAT(p.nombre, ' ', p.apellido)) AS nombre_personal
        FROM 
            solicitudes_permiso sp
        JOIN 
            usuarios u ON sp.id_usuario = u.id
        LEFT JOIN 
            estudiantes s ON u.identificador = s.identificador AND u.rol = 'estudiante'
        LEFT JOIN 
            profesores p ON u.identificador = p.identificador AND u.rol = 'profesor'
        ORDER BY 
            sp.fecha_solicitud DESC;
      `);
      return res.status(200).json(rows);
    }

    if (req.method === 'PUT') {
      const { id, estado } = req.body;
      if (!id || !estado || !['Aprobado', 'Rechazado'].includes(estado)) {
        return res.status(400).json({ error: 'ID y estado son requeridos.' });
      }

      const [result] = await conn.query(
        'UPDATE solicitudes_permiso SET estado = ? WHERE id = ?',
        [estado, id]
      );

      if ((result as any).affectedRows === 0) {
        return res.status(404).json({ error: 'Solicitud no encontrada.' });
      }

      return res.status(200).json({ mensaje: 'Estado de la solicitud actualizado correctamente.' });
    }

    res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    console.error('Error en la API de solicitudes de permiso:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

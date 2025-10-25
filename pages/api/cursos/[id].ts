import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query; // This is the numeric ID of the 'clases' table
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID de clase requerido' });
  }

  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET': {
        const [clases] = await conn.query('SELECT * FROM clases WHERE id = ?', [id]);
        if (!Array.isArray(clases) || clases.length === 0) {
          return res.status(404).json({ error: 'Clase no encontrada' });
        }
        res.status(200).json(clases[0]);
        break;
      }
      case 'PUT': {
        const { nombre, seccion, cuota } = req.body;
        const [existing] = await conn.query('SELECT id FROM clases WHERE id = ?', [id]);
        if (!Array.isArray(existing) || existing.length === 0) {
          return res.status(404).json({ error: 'Clase no encontrada' });
        }

        const updateData = { nombre, seccion, cuota };
        const updateFields = Object.keys(updateData)
          .map(key => `${key} = ?`);
        
        const updateValues = Object.values(updateData);

        if (updateFields.length === 0) {
          return res.status(400).json({ error: 'No hay campos para actualizar' });
        }

        const query = `UPDATE clases SET ${updateFields.join(', ')} WHERE id = ?`;
        updateValues.push(id);

        await conn.query(query, updateValues);

        res.status(200).json({ mensaje: 'Clase actualizada exitosamente' });
        break;
      }
      case 'DELETE': {
        const [existing] = await conn.query('SELECT id FROM clases WHERE id = ?', [id]);
        if (!Array.isArray(existing) || existing.length === 0) {
          return res.status(404).json({ error: 'Clase no encontrada' });
        }
        // Deleting a class will cascade to 'asignaturas', 'asistencia', etc. based on schema.
        await conn.query('DELETE FROM clases WHERE id = ?', [id]);
        res.status(200).json({ mensaje: 'Clase eliminada exitosamente' });
        break;
      }
      default:
        res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
        res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    console.error('Error en API de clase:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

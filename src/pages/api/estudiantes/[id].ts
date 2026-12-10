
import type { ResultSetHeader } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID del estudiante es requerido' });
  }

  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET':
        const [estudiantes] = await conn.query(`
          SELECT 
            e.*,
            CONCAT(c.nombre, ' - ', c.seccion) as clase_display
          FROM estudiantes e
          LEFT JOIN clases c ON e.clase_id = c.id
          WHERE e.identificador = ?
        `, [id]);

        if (!Array.isArray(estudiantes) || estudiantes.length === 0) {
          return res.status(404).json({ error: 'Estudiante no encontrado.' });
        }

        res.status(200).json(estudiantes[0]);
        break;

      case 'PUT':
        const updateData = req.body;
        
        const [existingStudent] = await conn.query(
          'SELECT id FROM estudiantes WHERE identificador = ?',
          [id]
        );

        if (!Array.isArray(existingStudent) || existingStudent.length === 0) {
          return res.status(404).json({ error: 'Estudiante no encontrado' });
        }

        // Clean up data before update to prevent errors
        Object.keys(updateData).forEach(key => {
            if (updateData[key] === '' || updateData[key] === undefined) {
                updateData[key] = null;
            }
        });
        
        // This is a special case that shouldn't be in the DB
        if ('clase_display' in updateData) {
          delete updateData.clase_display;
        }

        const fieldsToUpdate = Object.keys(updateData);

        if (fieldsToUpdate.length === 0) {
            return res.status(400).json({ error: 'No hay campos para actualizar' });
        }

        const setClause = fieldsToUpdate.map(key => `${key} = ?`).join(', ');
        const values = fieldsToUpdate.map(key => updateData[key]);
        values.push(id);
        
        const query = `UPDATE estudiantes SET ${setClause} WHERE identificador = ?`;

        await conn.query(query, values);

        res.status(200).json({ mensaje: 'Estudiante actualizado exitosamente' });
        break;

      case 'DELETE':
        // Soft delete: Change student status in 'usuarios' table
        const [deleteResult] = await conn.query(
          "UPDATE usuarios SET rol = 'inactivo' WHERE identificador = ?",
          [id]
        );
        
        if ((deleteResult as ResultSetHeader).affectedRows === 0) {
          return res.status(404).json({ error: 'Estudiante no encontrado en usuarios.' });
        }

        // Optionally, update status in 'estudiantes' table too if it exists
        await conn.query(
          "UPDATE estudiantes SET estado = 'Inactivo' WHERE identificador = ?",
          [id]
        );

        res.status(200).json({ mensaje: 'Estudiante desactivado exitosamente.' });
        break;

      default:
        res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
        res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    console.error('Error en API de estudiante:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

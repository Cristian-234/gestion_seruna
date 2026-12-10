import type { ResultSetHeader } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  const { id } = req.query;
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID de curso requerido' });
  }

  const conn = await getConnection();

  try {
    if (!await requireAdmin(conn, req, res)) return;
    switch (req.method) {
      case 'GET': {
        const [cursos] = await conn.query('SELECT * FROM cursos WHERE id = ?', [id]);
        if (!Array.isArray(cursos) || cursos.length === 0) {
          return res.status(404).json({ error: 'Curso no encontrado' });
        }
        res.status(200).json(cursos[0]);
        break;
      }

      case 'PUT': {
        const allowedFields = [
          'codigo',
          'nombre',
          'descripcion',
          'horario',
          'instructor',
          'id_instructor',
          'avatar_instructor',
          'cantidad_estudiantes_matriculados',
          'capacidad',
          'departamento',
          'url_plan_estudios',
          'id_clase',
          'nivel',
          'grado',
          'seccion',
        ];

        const entries = Object.entries(req.body)
          .filter(([key, value]) => allowedFields.includes(key) && value !== undefined);

        if (entries.length === 0) {
          return res.status(400).json({ error: 'No hay campos para actualizar' });
        }

        const updateFields = entries.map(([key]) => `${key} = ?`);
        const updateValues = entries.map(([, value]) => value);
        updateValues.push(id);

        const [result] = await conn.query(
          `UPDATE cursos SET ${updateFields.join(', ')} WHERE id = ?`,
          updateValues
        );

        if ((result as ResultSetHeader).affectedRows === 0) {
          return res.status(404).json({ error: 'Curso no encontrado' });
        }

        res.status(200).json({ mensaje: 'Curso actualizado exitosamente' });
        break;
      }

      case 'DELETE': {
        const [result] = await conn.query('DELETE FROM cursos WHERE id = ?', [id]);
        if ((result as ResultSetHeader).affectedRows === 0) {
          return res.status(404).json({ error: 'Curso no encontrado' });
        }
        res.status(200).json({ mensaje: 'Curso eliminado exitosamente' });
        break;
      }

      default:
        res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
        res.status(405).json({ error: 'Metodo no permitido' });
    }
  } catch (error) {
    console.error('Error en API de curso:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

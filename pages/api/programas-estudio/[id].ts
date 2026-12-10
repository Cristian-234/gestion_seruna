import type { RowDataPacket } from 'mysql2/promise';
import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  const conn = await getConnection();
  
  try {
    switch (req.method) {
      case 'GET': {
        const [programas] = await conn.query<RowDataPacket[]>(`
          SELECT 
            id,
            codigo,
            nombre,
            descripcion,
            departamento,
            nivel,
            grado,
            seccion,
            url_plan_estudios as plan_estudios_url,
            instructor,
            id_instructor
          FROM cursos 
          WHERE id = ? AND url_plan_estudios IS NOT NULL AND url_plan_estudios != ''
        `, [id]);

        if (!programas || programas.length === 0) {
          return res.status(404).json({ error: 'Programa de estudio no encontrado' });
        }

        res.status(200).json(programas[0]);
        break;
      }
      case 'PUT': {
        const { codigo, nombre, descripcion, departamento, nivel, grado, seccion, plan_estudios_url, instructor, id_instructor } = req.body;

        await conn.query(`
          UPDATE cursos 
          SET codigo = ?, nombre = ?, descripcion = ?, departamento = ?, 
              nivel = ?, grado = ?, seccion = ?, url_plan_estudios = ?, 
              instructor = ?, id_instructor = ?
          WHERE id = ?
        `, [codigo, nombre, descripcion, departamento, nivel, grado, seccion, plan_estudios_url, instructor, id_instructor, id]);

        res.status(200).json({ mensaje: 'Programa de estudio actualizado exitosamente' });
        break;
      }
      case 'DELETE': {
        await conn.query('DELETE FROM cursos WHERE id = ?', [id]);
        res.status(200).json({ mensaje: 'Programa de estudio eliminado exitosamente' });
        break;
      }
      default:
        res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en programa de estudio:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
}

import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET': {
        const [cursos] = await conn.query(`
          SELECT * FROM cursos ORDER BY nivel, grado, seccion, nombre
        `);
        res.status(200).json(cursos);
        break;
      }
      case 'POST': {
        await conn.beginTransaction();
        
        const {
          id,
          codigo,
          nombre,
          descripcion,
          horario,
          instructor,
          id_instructor,
          avatar_instructor,
          capacidad,
          departamento,
          url_plan_estudios,
          id_clase,
          nivel,
          grado,
          seccion,
        } = req.body;

        if (!codigo || !nombre || !capacidad) {
          await conn.rollback();
          return res.status(400).json({ error: 'Faltan campos obligatorios: codigo, nombre y capacidad.' });
        }

        const courseId = id || `C${Date.now()}`;

        await conn.query(`
          INSERT INTO cursos (
            id, codigo, nombre, descripcion, horario, instructor, id_instructor,
            avatar_instructor, cantidad_estudiantes_matriculados, capacidad,
            departamento, url_plan_estudios, id_clase, nivel, grado, seccion
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)
        `, [
          courseId,
          codigo,
          nombre,
          descripcion || null,
          horario || null,
          instructor || null,
          id_instructor || null,
          avatar_instructor || 'https://placehold.co/40x40.png',
          capacidad,
          departamento || null,
          url_plan_estudios || null,
          id_clase || (nivel && grado ? `${grado}-${String(nivel).toLowerCase().slice(0, 3)}` : null),
          nivel || null,
          grado || null,
          seccion || null,
        ]);
        
        await conn.commit();
        res.status(201).json({ mensaje: 'Curso creado exitosamente', id: courseId });
        break;
      }
      default:
        res.setHeader('Allow', ['GET', 'POST']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('Error en API de clases:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    if (conn) conn.release();
  }
}

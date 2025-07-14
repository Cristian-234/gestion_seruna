import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      const [programas] = await conn.query(`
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
          instructor
        FROM cursos 
        WHERE url_plan_estudios IS NOT NULL AND url_plan_estudios != ''
        ORDER BY nivel, grado, nombre
      `);

      res.status(200).json(programas);
    } else if (req.method === 'POST') {
      const { codigo, nombre, descripcion, departamento, nivel, grado, seccion, plan_estudios_url, instructor, id_instructor } = req.body;

      const id = `CURSO${Date.now()}${Math.random().toString(36).substr(2, 4)}`;
      
      await conn.query(`
        INSERT INTO cursos (
          id, codigo, nombre, descripcion, departamento, nivel, grado, seccion, 
          url_plan_estudios, instructor, id_instructor, cantidad_estudiantes_matriculados, capacidad
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 30)
      `, [id, codigo, nombre, descripcion, departamento, nivel, grado, seccion, plan_estudios_url, instructor, id_instructor]);

      res.status(201).json({ 
        mensaje: 'Programa de estudio creado exitosamente',
        id: id 
      });
    } else {
      res.setHeader('Allow', ['GET', 'POST']);
      res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en programas de estudio:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
} 
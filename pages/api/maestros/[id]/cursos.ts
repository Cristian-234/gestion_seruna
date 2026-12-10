import type { RowDataPacket } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  const { id } = req.query; // 'id' is the professor's 'identificador'

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID de profesor es requerido' });
  }

  const conn = await getConnection();

  try {
    // Find the professor's numeric ID from 'profesores' table
    const [profesorRows] = await conn.query<RowDataPacket[]>('SELECT id FROM profesores WHERE identificador = ?', [id]);
    if (profesorRows.length === 0) {
      return res.status(404).json({ error: 'Profesor no encontrado' });
    }
    const profesorId = profesorRows[0].id;
    
    // Find courses where this professor is assigned via 'asignatura_id' in 'profesores' table
    const [rows] = await conn.query(`
      SELECT
        c.id,
        c.nombre,
        c.seccion,
        a.nombre as nombre_asignatura
      FROM
        clases c
      JOIN 
        asignaturas a ON c.id = a.clase_id
      JOIN
        profesores p ON a.id = p.asignatura_id
      WHERE
        p.id = ?
      ORDER BY
        c.nombre, c.seccion;
    `, [profesorId]);

    res.status(200).json(rows);

  } catch (error) {
    console.error('Error fetching courses for teacher:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

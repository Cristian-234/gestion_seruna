import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export interface GradeEntry {
  nombre_asignatura: string;
  nombre_examen: string;
  puntaje: number;
  puntaje_total: number;
  puntaje_aprobacion: number;
  fecha: string;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query; // This is the student's numeric ID

  if (req.method !== 'GET') {
    return res.status(405).end('Método no permitido');
  }

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID de estudiante es requerido' });
  }

  const conn = await getConnection();
  try {
    // Calling a stored procedure to get student grades
    const [grades]: any[] = await conn.query(
      'CALL sp_obtener_notas_estudiante(?)',
      [id]
    );
    
    // The stored procedure returns an array of results inside an array.
    const gradesData: GradeEntry[] = (grades[0] as any[]).map((g: any) => ({
        nombre_asignatura: g.asignatura,
        nombre_examen: g.examen,
        puntaje: g.puntaje,
        puntaje_total: g.puntaje_total,
        puntaje_aprobacion: g.puntaje_aprobacion,
        fecha: g.fecha,
    }));
    
    res.status(200).json(gradesData);
  } catch (error) {
    console.error('Error al obtener calificaciones:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

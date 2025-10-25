import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';

interface Syllabus extends RowDataPacket {
  id: number;
  clase_id: number;
  asignatura_id: number;
  archivo: string;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  noStore();
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET':
        const { claseId, asignaturaId } = req.query;

        if (!claseId || typeof claseId !== 'string' || !asignaturaId || typeof asignaturaId !== 'string') {
          return res.status(400).json({ error: 'ID de la clase y de la asignatura son requeridos.' });
        }
        
        const [rows] = await conn.query<Syllabus[]>(
          `SELECT * FROM syllabus WHERE clase_id = ? AND asignatura_id = ?`,
          [claseId, asignaturaId]
        );
        
        res.status(200).json(rows);
        break;

      case 'POST':
        const { clase_id: postClaseId, asignatura_id: postAsignaturaId, archivo } = req.body;

        if (!postClaseId || !postAsignaturaId || !archivo) {
          return res.status(400).json({ error: 'ID de clase, asignatura y URL del archivo son requeridos.' });
        }

        // Upsert logic: Update if exists, otherwise insert
        const [existing] = await conn.query<Syllabus[]>('SELECT id FROM syllabus WHERE clase_id = ? AND asignatura_id = ?', [postClaseId, postAsignaturaId]);

        if (existing.length > 0) {
            await conn.query<ResultSetHeader>(
                'UPDATE syllabus SET archivo = ? WHERE id = ?',
                [archivo, existing[0].id]
            );
        } else {
            await conn.query<ResultSetHeader>(
                'INSERT INTO syllabus (clase_id, asignatura_id, archivo) VALUES (?, ?, ?)',
                [postClaseId, postAsignaturaId, archivo]
            );
        }

        res.status(200).json({ mensaje: 'Sílabo actualizado exitosamente.' });
        break;

      default:
        res.setHeader('Allow', ['GET', 'POST']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en API de sílabos:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

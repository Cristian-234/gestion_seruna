import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      const { clase_id, nivel, grado, seccion } = req.query;

      let query = `
        SELECT
          id,
          codigo,
          nombre,
          horario,
          instructor,
          id_instructor,
          nivel,
          grado,
          seccion
        FROM cursos
        WHERE horario IS NOT NULL AND horario <> ''
      `;
      const params: any[] = [];

      if (clase_id) {
        query += ' AND (id_clase = ? OR id = ?)';
        params.push(clase_id, clase_id);
      }

      if (nivel) {
        query += ' AND nivel = ?';
        params.push(nivel);
      }

      if (grado) {
        query += ' AND grado = ?';
        params.push(grado);
      }

      if (seccion) {
        query += ' AND seccion = ?';
        params.push(seccion);
      }

      query += ' ORDER BY nombre';

      const [horarios] = await conn.query(query, params);
      return res.status(200).json(horarios);
    }

    res.setHeader('Allow', ['GET']);
    res.status(405).json({ error: `Metodo ${req.method} no permitido` });
  } catch (error) {
    console.error('Error en API de horarios:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

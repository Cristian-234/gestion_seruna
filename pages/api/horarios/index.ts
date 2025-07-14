
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    switch (req.method) {
      case 'GET': {
        const { nivel, grado, seccion } = req.query;
        let query = 'SELECT * FROM horarios';
        const params: any[] = [];
        
        if (nivel || grado || seccion) {
            query += ' WHERE 1=1';
            if (nivel && typeof nivel === 'string') {
                query += ' AND nivel = ?';
                params.push(nivel);
            }
            if (grado && typeof grado === 'string') {
                query += ' AND grado = ?';
                params.push(grado);
            }
            if (seccion && typeof seccion === 'string') {
                query += ' AND seccion = ?';
                params.push(seccion);
            }
        }
        
        query += ' ORDER BY dia, hora_inicio';

        const [horarios] = await conn.query(query, params);
        res.status(200).json(horarios);
        break;
      }
      case 'POST': {
        const {
          dia, hora_inicio, hora_fin, materia, id_curso, id_docente, seccion, nivel, grado
        } = req.body;
        if (!dia || !hora_inicio || !hora_fin || !materia || !nivel || grado == null) {
          return res.status(400).json({ error: 'Faltan campos obligatorios' });
        }
        const id = `H${Date.now()}${Math.random().toString(36).substr(2, 5)}`;
        await conn.query(`
          INSERT INTO horarios (id, dia, hora_inicio, hora_fin, materia, id_curso, id_docente, seccion, nivel, grado)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [id, dia, hora_inicio, hora_fin, materia, id_curso, id_docente, seccion, nivel, grado]);
        res.status(201).json({ id, message: 'Horario creado exitosamente' });
        break;
      }
      default:
        res.setHeader('Allow', ['GET', 'POST']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en horarios:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
}

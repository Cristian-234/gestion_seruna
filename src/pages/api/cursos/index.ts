import type { ResultSetHeader } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET': {
        // This endpoint is now fetching from 'clases'
        const [cursos] = await conn.query(`
          SELECT * FROM clases ORDER BY nombre, seccion
        `);
        res.status(200).json(cursos);
        break;
      }
      case 'POST': {
        await conn.beginTransaction();
        
        const {
          nombre, seccion, cuota
        } = req.body;

        if (!nombre || !seccion || cuota == null) {
          await conn.rollback();
          return res.status(400).json({ error: 'Faltan campos obligatorios: nombre, seccion y cuota.' });
        }

        const [result] = await conn.query(`
          INSERT INTO clases (
            nombre, seccion, cuota
          ) VALUES (?, ?, ?)
        `, [
          nombre, seccion, cuota
        ]);

        const newId = (result as ResultSetHeader).insertId;
        
        await conn.commit();
        res.status(201).json({ mensaje: 'Clase creada exitosamente', id: newId });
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

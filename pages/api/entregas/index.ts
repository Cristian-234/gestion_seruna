
import type { ResultSetHeader } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

interface EntregaInput {
  id_tarea: string;
  id_estudiante: string;
  archivo_url: string;
  comentario_estudiante?: string;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const { id_tarea, id_estudiante, archivo_url, comentario_estudiante }: EntregaInput = req.body;

  if (!id_tarea || !id_estudiante || !archivo_url) {
    return res.status(400).json({ error: 'Faltan campos obligatorios.' });
  }

  const conn = await getConnection();
  try {
    // Verificar si ya existe una entrega para esta tarea por este estudiante
    const [existing] = await conn.query(
      'SELECT id FROM entregas WHERE id_tarea = ? AND id_estudiante = ?',
      [id_tarea, id_estudiante]
    );

    if (Array.isArray(existing) && existing.length > 0) {
      return res.status(409).json({ error: 'Ya has entregado esta tarea.' });
    }
    
    // Insertar la nueva entrega
    const [result] = await conn.query(
      `INSERT INTO entregas (id_tarea, id_estudiante, fecha_entrega, archivo_url, comentario_estudiante, estado)
       VALUES (?, ?, NOW(), ?, ?, 'Entregado')`,
      [id_tarea, id_estudiante, archivo_url, comentario_estudiante || null]
    );

    conn.release();

    res.status(201).json({ 
        mensaje: 'Tarea entregada exitosamente', 
        id: (result as ResultSetHeader).insertId
    });

  } catch (error) {
    console.error('Error al registrar la entrega:', error);
    conn.release();
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
}

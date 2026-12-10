import type { RowDataPacket } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import pool from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const [rows] = await pool.query('SELECT * FROM configuracion_institucion LIMIT 1');
      if (Array.isArray(rows) && rows.length > 0) {
        res.status(200).json(rows[0]);
      } else {
        res.status(200).json(null);
      }
    } catch {
      res.status(500).json({ error: 'Error al obtener la configuración' });
    }
  } else if (req.method === 'POST') {
    const { nombre, email, telefono, direccion, facebook, twitter, instagram } = req.body;
    try {
      // Verificar si ya existe configuración
      const [rows] = await pool.query('SELECT id FROM configuracion_institucion LIMIT 1');
      if (Array.isArray(rows) && rows.length > 0) {
        // Actualizar
        const id = (rows as RowDataPacket[])[0].id;
        await pool.query(
          'UPDATE configuracion_institucion SET nombre=?, email=?, telefono=?, direccion=?, facebook=?, twitter=?, instagram=? WHERE id=?',
          [nombre, email, telefono, direccion, facebook, twitter, instagram, id]
        );
        res.status(200).json({ success: true });
      } else {
        // Insertar
        await pool.query(
          'INSERT INTO configuracion_institucion (nombre, email, telefono, direccion, facebook, twitter, instagram) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [nombre, email, telefono, direccion, facebook, twitter, instagram]
        );
        res.status(201).json({ success: true });
      }
    } catch {
      res.status(500).json({ error: 'Error al guardar la configuración' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).end(`Método ${req.method} no permitido`);
  }
} 
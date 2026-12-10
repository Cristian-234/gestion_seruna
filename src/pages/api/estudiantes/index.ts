
import type { ResultSetHeader } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import bcrypt from 'bcryptjs';

interface EstudianteInput {
  nombre: string;
  apellido: string;
  padre: string;
  genero: 'masculino' | 'femenino' | 'otro';
  clase_id: number;
  fecha_nacimiento: string;
  imagen?: string;
  telefono: string;
  correo: string;
  direccion: string;
  ciudad: string;
  codigo_postal: string;
  estado: string;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET': {
        const { q, clase_id } = req.query;
        let query = `
          SELECT e.*, CONCAT(c.nombre, ' - ', c.seccion) as clase_display
          FROM estudiantes e
          JOIN clases c ON e.clase_id = c.id
          WHERE 1=1
        `;
        const params: (string | number)[] = [];

        if (q && typeof q === 'string') {
          query += " AND (LOWER(e.nombre) LIKE ? OR LOWER(e.apellido) LIKE ? OR LOWER(e.identificador) LIKE ?)";
          const search = `%${q.toLowerCase()}%`;
          params.push(search, search, search);
        }

        if (clase_id && typeof clase_id === 'string') {
          query += " AND e.clase_id = ?";
          params.push(parseInt(clase_id, 10));
        }

        query += " ORDER BY e.apellido, e.nombre";
        
        const [estudiantes] = await conn.query(query, params);
        res.status(200).json(estudiantes);
        break;
      }

      case 'POST':
        const studentData: EstudianteInput = req.body;
        
        const requiredFields: (keyof EstudianteInput)[] = ['nombre', 'apellido', 'correo', 'padre', 'genero', 'clase_id', 'fecha_nacimiento', 'telefono', 'direccion', 'ciudad', 'codigo_postal', 'estado'];
        for (const field of requiredFields) {
            if (!studentData[field]) {
                return res.status(400).json({ error: `El campo '${field}' es requerido` });
            }
        }

        const [existingUser] = await conn.query(
          'SELECT id FROM usuarios WHERE correo = ?',
          [studentData.correo]
        );

        if (Array.isArray(existingUser) && existingUser.length > 0) {
          return res.status(400).json({ error: 'El correo ya está registrado' });
        }

        // Generate a new unique student ID
        const estudianteId = `S${Date.now()}`;
        const defaultPassword = studentData.telefono || '123456';
        const hashedPassword = await bcrypt.hash(defaultPassword, 10);

        await conn.beginTransaction();

        // 1. Insert into usuarios table
        await conn.query(`
          INSERT INTO usuarios (identificador, correo, contrasena, rol)
          VALUES (?, ?, ?, 'estudiante')
        `, [estudianteId, studentData.correo, hashedPassword]);

        // 2. Insert into estudiantes table
        const [result] = await conn.query(`
          INSERT INTO estudiantes (
            identificador, nombre, apellido, padre, genero, clase_id,
            fecha_nacimiento, imagen, telefono, correo, direccion, ciudad,
            codigo_postal, estado
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          estudianteId,
          studentData.nombre,
          studentData.apellido,
          studentData.padre,
          studentData.genero,
          studentData.clase_id,
          studentData.fecha_nacimiento,
          studentData.imagen || 'default_user.png',
          studentData.telefono,
          studentData.correo,
          studentData.direccion,
          studentData.ciudad,
          studentData.codigo_postal,
          studentData.estado
        ]);
        
        await conn.commit();

        res.status(201).json({ 
          mensaje: 'Estudiante creado exitosamente',
          id: (result as ResultSetHeader).insertId,
          identificador: estudianteId
        });
        break;

      default:
        res.setHeader('Allow', ['GET', 'POST']);
        res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('Error en API de estudiantes:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    if (conn) conn.release();
  }
}

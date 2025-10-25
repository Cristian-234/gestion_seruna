import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import bcrypt from 'bcryptjs';

interface Profesor {
  id: number;
  identificador: string;
  nombre: string;
  apellido: string;
  padre?: string;
  asignatura_id: number;
  genero: 'masculino' | 'femenino' | 'otro';
  fecha_nacimiento: string;
  imagen?: string;
  telefono: string;
  correo: string;
  direccion: string;
  ciudad: string;
  codigo_postal: string;
  estado: string;
  clase_id: number;
}

interface ProfesorInput {
    primer_nombre: string;
    apellido: string;
    padre?: string;
    asignatura_id: number;
    genero: 'masculino' | 'femenino' | 'otro';
    fecha_nacimiento: string;
    imagen?: string;
    telefono: string;
    correo: string;
    direccion: string;
    ciudad: string;
    codigo_postal: string;
    estado: string;
    clase_id: number;
}


export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET':
        const [profesores] = await conn.query(`
          SELECT 
            p.id,
            p.identificador,
            p.nombre as primer_nombre,
            p.apellido,
            p.imagen as url_avatar,
            p.correo,
            p.telefono as numero_telefono,
            p.estado,
            CONCAT(c.nombre, ' - ', c.seccion) as clase_display
          FROM profesores p
          LEFT JOIN clases c ON p.clase_id = c.id
          ORDER BY p.nombre, p.apellido
        `);
        
        res.status(200).json(profesores);
        break;

      case 'POST':
        const profesorData: ProfesorInput = req.body;
        
        if (!profesorData.primer_nombre || !profesorData.apellido || !profesorData.correo) {
          return res.status(400).json({ error: 'Nombre, apellido y correo son requeridos' });
        }

        const [existingUser] = await conn.query(
          'SELECT id FROM profesores WHERE correo = ?',
          [profesorData.correo]
        );

        if (Array.isArray(existingUser) && existingUser.length > 0) {
          return res.status(400).json({ error: 'El correo ya está registrado' });
        }
        
        const profesorId = `T${Date.now()}`;

        const [result] = await conn.query(`
          INSERT INTO profesores (
            identificador, nombre, apellido, padre, asignatura_id, genero,
            fecha_nacimiento, imagen, telefono, correo, direccion, ciudad,
            codigo_postal, estado, clase_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          profesorId,
          profesorData.primer_nombre, // 'nombre' in DB
          profesorData.apellido,
          profesorData.padre || null,
          profesorData.asignatura_id,
          profesorData.genero,
          profesorData.fecha_nacimiento,
          profesorData.imagen || 'default_user.png',
          profesorData.telefono,
          profesorData.correo,
          profesorData.direccion,
          profesorData.ciudad,
          profesorData.codigo_postal,
          profesorData.estado,
          profesorData.clase_id
        ]);
        
        const insertId = (result as any).insertId;

        let defaultPassword = '123456';
        if (profesorData.fecha_nacimiento) {
            const [year, month, day] = profesorData.fecha_nacimiento.split('-');
            defaultPassword = `${day}${month}${year}`;
        }
        const hashedPassword = await bcrypt.hash(defaultPassword, 10);
        
        await conn.query(`
          INSERT INTO usuarios (identificador, correo, contrasena, rol)
          VALUES (?, ?, ?, 'profesor')
        `, [profesorId, profesorData.correo, hashedPassword]);

        res.status(201).json({ 
          mensaje: 'Profesor creado exitosamente',
          id: insertId 
        });
        break;

      default:
        res.setHeader('Allow', ['GET', 'POST']);
        res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    console.error('Error en API de profesores:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

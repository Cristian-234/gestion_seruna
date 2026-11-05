import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import bcrypt from 'bcryptjs';

type ProfesorInput = {
  primer_nombre?: string;
  nombre?: string;
  apellido?: string;
  url_avatar?: string;
  imagen?: string;
  correo?: string;
  numero_telefono?: string;
  telefono?: string;
  direccion?: string;
  fecha_nacimiento?: string;
  genero?: 'masculino' | 'femenino' | 'otro';
  clase?: string;
  seccion?: string;
  materia_relacionada?: string;
  contacto_referencia?: string;
  relacion_referencia?: string;
  estado?: 'Activo' | 'Inactivo';
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET': {
        const [profesores] = await conn.query(`
          SELECT
            p.*,
            p.primer_nombre AS nombre,
            p.numero_telefono AS telefono,
            p.url_avatar AS imagen,
            p.clase AS clase_display
          FROM profesores p
          ORDER BY p.apellido, p.primer_nombre
        `);

        res.status(200).json(profesores);
        break;
      }

      case 'POST': {
        const profesorData: ProfesorInput = req.body;
        const primerNombre = profesorData.primer_nombre || profesorData.nombre;

        if (!primerNombre || !profesorData.apellido || !profesorData.correo) {
          return res.status(400).json({ error: 'Nombre, apellido y correo son requeridos' });
        }

        const [existingUser] = await conn.query(
          'SELECT id FROM profesores WHERE correo = ?',
          [profesorData.correo]
        );

        if (Array.isArray(existingUser) && existingUser.length > 0) {
          return res.status(400).json({ error: 'El correo ya esta registrado' });
        }

        const profesorId = `T${Date.now()}`;

        await conn.query(`
          INSERT INTO profesores (
            id, primer_nombre, apellido, url_avatar, correo, numero_telefono,
            direccion, fecha_nacimiento, genero, clase, seccion,
            materia_relacionada, contacto_referencia, relacion_referencia, estado
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          profesorId,
          primerNombre,
          profesorData.apellido,
          profesorData.url_avatar || profesorData.imagen || 'default_user.png',
          profesorData.correo,
          profesorData.numero_telefono || profesorData.telefono || null,
          profesorData.direccion || null,
          profesorData.fecha_nacimiento || null,
          profesorData.genero || null,
          profesorData.clase || null,
          profesorData.seccion || null,
          profesorData.materia_relacionada || null,
          profesorData.contacto_referencia || null,
          profesorData.relacion_referencia || null,
          profesorData.estado || 'Activo',
        ]);

        let defaultPassword = '123456';
        if (profesorData.fecha_nacimiento) {
          const [year, month, day] = profesorData.fecha_nacimiento.split('-');
          defaultPassword = `${day}${month}${year}`;
        }
        const hashedPassword = await bcrypt.hash(defaultPassword, 10);

        await conn.query(`
          INSERT INTO usuarios (identificador, correo, contrasena, rol, tema)
          VALUES (?, ?, ?, 'profesor', 'claro')
        `, [profesorId, profesorData.correo, hashedPassword]);

        res.status(201).json({
          mensaje: 'Profesor creado exitosamente',
          id: profesorId,
        });
        break;
      }

      default:
        res.setHeader('Allow', ['GET', 'POST']);
        res.status(405).json({ error: 'Metodo no permitido' });
    }
  } catch (error) {
    console.error('Error en API de profesores:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

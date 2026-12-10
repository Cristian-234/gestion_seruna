import type { RowDataPacket } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import bcrypt from 'bcryptjs';

interface EstudianteInput {
  nombre: string;
  primer_nombre?: string;
  apellido?: string;
  url_avatar?: string;
  correo: string;
  telefono?: string;
  fecha_matricula?: string;
  direccion?: string;
  nombre_tutor?: string;
  contacto_tutor?: string;
  fecha_nacimiento?: string;
  genero?: 'masculino' | 'femenino' | 'otro';
  id_clase?: string;
  seccion?: string;
  departamento?: string;
  ciudad?: string;
  correo_tutor?: string;
  direccion_tutor?: string;
  fecha_nacimiento_tutor?: string;
  nivel?: 'Primaria' | 'Secundaria';
  grado?: number;
  nivel_grado?: string;
}

function classIdFrom(nivel?: string, grado?: number | string) {
  if (!nivel || !grado) return null;
  return `${grado}-${nivel.toLowerCase().slice(0, 3)}`;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET': {
        const { q, nivel, grado, seccion } = req.query;
        let query = `
          SELECT
            e.*,
            COALESCE(e.nivel_grado, e.id_clase) AS clase_display,
            CASE
              WHEN LOWER(COALESCE(e.nivel_grado, e.id_clase, '')) LIKE '%prim%' THEN 'Primaria'
              WHEN LOWER(COALESCE(e.nivel_grado, e.id_clase, '')) LIKE '%sec%' THEN 'Secundaria'
              ELSE NULL
            END AS nivel,
            CAST(NULLIF(REGEXP_SUBSTR(COALESCE(e.nivel_grado, e.id_clase, ''), '[0-9]+'), '') AS UNSIGNED) AS grado
          FROM estudiantes e
          WHERE 1=1
        `;
        const params: (string | number)[] = [];

        if (q && typeof q === 'string') {
          query += ' AND (LOWER(e.nombre) LIKE ? OR LOWER(e.apellido) LIKE ? OR LOWER(e.id) LIKE ?)';
          const search = `%${q.toLowerCase()}%`;
          params.push(search, search, search);
        }

        if (nivel && typeof nivel === 'string') {
          query += " AND LOWER(COALESCE(e.nivel_grado, e.id_clase, '')) LIKE ?";
          params.push(`%${nivel.toLowerCase().slice(0, 3)}%`);
        }

        if (grado && typeof grado === 'string') {
          query += " AND CAST(NULLIF(REGEXP_SUBSTR(COALESCE(e.nivel_grado, e.id_clase, ''), '[0-9]+'), '') AS UNSIGNED) = ?";
          params.push(parseInt(grado, 10));
        }

        if (seccion && typeof seccion === 'string') {
          query += ' AND e.seccion = ?';
          params.push(seccion);
        }

        query += ' ORDER BY e.nombre, e.apellido';

        const [estudiantes] = await conn.query(query, params);
        res.status(200).json(estudiantes);
        break;
      }

      case 'POST': {
        const estudianteData: EstudianteInput = req.body;

        if (!estudianteData.nombre || !estudianteData.correo) {
          return res.status(400).json({ error: 'Nombre y correo son requeridos' });
        }

        const [existingUser] = await conn.query(
          'SELECT id FROM estudiantes WHERE correo = ?',
          [estudianteData.correo]
        );

        if (Array.isArray(existingUser) && existingUser.length > 0) {
          return res.status(400).json({ error: 'El correo ya esta registrado' });
        }

        const [lastStudent] = await conn.query<RowDataPacket[]>('SELECT id FROM estudiantes ORDER BY id DESC LIMIT 1');
        let nextId = 1;

        if (Array.isArray(lastStudent) && lastStudent.length > 0) {
          const lastNumber = parseInt(String(lastStudent[0].id).replace('S', ''), 10);
          nextId = Number.isFinite(lastNumber) ? lastNumber + 1 : 1;
        }

        const estudianteId = `S${nextId.toString().padStart(3, '0')}`;
        const nivelGrado = estudianteData.nivel_grado ||
          (estudianteData.nivel && estudianteData.grado ? `${estudianteData.grado}° de ${estudianteData.nivel}` : null);
        const idClase = estudianteData.id_clase || classIdFrom(estudianteData.nivel, estudianteData.grado);

        await conn.query(`
          INSERT INTO estudiantes (
            id, nombre, primer_nombre, apellido, url_avatar, correo, telefono,
            fecha_matricula, direccion, nivel_grado, nombre_tutor, contacto_tutor,
            fecha_nacimiento, genero, id_clase, seccion, departamento, ciudad,
            correo_tutor, direccion_tutor, fecha_nacimiento_tutor
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          estudianteId,
          estudianteData.nombre,
          estudianteData.primer_nombre || estudianteData.nombre.split(' ')[0],
          estudianteData.apellido || '',
          estudianteData.url_avatar || null,
          estudianteData.correo,
          estudianteData.telefono || null,
          estudianteData.fecha_matricula || new Date().toISOString().slice(0, 10),
          estudianteData.direccion || null,
          nivelGrado,
          estudianteData.nombre_tutor || null,
          estudianteData.contacto_tutor || null,
          estudianteData.fecha_nacimiento || null,
          estudianteData.genero || null,
          idClase,
          estudianteData.seccion || null,
          estudianteData.departamento || null,
          estudianteData.ciudad || null,
          estudianteData.correo_tutor || null,
          estudianteData.direccion_tutor || null,
          estudianteData.fecha_nacimiento_tutor || null,
        ]);

        let defaultPassword = estudianteData.telefono || '123456';
        if (estudianteData.fecha_nacimiento) {
          try {
            const [anio, mes, dia] = estudianteData.fecha_nacimiento.split('-');
            defaultPassword = `${dia.padStart(2, '0')}${mes.padStart(2, '0')}${anio}`;
          } catch (error) {
            console.error('Error formateando fecha para contrasena:', error);
          }
        }

        const hashedPassword = await bcrypt.hash(defaultPassword, 10);
        await conn.query(`
          INSERT INTO usuarios (identificador, correo, contrasena, rol, tema)
          VALUES (?, ?, ?, 'estudiante', 'claro')
        `, [estudianteId, estudianteData.correo, hashedPassword]);

        res.status(201).json({
          mensaje: 'Estudiante creado exitosamente',
          id: estudianteId,
        });
        break;
      }

      default:
        res.status(405).json({ error: 'Metodo no permitido' });
    }
  } catch (error) {
    console.error('Error en API de estudiantes:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

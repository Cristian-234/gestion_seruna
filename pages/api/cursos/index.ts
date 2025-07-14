
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

const parseSchedule = (scheduleString: string) => {
    if (!scheduleString) return [];
    
    const entries = [];
    // Example format: "Lun, Mié 10:00-11:30, Vie 08:00-09:00"
    const parts = scheduleString.split(',').map(s => s.trim());

    let timeRange;
    const days: string[] = [];

    // Find the time range first
    for(let i = parts.length - 1; i >= 0; i--) {
        if (/\d{2}:\d{2}-\d{2}:\d{2}/.test(parts[i])) {
            timeRange = parts[i];
            parts.splice(i, 1);
            break;
        }
    }

    if (!timeRange) {
        // Fallback for format "Lun 10:00-11:30, Mié 10:00-11:30"
        return parts.map(part => {
             const dayMatch = part.match(/^(Lun|Mar|Mié|Jue|Vie|Sáb|Dom)/);
             const timeMatch = part.match(/\d{2}:\d{2}-\d{2}:\d{2}/);
             if (dayMatch && timeMatch) {
                 const [hora_inicio, hora_fin] = timeMatch[0].split('-');
                 return { dia: dayMatch[0], hora_inicio, hora_fin };
             }
             return null;
        }).filter(Boolean);
    }
    
    // The rest are days
    const allDays = parts.join(' ').replace(/,/g, ' ').split(' ').filter(Boolean);
    const [hora_inicio, hora_fin] = timeRange.split('-');

    return allDays.map(dia => ({ dia, hora_inicio, hora_fin }));
};

const getFullDayName = (abbr: string) => {
    const map: {[key: string]: string} = {
        'Lun': 'Lunes',
        'Mar': 'Martes',
        'Mié': 'Miercoles',
        'Jue': 'Jueves',
        'Vie': 'Viernes',
        'Sáb': 'Sábado',
        'Dom': 'Domingo'
    };
    return map[abbr] || abbr;
};


export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET': {
        const [cursos] = await conn.query(`
          SELECT * FROM cursos ORDER BY nivel, grado, nombre
        `);
        res.status(200).json(cursos);
        break;
      }
      case 'POST': {
        await conn.beginTransaction();
        
        const {
          codigo, nombre, descripcion, horario, instructor, id_instructor,
          avatar_instructor, capacidad,
          departamento, url_plan_estudios, nivel, grado, seccion
        } = req.body;

        if (!codigo || !nombre || capacidad == null || !nivel || !grado || !seccion) {
          await conn.rollback();
          return res.status(400).json({ error: 'Faltan campos obligatorios: codigo, nombre, capacidad, nivel, grado y seccion.' });
        }

        const id = `CURSO${Date.now()}${Math.random().toString(36).substr(2, 5)}`;

        await conn.query(`
          INSERT INTO cursos (
            id, codigo, nombre, descripcion, horario, instructor, id_instructor,
            avatar_instructor, cantidad_estudiantes_matriculados, capacidad,
            departamento, url_plan_estudios, nivel, grado, seccion
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          id, codigo, nombre, descripcion || null, horario || null, instructor || null, id_instructor || null,
          avatar_instructor || null, 0, capacidad,
          departamento || null, url_plan_estudios || null, nivel, grado, seccion
        ]);

        // Parse and insert into horarios table
        if (horario) {
          const parsedSchedule = parseSchedule(horario);
          for (const entry of parsedSchedule) {
            if(entry) {
                const scheduleId = `H${Date.now()}${Math.random().toString(36).substr(2, 5)}`;
                await conn.query(`
                INSERT INTO horarios (id, dia, hora_inicio, hora_fin, materia, id_curso, id_docente, seccion, nivel, grado)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    scheduleId, 
                    getFullDayName(entry.dia), 
                    entry.hora_inicio, 
                    entry.hora_fin, 
                    nombre, // materia is the course name
                    id,     // id_curso
                    id_instructor || null, 
                    seccion, 
                    nivel, 
                    grado
                ]);
            }
          }
        }
        
        await conn.commit();
        res.status(201).json({ mensaje: 'Curso creado exitosamente', id });
        break;
      }
      default:
        res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    await conn.rollback();
    console.error('Error en API de cursos:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

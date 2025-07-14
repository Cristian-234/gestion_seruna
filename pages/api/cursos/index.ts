
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

const parseSchedule = (scheduleString: string | null) => {
  if (!scheduleString) return [];
  
  // Example format: "Lun, Mié 10:00-11:30, Vie 08:00-09:00"
  // Or: "Mar 09:00-10:00, Jue 09:00-10:00"
  const entries: { dia: string; hora_inicio: string; hora_fin: string }[] = [];
  const parts = scheduleString.split(',').map(s => s.trim());

  parts.forEach(part => {
    const timeMatch = part.match(/(\d{2}:\d{2}-\d{2}:\d{2})/);
    if (timeMatch) {
      const timeRange = timeMatch[0];
      const [hora_inicio, hora_fin] = timeRange.split('-');
      const daysPart = part.replace(timeRange, '').trim();
      const days = daysPart.split(' ').filter(Boolean);
      
      days.forEach(dia => {
        entries.push({ dia, hora_inicio, hora_fin });
      });
    }
  });

  return entries;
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
    if (conn) await conn.rollback();
    console.error('Error en API de cursos:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    if (conn) conn.release();
  }
}

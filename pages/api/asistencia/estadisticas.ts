
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  
  try {
    if (req.method === 'GET') {
      const { curso, fecha, nivel, grado, seccion, periodo } = req.query;
      
      let whereClause = 'WHERE 1=1';
      const params: any[] = [];
      
      if (curso) {
        whereClause += ' AND ra.id_curso = ?';
        params.push(curso);
      }
      
      if (fecha) {
        whereClause += ' AND ra.fecha = ?';
        params.push(fecha);
      }
      
      if (nivel) {
        whereClause += ' AND e.nivel = ?';
        params.push(nivel);
      }
      
      if (grado) {
        whereClause += ' AND e.grado = ?';
        params.push(grado);
      }
      
      if (seccion) {
        whereClause += ' AND e.seccion = ?';
        params.push(seccion);
      }
      
      if (periodo) {
        const [inicio, fin] = periodo.toString().split('_');
        whereClause += ' AND ra.fecha BETWEEN ? AND ?';
        params.push(inicio, fin);
      }
      
      const generalStatsQuery = `
        SELECT 
          estado,
          COUNT(*) as total,
          CASE 
            WHEN estado = 'Presente' THEN 'hsl(var(--chart-1))'
            WHEN estado = 'Ausente' THEN 'hsl(var(--chart-2))'
            WHEN estado = 'Tarde' THEN 'hsl(var(--chart-3))'
            WHEN estado = 'Justificado' THEN 'hsl(var(--chart-4))'
          END as color_relleno
        FROM registros_asistencia ra
        JOIN estudiantes e ON ra.id_estudiante = e.id
        ${whereClause}
        GROUP BY estado
        ORDER BY total DESC
      `;
      
      const asistenciaPorFechaQuery = `
        SELECT 
          DATE(ra.fecha) as fecha,
          SUM(CASE WHEN ra.estado = 'Presente' THEN 1 ELSE 0 END) as presente,
          SUM(CASE WHEN ra.estado = 'Ausente' THEN 1 ELSE 0 END) as ausente,
          SUM(CASE WHEN ra.estado = 'Tarde' THEN 1 ELSE 0 END) as tarde,
          SUM(CASE WHEN ra.estado = 'Justificado' THEN 1 ELSE 0 END) as justificado,
          COUNT(*) as total
        FROM registros_asistencia ra
        JOIN estudiantes e ON ra.id_estudiante = e.id
        ${whereClause}
        GROUP BY DATE(ra.fecha)
        ORDER BY fecha DESC
        LIMIT 30
      `;
      
      const asistenciaPorCursoQuery = `
        SELECT 
          c.nombre as curso,
          c.codigo as codigo_curso,
          SUM(CASE WHEN ra.estado = 'Presente' THEN 1 ELSE 0 END) as presente,
          SUM(CASE WHEN ra.estado = 'Ausente' THEN 1 ELSE 0 END) as ausente,
          SUM(CASE WHEN ra.estado = 'Tarde' THEN 1 ELSE 0 END) as tarde,
          SUM(CASE WHEN ra.estado = 'Justificado' THEN 1 ELSE 0 END) as justificado,
          COUNT(*) as total,
          ROUND((SUM(CASE WHEN ra.estado = 'Presente' THEN 1 ELSE 0 END) / COUNT(*)) * 100, 2) as porcentaje_asistencia
        FROM registros_asistencia ra
        JOIN estudiantes e ON ra.id_estudiante = e.id
        JOIN cursos c ON ra.id_curso = c.id
        ${whereClause}
        GROUP BY c.id, c.nombre, c.codigo
        ORDER BY porcentaje_asistencia DESC
      `;
      
      const asistenciaPorSeccionQuery = `
        SELECT 
          e.seccion,
          e.nivel,
          e.grado,
          SUM(CASE WHEN ra.estado = 'Presente' THEN 1 ELSE 0 END) as presente,
          SUM(CASE WHEN ra.estado = 'Ausente' THEN 1 ELSE 0 END) as ausente,
          SUM(CASE WHEN ra.estado = 'Tarde' THEN 1 ELSE 0 END) as tarde,
          SUM(CASE WHEN ra.estado = 'Justificado' THEN 1 ELSE 0 END) as justificado,
          COUNT(*) as total,
          ROUND((SUM(CASE WHEN ra.estado = 'Presente' THEN 1 ELSE 0 END) / COUNT(*)) * 100, 2) as porcentaje_asistencia
        FROM registros_asistencia ra
        JOIN estudiantes e ON ra.id_estudiante = e.id
        ${whereClause}
        GROUP BY e.seccion, e.nivel, e.grado
        ORDER BY e.nivel, e.grado, e.seccion
      `;
      
      const [generalStats] = await conn.query(generalStatsQuery, params);
      const [asistenciaPorFecha] = await conn.query(asistenciaPorFechaQuery, params);
      const [asistenciaPorCurso] = await conn.query(asistenciaPorCursoQuery, params);
      const [asistenciaPorSeccion] = await conn.query(asistenciaPorSeccionQuery, params);
      
      const generalStatsArray = Array.isArray(generalStats) ? generalStats : [];
      const totalRegistros = generalStatsArray.reduce((acc: number, stat: any) => acc + (stat as any).total, 0);
      const totalPresentes = generalStatsArray.find((stat: any) => (stat as any).estado === 'Presente')?.total || 0;
      const porcentajeGeneral = totalRegistros > 0 ? Math.round((totalPresentes / totalRegistros) * 100) : 0;
      
      return res.status(200).json({
        generalStats,
        asistenciaPorFecha,
        asistenciaPorCurso,
        asistenciaPorSeccion,
        resumen: {
          totalRegistros,
          totalPresentes,
          porcentajeGeneral,
          periodo: periodo || 'general'
        }
      });
    }
    
    res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    console.error('Error al obtener estadísticas de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

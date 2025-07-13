import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import type { RowDataPacket } from 'mysql2';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'GET') {
      let { nivel, grado, seccion } = req.query;
      if (!nivel || !grado || !seccion) {
        return res.status(400).json({ error: 'Faltan filtros requeridos: nivel, grado y sección' });
      }
      if (Array.isArray(nivel)) nivel = nivel[0];
      if (Array.isArray(grado)) grado = grado[0];
      if (Array.isArray(seccion)) seccion = seccion[0];
      const nombre_clase = `${grado}º de ${nivel.charAt(0).toUpperCase() + nivel.slice(1)}`;
      const [reporteRows] = await conn.query(
        'SELECT id FROM reportes_notas WHERE nombre_clase = ?',
        [nombre_clase]
      ) as RowDataPacket[][];
      if (!Array.isArray(reporteRows) || reporteRows.length === 0) {
        return res.status(404).json({ error: 'No existe reporte para la clase seleccionada' });
      }
      const id_reporte = reporteRows[0].id;
      const [materiasRows] = await conn.query(
        'SELECT materia FROM materias_reportes_notas WHERE id_reporte_notas = ? ORDER BY id',
        [id_reporte]
      ) as RowDataPacket[][];
      const materias = (materiasRows as RowDataPacket[]).map((row: any) => row.materia);
      res.status(200).json({ materias });
    } else {
      res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    console.error('Error en materias:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
} 
import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  
  try {
    if (req.method === 'GET') {
      const { nivel, grado, seccion } = req.query;

      let query = `
        SELECT 
          id,
          nombre,
          primer_nombre,
          apellido,
          url_avatar,
          telefono,
          nombre_tutor,
          nivel,
          grado,
          seccion
        FROM estudiantes 
        WHERE 1=1
      `;
      const params: any[] = [];

      if (nivel) {
        query += ' AND nivel = ?';
        params.push(nivel);
      }
      if (grado) {
        query += ' AND grado = ?';
        params.push(parseInt(grado as string, 10));
      }
      if (seccion) {
        query += ' AND seccion = ?';
        params.push(seccion);
      }

      query += ' ORDER BY apellido, primer_nombre';

      const [estudiantes] = await conn.query(query, params) as any;

      res.status(200).json(estudiantes);
    } else {
      res.setHeader('Allow', ['GET']);
      res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en estudiantes filtrados:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
}

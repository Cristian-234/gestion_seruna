import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export interface GradeEntry {
  nombre_curso: string;
  codigo_curso: string;
  nota_final: number;
};

export interface BimesterGrades {
  bimestre: number;
  grades: GradeEntry[];
  average: number;
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;

  if (req.method !== 'GET') {
    return res.status(405).end('Método no permitido');
  }

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID de estudiante es requerido' });
  }

  const conn = await getConnection();
  try {
    const [bimesters]: any[] = await conn.query(
      'SELECT id, bimestre, promedio FROM notas_bimestre WHERE id_estudiante = ? ORDER BY bimestre ASC',
      [id]
    );

    const gradesData: BimesterGrades[] = [];

    for (const bimester of bimesters) {
      const [grades]: any[] = await conn.query(
        'SELECT nombre_curso, codigo_curso, nota_final FROM entradas_notas WHERE id_nota_bimestre = ?',
        [bimester.id]
      );
      
      gradesData.push({
        bimestre: bimester.bimestre,
        grades: grades.map((g: any) => ({
            nombre_curso: g.nombre_curso,
            codigo_curso: g.codigo_curso,
            nota_final: g.nota_final
        })),
        average: parseFloat(bimester.promedio),
      });
    }
    
    res.status(200).json(gradesData);
  } catch (error) {
    console.error('Error al obtener calificaciones:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}

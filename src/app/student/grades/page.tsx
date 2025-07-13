import { PageTitle } from "@/components/common/PageTitle";
import { Award } from "lucide-react";
import { getConnection } from "@/lib/db";
import { unstable_noStore as noStore } from 'next/cache';
import { GradesView } from "./GradesView";

// NOTE: This page currently uses a mocked student ID. 
// In a real app, you would get this from the user's session.
const MOCKED_STUDENT_ID = 'S001';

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

async function getStudentGrades(studentId: string): Promise<BimesterGrades[]> {
  noStore();
  const conn = await getConnection();
  try {
    const [bimesters]: any[] = await conn.query(
      'SELECT id, bimestre, promedio FROM notas_bimestre WHERE id_estudiante = ? ORDER BY bimestre ASC',
      [studentId]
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

    return gradesData;
  } finally {
    conn.release();
  }
}

export default async function StudentGradesPage() {
  // In a real app, you would get the studentId from the session.
  const studentGrades = await getStudentGrades(MOCKED_STUDENT_ID);
  
  return (
    <div className="space-y-6">
      <PageTitle title="Mis Calificaciones" subtitle="Consulta tu reporte de notas por bimestre." icon={Award} />
      <GradesView studentGrades={studentGrades} studentId={MOCKED_STUDENT_ID} />
    </div>
  );
}

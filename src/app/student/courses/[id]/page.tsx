
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BookOpenText,
} from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';
import { getConnection } from '@/lib/db';
import { CourseDetailTabs } from './CourseDetailTabs';
import { unstable_noStore as noStore } from 'next/cache';

const MOCKED_STUDENT_ID = 'S001';

interface CourseDetails {
  id: string;
  nombre: string;
  codigo: string;
  descripcion: string;
  horario: string;
  instructor: string;
  avatar_instructor: string;
  departamento: string;
  url_plan_estudios: string;
}

// Updated Assignment interface to match the new query result
interface Assignment {
  id: string;
  titulo: string;
  descripcion: string;
  fecha_entrega: string;
  estado_entrega: 'Entregado' | 'Calificado' | 'Observado' | null;
  calificacion: number | null;
  archivo_entregado: string | null;
  retroalimentacion: string | null;
}


interface CourseAnnouncement {
  id: string;
  titulo: string;
  contenido: string;
  fecha: string;
}

async function getCourseData(courseId: string, studentId: string) {
    noStore();
    const conn = await getConnection();
    try {
        const [courseDetailsResult]: any[] = await conn.query('SELECT * FROM cursos WHERE id = ?', [courseId]);
        
        if (courseDetailsResult.length === 0) {
            return null;
        }

        // Updated query to join 'tareas' with 'entregas' for the specific student
        const [assignmentsResult] = await conn.query(
            `SELECT
                t.id,
                t.titulo,
                t.descripcion,
                t.fecha_entrega,
                e.estado AS estado_entrega,
                e.calificacion,
                e.archivo_url AS archivo_entregado,
                e.comentario_docente AS retroalimentacion
            FROM tareas t
            LEFT JOIN entregas e ON t.id = e.id_tarea AND e.id_estudiante = ?
            WHERE t.id_curso = ?
            ORDER BY t.fecha_entrega DESC`,
            [studentId, courseId]
        );

        const [announcementsResult] = await conn.query('SELECT * FROM anuncios_cursos WHERE id_curso = ? ORDER BY fecha DESC', [courseId]);

        return {
            details: courseDetailsResult[0] as CourseDetails,
            assignments: assignmentsResult as Assignment[],
            announcements: announcementsResult as CourseAnnouncement[]
        };
    } finally {
        conn.release();
    }
}


export default async function CourseDetailPage({ params }: { params: { id: string } }) {
  const courseData = await getCourseData(params.id, MOCKED_STUDENT_ID);

  if (!courseData) {
    notFound();
  }
  const { details, assignments, announcements } = courseData;

  return (
    <div className="space-y-6">
      <PageTitle title={details.nombre} subtitle={details.codigo} icon={BookOpenText}>
        <Button variant="outline" asChild>
          <Link href="/student/courses">Volver a Cursos</Link>
        </Button>
      </PageTitle>

      <CourseDetailTabs 
        courseDetails={details} 
        assignments={assignments} 
        announcements={announcements} 
      />
     </div>
  );
}

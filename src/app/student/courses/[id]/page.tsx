
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BookOpenText,
  UserCircle,
  Clock,
  FileDown,
} from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { getConnection } from '@/lib/db';
import { CourseDetailTabs } from './CourseDetailTabs';
import { unstable_noStore as noStore } from 'next/cache';

interface CourseDetails {
  id: string;
  nombre: string;
  codigo: string;
  descripcion: string;
  horario: string;
  instructor: string;
  departamento: string;
  plan_de_estudios_url: string;
}

interface Assignment {
  id: string;
  titulo: string;
  descripcion: string;
  fecha_entrega: string;
  estado: 'Pendiente' | 'Entregado' | 'Calificado';
  calificacion?: number;
  archivo_entregado?: string;
  feedback?: string;
}

interface CourseAnnouncement {
  id: string;
  titulo: string;
  contenido: string;
  fecha: string;
}

async function getCourseData(courseId: string) {
    noStore();
    const conn = await getConnection();
    try {
        const [courseDetailsResult]: any[] = await conn.query('SELECT * FROM cursos WHERE id = ?', [courseId]);
        
        if (courseDetailsResult.length === 0) {
            return null;
        }

        const [assignmentsResult] = await conn.query('SELECT * FROM tareas WHERE id_curso = ? ORDER BY fecha_entrega DESC', [courseId]);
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
  const courseData = await getCourseData(params.id);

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

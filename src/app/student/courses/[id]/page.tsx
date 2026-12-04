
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
import { cookies } from 'next/headers'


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

        const [announcementsResult] = await conn.query('SELECT * FROM anuncios_cursos WHERE id_curso = ? ORDER BY fecha DESC', [courseId]);

        return {
            details: courseDetailsResult[0] as CourseDetails,
            announcements: announcementsResult as CourseAnnouncement[]
        };
    } finally {
        conn.release();
    }
}


export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const courseData = await getCourseData(id);

  const cookieStore = await cookies();
  const userCookie = cookieStore.get('auth_token');
  let studentId = '';
  if (userCookie) {
    try {
      const userData = JSON.parse(userCookie.value);
      studentId = userData?.identificador || '';
    } catch(e) {
      console.error("Error parsing user cookie", e);
    }
  }

  if (!courseData) {
    notFound();
  }
  const { details, announcements } = courseData;

  return (
    <div className="space-y-6">
      <PageTitle title={details.nombre} subtitle={details.codigo} icon={BookOpenText}>
        <Button variant="outline" asChild>
          <Link href="/student/courses">Volver a Cursos</Link>
        </Button>
      </PageTitle>

      <CourseDetailTabs 
        courseDetails={details} 
        announcements={announcements} 
        studentId={studentId}
      />
     </div>
  );
}

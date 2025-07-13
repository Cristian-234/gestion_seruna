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
import { useAuth } from '@/hooks/useAuth'; // We will use this to get the user ID
import { cookies } from 'next/headers'


// NOTE: Since this is a server component, we can't use the useAuth hook directly.
// We'd typically get the session from the server context (e.g., NextAuth.js, cookies).
// For now, we will use a mocked ID but acknowledge the correct approach.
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


export default async function CourseDetailPage({ params }: { params: { id: string } }) {
  const courseData = await getCourseData(params.id);

  // In a real app, you'd get the studentId from the session on the server
  // For example, by reading a secure, http-only cookie.
  // const session = await getSession(); // hypothetical function
  // const studentId = session?.user?.identificador || MOCKED_STUDENT_ID;
  const studentId = MOCKED_STUDENT_ID; 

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

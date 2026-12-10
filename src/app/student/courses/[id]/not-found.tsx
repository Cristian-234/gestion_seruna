import Link from 'next/link';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';

export default function CourseNotFound() {
  return <div className="mx-auto max-w-6xl">
    <PageTitle title="Curso no disponible" subtitle="Este curso no está disponible en tu matrícula activa." icon={BookOpen} />
    <Button asChild variant="outline"><Link href="/student/courses"><ArrowLeft className="mr-2 h-4 w-4" /> Volver a mis cursos</Link></Button>
  </div>;
}

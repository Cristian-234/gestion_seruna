'use client';

import { useState, useEffect } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { BookOpenText, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from '@/hooks/useAuth';
import { Skeleton } from '@/components/ui/skeleton';

import type { StudentCourse } from '@/lib/student-overview';

export default function StudentCoursesPage() {
  const { usuario } = useAuth();
  const [enrolledCourses, setEnrolledCourses] = useState<StudentCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const profileId = usuario?.rol === 'estudiante' ? usuario.profileId : null;

  useEffect(() => {
    const abort = new AbortController();
    async function getEnrolledCourses(studentId: number) {
      setIsLoading(true);
      setError(false);
      try {
        const response = await fetch(`/api/estudiantes/${studentId}/cursos`, { cache: 'no-store', signal: abort.signal });
        if (!response.ok) {
          throw new Error('No se pudieron cargar los cursos.');
        }
        const data: StudentCourse[] = await response.json();
        if (!abort.signal.aborted) setEnrolledCourses(data);
      } catch {
        if (!abort.signal.aborted) setError(true);
      } finally {
        if (!abort.signal.aborted) setIsLoading(false);
      }
    }

    if (profileId) {
      getEnrolledCourses(profileId);
    } else {
      setIsLoading(false);
    }
    return () => abort.abort();
  }, [profileId, revision]);

  return (
    <div className="space-y-6">
      <PageTitle 
        title="Mis Cursos" 
        subtitle={error || isLoading ? undefined : `Cursos de tu sección: ${enrolledCourses.length}`}
        icon={BookOpenText} 
      />
      
      {isLoading ? <div role="status" aria-label="Cargando cursos" className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map(item => <Skeleton key={item} className="h-36 w-full motion-reduce:animate-none" />)}
      </div> : error ? <div role="alert" className="space-y-3">
        <p className="text-sm text-destructive">No se pudieron cargar los cursos.</p>
        <Button variant="outline" onClick={() => setRevision((n) => n + 1)}>Reintentar</Button>
      </div> : enrolledCourses.length === 0 ? (
        <Card className="text-center py-12 animate-fade-in shadow-lg">
          <CardHeader>
            <BookOpenText className="mx-auto h-12 w-12 text-muted-foreground" />
            <CardTitle className="mt-4">No estás inscrito en ningún curso</CardTitle>
            <CardDescription>No hay cursos asignados a tu matrícula activa.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
          {enrolledCourses.map(course => (
              <Link href={`/student/courses/${course.id}`} key={course.id} className="block group">
                <Card className="shadow-lg h-full flex flex-col hover:border-primary transition-all duration-300 transform hover:-translate-y-1 hover:shadow-xl">
                  <CardHeader>
                    <CardTitle className="text-primary text-xl group-hover:underline">{course.nombre}</CardTitle>
                    <CardDescription className="flex items-center gap-2 pt-2">
                       <Avatar className="h-6 w-6">
                        <AvatarImage src={course.avatar_instructor ?? undefined} alt={course.instructor ?? ''} />
                        <AvatarFallback>{course.instructor?.substring(0,1) ?? '?'}</AvatarFallback>
                      </Avatar>
                      {course.instructor ?? 'Docente sin asignar'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-grow">
                    <p className="text-sm text-muted-foreground mb-4">{course.descripcion}</p>
                  </CardContent>
                  <CardFooter className="text-sm font-medium text-muted-foreground group-hover:text-primary transition-colors">
                    <span>Ver detalles del curso</span>
                    <ChevronRight className="h-4 w-4 ml-auto transform group-hover:translate-x-1 transition-transform" />
                  </CardFooter>
                </Card>
              </Link>
          ))}
        </div>
      )}
    </div>
  );
}

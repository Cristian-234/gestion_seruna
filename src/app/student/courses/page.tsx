'use client';

import { useState, useEffect } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { BookOpenText, ChevronRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from '@/hooks/useAuth';

interface EnrolledCourse {
  id: string;
  nombre: string;
  progreso: number;
  descripcion: string;
  instructor: string;
  avatar_instructor: string;
}

export default function StudentCoursesPage() {
  const { usuario } = useAuth();
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function getEnrolledCourses(studentId: string) {
      if (!studentId) {
        setIsLoading(false);
        return;
      }
      
      setIsLoading(true);
      try {
        const response = await fetch(`/api/estudiantes/${studentId}/cursos`);
        if (!response.ok) {
          throw new Error('No se pudieron cargar los cursos.');
        }
        const data: EnrolledCourse[] = await response.json();
        setEnrolledCourses(data);
      } catch (error) {
        console.error(error);
        setEnrolledCourses([]); // Clear courses on error
      } finally {
        setIsLoading(false);
      }
    }

    if (usuario?.identificador) {
      getEnrolledCourses(usuario.identificador);
    } else {
      setIsLoading(false);
    }
  }, [usuario]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageTitle 
        title="Mis Cursos" 
        subtitle={`Inscrito en ${enrolledCourses.length} cursos este semestre.`} 
        icon={BookOpenText} 
      />
      
      {enrolledCourses.length === 0 ? (
        <Card className="text-center py-12 animate-fade-in shadow-lg">
          <CardHeader>
            <BookOpenText className="mx-auto h-12 w-12 text-muted-foreground" />
            <CardTitle className="mt-4">No estás inscrito en ningún curso</CardTitle>
            <CardDescription>Póngase en contacto con la administración para inscribirse en los cursos.</CardDescription>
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
                        <AvatarImage src={course.avatar_instructor} alt={course.instructor} data-ai-hint="teacher avatar" />
                        <AvatarFallback>{course.instructor?.substring(0,1) ?? '?'}</AvatarFallback>
                      </Avatar>
                      {course.instructor}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-grow">
                    <p className="text-sm text-muted-foreground mb-4">{course.descripcion}</p>
                    <div>
                        <div className="flex justify-between items-center mb-1">
                            <span className="text-xs font-medium text-muted-foreground">PROGRESO</span>
                            <span className="text-sm font-bold text-primary">{course.progreso}%</span>
                        </div>
                        <Progress value={course.progreso} className="h-2" />
                    </div>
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

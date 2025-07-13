import { PageTitle } from "@/components/common/PageTitle";
import { BookOpenText, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getConnection } from "@/lib/db";
import { unstable_noStore as noStore } from 'next/cache';

// NOTE: This page currently uses a mocked student ID. 
// In a real app, you would get this from the user's session.
const MOCKED_STUDENT_ID = 'S001'; 

interface EnrolledCourse {
  id: string;
  nombre: string;
  progreso: number;
  descripcion: string;
  instructor: string;
  avatar_instructor: string;
}

async function getEnrolledCourses(studentId: string): Promise<EnrolledCourse[]> {
  noStore();
  const conn = await getConnection();
  try {
    const [rows] = await conn.query(
      `SELECT c.id, c.nombre, c.descripcion, c.instructor, c.avatar_instructor, ec.progreso 
       FROM estudiantes_cursos ec 
       JOIN cursos c ON c.id = ec.id_curso 
       WHERE ec.id_estudiante = ?`,
      [studentId]
    );
    return rows as EnrolledCourse[];
  } finally {
    conn.release();
  }
}

export default async function StudentCoursesPage() {
  const enrolledCourses = await getEnrolledCourses(MOCKED_STUDENT_ID);

  return (
    <div className="space-y-6">
      <PageTitle 
        title="Mis Cursos" 
        subtitle={`Inscrito en ${enrolledCourses.length} cursos este semestre.`} 
        icon={BookOpenText} 
      />
      
      {enrolledCourses.length === 0 ? (
        <Card className="text-center py-12">
          <CardHeader>
            <BookOpenText className="mx-auto h-12 w-12 text-muted-foreground" />
            <CardTitle className="mt-4">No estás inscrito en ningún curso</CardTitle>
            <CardDescription>Póngase en contacto con la administración para inscribirse en los cursos.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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

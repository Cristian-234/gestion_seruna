
'use client';

import { useState, useMemo, useEffect } from 'react';
import {
  Users,
  Search as SearchIcon,
  ListOrdered,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PageTitle } from '@/components/common/PageTitle';
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from '@/hooks/useAuth';

interface StudentForTeacher {
  id: string;
  nombre: string;
  primer_nombre: string;
  apellido: string;
  url_avatar: string;
  correo: string;
  telefono: string;
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
  seccion: string;
  nombre_tutor: string;
}

interface TeacherCourse {
    id: string;
    nombre: string;
    nivel: 'Primaria' | 'Secundaria';
    grado: number;
}

// Simula el ID del docente que ha iniciado sesión
const LOGGED_IN_TEACHER_ID = "T1749005331";

export default function TeacherStudentsPage() {
  const { toast } = useToast();
  const { usuario } = useAuth(); // Usamos el hook de autenticación

  const [allStudents, setAllStudents] = useState<StudentForTeacher[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<StudentForTeacher[]>([]);
  const [teacherCourses, setTeacherCourses] = useState<TeacherCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch teacher's courses
  useEffect(() => {
    async function fetchTeacherCourses() {
      if (!usuario?.identificador) return;
      try {
        const response = await fetch(`/api/maestros/${usuario.identificador}/cursos`);
        if (response.ok) {
          const data = await response.json();
          setTeacherCourses(data);
        }
      } catch (error) {
        console.error("Error fetching teacher courses:", error);
      }
    }

    // Usar el ID del usuario logueado o el ID de prueba si no está disponible
    const teacherId = usuario?.identificador || LOGGED_IN_TEACHER_ID;
    if (teacherId) {
        fetchTeacherCourses();
    }
  }, [usuario]);
  
  // Fetch teacher's students
  useEffect(() => {
    async function fetchStudents() {
      const teacherId = usuario?.identificador || LOGGED_IN_TEACHER_ID;
      if (!teacherId) {
        setIsLoading(false);
        return;
      }
      
      try {
        setIsLoading(true);
        const response = await fetch(`/api/maestros/${teacherId}/estudiantes`);
        if (response.ok) {
          const data = await response.json();
          setAllStudents(data);
          setFilteredStudents(data);
        } else {
          toast({ title: "Error", description: "No se pudieron cargar los estudiantes.", variant: "destructive" });
        }
      } catch (error) {
        toast({ title: "Error de red", description: "No se pudo conectar al servidor.", variant: "destructive" });
      } finally {
        setIsLoading(false);
      }
    }

    fetchStudents();
  }, [usuario, toast]);
  
  const availableClasses = useMemo(() => {
    if (!teacherCourses) return [];
    const classSet = new Set(teacherCourses.map(c => `${c.nivel} - ${c.grado}º`));
    return Array.from(classSet);
  }, [teacherCourses]);

  const handleSearch = () => {
    let students = allStudents;

    if (selectedClass !== 'all') {
      const [level, grade] = selectedClass.split(' - ');
      students = students.filter(s => s.nivel === level && s.grado.toString() === grade.replace('º', ''));
    }
    if (selectedSection !== 'all') {
      students = students.filter(s => s.seccion === selectedSection);
    }
    if (selectedCourse !== 'all') {
        // Since we don't have course data per student from this endpoint, we can't filter by course yet.
        // This functionality can be added by enhancing the API endpoint.
        toast({ title: "Filtro no disponible", description: "El filtrado por curso específico se implementará pronto.", variant: "info" });
    }
    if (searchTerm) {
      students = students.filter(s => 
        s.nombre.toLowerCase().includes(searchTerm.toLowerCase()) || 
        s.id.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredStudents(students);
    toast({
        title: "Búsqueda Realizada",
        description: `Se encontraron ${students.length} estudiantes.`,
        variant: "info",
    });
  };

  return (
    <>
    <div className="space-y-6">
      <PageTitle title="Mis Estudiantes" subtitle="Vea la información de los estudiantes de sus clases." icon={Users} />

      <Card className="shadow-lg animate-fade-in">
        <CardHeader>
          <CardTitle className="text-lg">Filtro de Estudiantes</CardTitle>
          <CardDescription>Seleccione una clase y sección para ver la lista de estudiantes.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 items-end">
            <div className="grid gap-2">
              <Label htmlFor="class">Clase</Label>
               <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger id="class">
                  <SelectValue placeholder="Seleccionar Clase" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas mis clases</SelectItem>
                  {availableClasses.map(classInfo => (
                     <SelectItem key={classInfo} value={classInfo}>{classInfo}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="section">Sección</Label>
              <Select value={selectedSection} onValueChange={setSelectedSection}>
                <SelectTrigger id="section">
                  <SelectValue placeholder="Seleccionar Sección" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las secciones</SelectItem>
                  <SelectItem value="A">A</SelectItem>
                  <SelectItem value="B">B</SelectItem>
                  <SelectItem value="C">C</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="course">Curso</Label>
              <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                <SelectTrigger id="course">
                  <SelectValue placeholder="Seleccionar Curso" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos mis cursos</SelectItem>
                  {teacherCourses.map(course => (
                    <SelectItem key={course.id} value={course.id}>{course.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2 md:col-span-2">
               <Label htmlFor="search">Buscar por nombre o ID</Label>
               <div className="flex gap-2">
                <Input 
                  id="search" 
                  placeholder="Buscar..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <Button onClick={handleSearch}>
                  <SearchIcon className="mr-2 h-4 w-4" />
                  Buscar
                </Button>
               </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-lg animate-fade-in">
        <CardHeader>
          <div className="flex items-center gap-2">
            <ListOrdered className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">Lista de estudiantes ({filteredStudents.length})</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>ID de estudiante</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Apoderado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                    <TableCell colSpan={4} className="text-center h-24">
                        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
                    </TableCell>
                </TableRow>
              ) : filteredStudents.length > 0 ? (
                filteredStudents.map((student, index) => (
                  <TableRow key={student.id} className="hover:bg-muted/50 transition-colors">
                    <TableCell className="font-medium">{index + 1}.</TableCell>
                    <TableCell className="text-muted-foreground">{student.id}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={student.url_avatar} alt={student.nombre} data-ai-hint="student avatar" />
                          <AvatarFallback>{student.primer_nombre?.substring(0, 1)}{student.apellido?.substring(0, 1)}</AvatarFallback>
                        </Avatar>
                         <span className="font-medium text-foreground">{student.nombre}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{student.nombre_tutor}</TableCell>
                  </TableRow>
                ))
              ) : (
                 <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-10">
                        No se encontraron estudiantes con los filtros actuales.
                    </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
         {filteredStudents.length > 5 && (
            <CardFooter className="flex justify-end items-center gap-2 pt-4 border-t">
                <Button variant="outline" size="sm" onClick={() => toast({description: "Ya estás en la primera página."})}>anterior</Button>
                <Button variant="outline" size="sm" className="bg-primary/10 text-primary border-primary">1</Button>
                <Button variant="outline" size="sm" onClick={() => toast({description: "No hay más páginas."})}>próximo</Button>
            </CardFooter>
        )}
      </Card>
    </div>
    </>
  );
}


'use client';

import { useEffect, useState } from "react";
import { PageTitle } from "@/components/common/PageTitle";
import { BookOpenText, PlusCircle, Search as SearchIcon, Edit, Trash2, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useCoursesList, useCourses, type Course, type CreateCourseData } from '@/hooks/useCourses';
import { useTeachers } from '@/hooks/useTeachers';
import Link from 'next/link';

export default function CoursesPage() {
  const { courses, loading, error, fetchCourses } = useCoursesList();
  const { createCourse, updateCourse, deleteCourse } = useCourses();
  const { teachers } = useTeachers();
  const [searchTerm, setSearchTerm] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [currentCourse, setCurrentCourse] = useState<Course | null>(null);

  // Form fields
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [courseDescription, setCourseDescription] = useState("");
  const [courseSchedule, setCourseSchedule] = useState("");
  const [courseInstructor, setCourseInstructor] = useState("");
  const [courseInstructorId, setCourseInstructorId] = useState("");
  const [courseCapacity, setCourseCapacity] = useState(30);
  const [courseDepartment, setCourseDepartment] = useState("");
  const [courseClassId, setCourseClassId] = useState("");
  const [courseSyllabusUrl, setCourseSyllabusUrl] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { toast } = useToast();

  const handleOpenModal = (mode: 'add' | 'edit', course?: Course) => {
    setModalMode(mode);
    if (mode === 'edit' && course) {
      setCurrentCourse(course);
      setCourseCode(course.codigo);
      setCourseName(course.nombre);
      setCourseDescription(course.descripcion || '');
      setCourseSchedule(course.horario || '');
      setCourseInstructor(course.instructor || '');
      setCourseInstructorId(course.id_instructor || 'none');
      setCourseCapacity(course.capacidad);
      setCourseDepartment(course.departamento || '');
      setCourseClassId(course.id_clase || '');
      setCourseSyllabusUrl(course.url_plan_estudios || '');
    } else {
      setCurrentCourse(null);
      setCourseCode('');
      setCourseName('');
      setCourseDescription('');
      setCourseSchedule('');
      setCourseInstructor('');
      setCourseInstructorId('none');
      setCourseCapacity(30);
      setCourseDepartment('');
      setCourseClassId('');
      setCourseSyllabusUrl('');
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setCurrentCourse(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim() || !courseName.trim() || courseCapacity <= 0) {
      toast({
        title: "Campos incompletos",
        description: "Por favor, complete todos los campos obligatorios.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      const courseData: CreateCourseData = {
        codigo: courseCode,
        nombre: courseName,
        descripcion: courseDescription || undefined,
        horario: courseSchedule || undefined,
        instructor: courseInstructor || undefined,
        id_instructor: courseInstructorId === 'none' ? undefined : courseInstructorId || undefined,
        cantidad_estudiantes_matriculados: 0,
        capacidad: courseCapacity,
        departamento: courseDepartment || undefined,
        url_plan_estudios: courseSyllabusUrl || undefined,
        id_clase: courseClassId || undefined,
      };

      if (modalMode === 'add') {
        await createCourse(courseData);
        toast({ title: "Curso Agregado", description: `El curso "${courseName}" ha sido creado exitosamente.` });
        await fetchCourses();
      } else if (currentCourse) {
        await updateCourse(currentCourse.id, courseData);
        toast({ title: "Curso Actualizado", description: `El curso "${courseName}" ha sido actualizado exitosamente.` });
        await fetchCourses();
      }

      handleCloseModal();
    } catch(error) {
      toast({ 
        title: "Error", 
        description: error instanceof Error ? error.message : "No se pudo guardar el curso. Inténtelo de nuevo.", 
        variant: "destructive" 
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (course: Course) => {
    setDeletingId(course.id);
    try {
      await deleteCourse(course.id);
      toast({ title: "Curso Eliminado", description: `Se eliminó "${course.nombre}" exitosamente.` });
      await fetchCourses();
    } catch(error) {
      toast({ 
        title: "Error al Eliminar", 
        description: error instanceof Error ? error.message : `No se pudo eliminar "${course.nombre}".`, 
        variant: "destructive"
      });
    } finally {
      setDeletingId(null);
    }
  };

  const levelBadgeColor = (idClase: string | null) => {
    if (!idClase) return 'bg-muted text-muted-foreground';
    if (idClase.includes('pri')) return 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300';
    if (idClase.includes('sec')) return 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300';
    return 'bg-muted text-muted-foreground';
  };

  const getLevelDisplay = (idClase: string | null) => {
    if (!idClase) return 'No asignado';
    if (idClase.includes('pri')) return 'Primaria';
    if (idClase.includes('sec')) return 'Secundaria';
    return idClase;
  };

  const filteredCourses = courses.filter(course =>
    (course.nombre || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (course.codigo || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (error) {
    return (
      <div className="space-y-6">
        <PageTitle title="Gestión de Cursos" subtitle="Error al cargar los cursos" icon={BookOpenText} />
        <Card>
          <CardContent className="p-6">
            <p className="text-destructive">Error: {error}</p>
            <Button onClick={() => window.location.reload()} className="mt-4">
              Reintentar
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageTitle title="Gestión de Cursos" subtitle={`Total de ${courses.length} cursos disponibles.`} icon={BookOpenText}>
        <Button onClick={() => handleOpenModal('add')}>
          <PlusCircle className="mr-2 h-4 w-4" /> Agregar Curso
        </Button>
      </PageTitle>

      <Card>
        <CardHeader>
          <CardTitle>Cursos Disponibles</CardTitle>
          <CardDescription>
            Administra todos los cursos del sistema educativo.
          </CardDescription>
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Buscar cursos..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 text-center">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
              <p>Cargando cursos...</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Nivel</TableHead>
                  <TableHead>Departamento</TableHead>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Capacidad</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCourses.map((course) => (
                  <TableRow key={course.id} className="hover:bg-muted/50 transition-colors">
                    <TableCell className="font-medium text-primary">{course.codigo}</TableCell>
                    <TableCell>
                      <Link href={`/admin/courses/${course.id}`} className="font-medium text-foreground hover:underline">
                        {course.nombre}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={levelBadgeColor(course.id_clase)}>
                        {getLevelDisplay(course.id_clase)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{course.departamento || 'No asignado'}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{course.instructor || 'Por asignar'}</TableCell>
                    <TableCell>
                      <span className="text-sm">
                        {course.cantidad_estudiantes_matriculados}/{course.capacidad}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm" variant="outline" className="mr-2">
                        <Link href={`/admin/courses/${course.id}`}>
                          Ver
                        </Link>
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        onClick={() => handleOpenModal('edit', course)}
                        className="mr-2"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button 
                        size="sm" 
                        variant="destructive"
                        onClick={() => handleDelete(course)}
                        disabled={deletingId === course.id}
                      >
                        {deletingId === course.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {!loading && filteredCourses.length === 0 && (
            <p className="p-6 text-center text-muted-foreground">
              {searchTerm ? 'No se encontraron cursos que coincidan con la búsqueda.' : 'No hay cursos registrados.'}
            </p>
          )}
        </CardContent>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{modalMode === 'add' ? 'Agregar Curso' : 'Editar Curso'}</DialogTitle>
            <DialogDescription>
              {modalMode === 'add' ? 'Complete los campos para agregar un nuevo curso.' : 'Edite los campos para actualizar el curso.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="courseCode">Código del Curso *</Label>
                <Input 
                  id="courseCode"
                  value={courseCode} 
                  onChange={e => setCourseCode(e.target.value)} 
                  required 
                  placeholder="Ej: MAT501"
                />
              </div>
              <div>
                <Label htmlFor="courseName">Nombre del Curso *</Label>
                <Input 
                  id="courseName"
                  value={courseName} 
                  onChange={e => setCourseName(e.target.value)} 
                  required 
                  placeholder="Ej: Álgebra y Geometría"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="courseDescription">Descripción</Label>
              <Textarea 
                id="courseDescription"
                value={courseDescription} 
                onChange={e => setCourseDescription(e.target.value)} 
                placeholder="Descripción del curso..."
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="courseSchedule">Horario</Label>
                <Input 
                  id="courseSchedule"
                  value={courseSchedule} 
                  onChange={e => setCourseSchedule(e.target.value)} 
                  placeholder="Ej: Lun, Mié, Vie 10:00-11:30"
                />
              </div>
              <div>
                <Label htmlFor="courseCapacity">Capacidad *</Label>
                <Input 
                  id="courseCapacity"
                  type="number" 
                  value={courseCapacity} 
                  onChange={e => setCourseCapacity(parseInt(e.target.value) || 0)} 
                  required 
                  min="1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="courseInstructor">Instructor</Label>
                <Input 
                  id="courseInstructor"
                  value={courseInstructor} 
                  onChange={e => setCourseInstructor(e.target.value)} 
                  placeholder="Nombre del instructor"
                />
              </div>
              <div>
                <Label htmlFor="courseInstructorId">ID del Instructor</Label>
                <Select value={courseInstructorId} onValueChange={setCourseInstructorId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar instructor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin instructor</SelectItem>
                    {teachers && teachers.length > 0 ? (
                      teachers.map((teacher) => (
                        <SelectItem key={teacher.id} value={teacher.id}>
                          {teacher.primer_nombre} {teacher.apellido}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="loading" disabled>
                        Cargando profesores...
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="courseDepartment">Departamento</Label>
                <Input 
                  id="courseDepartment"
                  value={courseDepartment} 
                  onChange={e => setCourseDepartment(e.target.value)} 
                  placeholder="Ej: Matemáticas"
                />
              </div>
              <div>
                <Label htmlFor="courseClassId">Nivel/Clase</Label>
                <Input 
                  id="courseClassId"
                  value={courseClassId} 
                  onChange={e => setCourseClassId(e.target.value)} 
                  placeholder="Ej: 5-sec, 1-pri"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="courseSyllabusUrl">URL del Plan de Estudios</Label>
              <Input 
                id="courseSyllabusUrl"
                value={courseSyllabusUrl} 
                onChange={e => setCourseSyllabusUrl(e.target.value)} 
                placeholder="https://ejemplo.com/syllabus.pdf"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseModal}>Cancelar</Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} 
                {modalMode === 'add' ? 'Crear Curso' : 'Actualizar Curso'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

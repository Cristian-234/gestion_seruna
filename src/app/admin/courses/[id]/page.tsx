'use client';

import { useEffect, useState, use, useCallback } from "react";
import { PageTitle } from "@/components/common/PageTitle";
import { BookOpenText, Users, Clock, CalendarDays, BarChart, UserCircle, Edit, Trash2, User, ChevronLeft, ListOrdered, School, Loader2, Save, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useCourses, type Course } from '@/hooks/useCourses';
import { useCourseStudents, type EnrolledStudent } from '@/hooks/useCourseStudents';
import { useTeachers } from '@/hooks/useTeachers';

export default function CourseProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { toast } = useToast();
  const { getCourseById, updateCourse, deleteCourse } = useCourses();
  const { teachers } = useTeachers();
  
  const { id } = use(params);
  
  const { students: enrolledStudents, loading: studentsLoading, error: studentsError } = useCourseStudents(id);
  
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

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

  const fetchCourse = useCallback(async () => {
    if (!id) return;
    
    try {
      setLoading(true);
      setError(null);
      const courseData = await getCourseById(id);
      setCourse(courseData);
      
      setCourseCode(courseData.codigo);
      setCourseName(courseData.nombre);
      setCourseDescription(courseData.descripcion || '');
      setCourseSchedule(courseData.horario || '');
      setCourseInstructor(courseData.instructor || '');
      setCourseInstructorId(courseData.id_instructor || 'none');
      setCourseCapacity(courseData.capacidad);
      setCourseDepartment(courseData.departamento || '');
      setCourseClassId(courseData.id_clase || '');
      setCourseSyllabusUrl(courseData.url_plan_estudios || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar el curso');
      toast({
        title: "Error",
        description: "No se pudo cargar el curso",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  }, [id, getCourseById, toast]);

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    if (course) {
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
    }
  };

  const handleSave = async () => {
    if (!course) return;
    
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
      const updateData = {
        codigo: courseCode,
        nombre: courseName,
        descripcion: courseDescription || undefined,
        horario: courseSchedule || undefined,
        instructor: courseInstructor || undefined,
        id_instructor: courseInstructorId === 'none' ? undefined : courseInstructorId || undefined,
        capacidad: courseCapacity,
        departamento: courseDepartment || undefined,
        url_plan_estudios: courseSyllabusUrl || undefined,
        id_clase: courseClassId || undefined,
      };

      await updateCourse(course.id, updateData);
      
      setCourse(prev => prev ? { 
        ...prev, 
        codigo: courseCode,
        nombre: courseName,
        descripcion: courseDescription || null,
        horario: courseSchedule || null,
        instructor: courseInstructor || null,
        id_instructor: courseInstructorId === 'none' ? null : courseInstructorId || null,
        capacidad: courseCapacity,
        departamento: courseDepartment || null,
        url_plan_estudios: courseSyllabusUrl || null,
        id_clase: courseClassId || null,
      } : null);
      
      toast({
        title: "Curso Actualizado",
        description: "El curso ha sido actualizado exitosamente.",
      });
      
      setIsEditing(false);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo actualizar el curso",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!course) return;
    
    setIsDeleting(true);
    try {
      await deleteCourse(course.id);
      toast({
        title: "Curso Eliminado",
        description: "El curso ha sido eliminado exitosamente.",
      });
      router.push('/admin/courses');
    } catch (error) {
      toast({
        title: "Error al Eliminar",
        description: error instanceof Error ? error.message : "No se pudo eliminar el curso",
        variant: "destructive"
      });
    } finally {
      setIsDeleting(false);
      setShowDeleteDialog(false);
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

  if (loading) {
    return (
      <div className="space-y-6">
        <PageTitle title="Cargando..." subtitle="Obteniendo información del curso" icon={BookOpenText} />
        <div className="flex items-center justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="space-y-6">
        <PageTitle title="Error" subtitle="No se pudo cargar el curso" icon={BookOpenText}>
          <Button variant="outline" asChild>
            <Link href="/admin/courses">
              <ChevronLeft className="mr-2 h-4 w-4" />
              Volver a Cursos
            </Link>
          </Button>
        </PageTitle>
        <Card>
          <CardContent className="p-6">
            <p className="text-destructive">Error: {error || 'Curso no encontrado'}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageTitle title={course.nombre} subtitle={`Código del Curso: ${course.codigo}`} icon={BookOpenText}>
        <Button variant="outline" asChild>
          <Link href="/admin/courses">
            <ChevronLeft className="mr-2 h-4 w-4" />
            Volver a Cursos
          </Link>
        </Button>
        {!isEditing ? (
          <>
            <Button variant="outline" onClick={handleEdit}>
              <Edit className="mr-2 h-4 w-4" /> Editar Curso
            </Button>
            <Button variant="destructive" onClick={() => setShowDeleteDialog(true)}>
              <Trash2 className="mr-2 h-4 w-4" /> Eliminar
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={handleCancelEdit}>
              <X className="mr-2 h-4 w-4" /> Cancelar
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isSaving ? "Guardando..." : "Guardar Cambios"}
            </Button>
          </>
        )}
      </PageTitle>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1 flex flex-col gap-6">
            <Card className="shadow-lg">
                <CardHeader>
                    <CardTitle>Información Principal</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  {isEditing ? (
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="editCourseCode">Código del Curso *</Label>
                        <Input 
                          id="editCourseCode"
                          value={courseCode} 
                          onChange={e => setCourseCode(e.target.value)} 
                          required 
                        />
                      </div>
                      <div>
                        <Label htmlFor="editCourseName">Nombre del Curso *</Label>
                        <Input 
                          id="editCourseName"
                          value={courseName} 
                          onChange={e => setCourseName(e.target.value)} 
                          required 
                        />
                      </div>
                      <div>
                        <Label htmlFor="editCourseDescription">Descripción</Label>
                        <Textarea 
                          id="editCourseDescription"
                          value={courseDescription} 
                          onChange={e => setCourseDescription(e.target.value)} 
                          rows={3}
                        />
                      </div>
                      <div>
                        <Label htmlFor="editCourseSchedule">Horario</Label>
                        <Input 
                          id="editCourseSchedule"
                          value={courseSchedule} 
                          onChange={e => setCourseSchedule(e.target.value)} 
                        />
                      </div>
                      <div>
                        <Label htmlFor="editCourseCapacity">Capacidad *</Label>
                        <Input 
                          id="editCourseCapacity"
                          type="number" 
                          value={courseCapacity} 
                          onChange={e => setCourseCapacity(parseInt(e.target.value) || 0)} 
                          required 
                          min="1"
                        />
                      </div>
                      <div>
                        <Label htmlFor="editCourseDepartment">Departamento</Label>
                        <Input 
                          id="editCourseDepartment"
                          value={courseDepartment} 
                          onChange={e => setCourseDepartment(e.target.value)} 
                        />
                      </div>
                      <div>
                        <Label htmlFor="editCourseClassId">Nivel/Clase</Label>
                        <Input 
                          id="editCourseClassId"
                          value={courseClassId} 
                          onChange={e => setCourseClassId(e.target.value)} 
                          placeholder="Ej: 5-sec, 1-pri"
                        />
                      </div>
                      <div>
                        <Label htmlFor="editCourseInstructor">Instructor</Label>
                        <Input 
                          id="editCourseInstructor"
                          value={courseInstructor} 
                          onChange={e => setCourseInstructor(e.target.value)} 
                        />
                      </div>
                      <div>
                        <Label htmlFor="editCourseInstructorId">ID del Instructor</Label>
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
                      <div>
                        <Label htmlFor="editCourseSyllabusUrl">URL del Plan de Estudios</Label>
                        <Input 
                          id="editCourseSyllabusUrl"
                          value={courseSyllabusUrl} 
                          onChange={e => setCourseSyllabusUrl(e.target.value)} 
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-muted-foreground">{course.descripcion || 'Sin descripción'}</p>
                      <Separator />
                      <div className="flex items-center gap-3">
                          <School className="h-5 w-5 text-primary"/>
                          <span className="font-medium">Nivel:</span>
                          <Badge variant="secondary" className={levelBadgeColor(course.id_clase ?? null)}>
                            {getLevelDisplay(course.id_clase ?? null)}
                          </Badge>
                      </div>
                      <div className="flex items-center gap-3">
                          <UserCircle className="h-5 w-5 text-primary"/>
                          <span className="font-medium">Instructor:</span>
                          <span>{course.instructor || 'Por asignar'}</span>
                      </div>
                      <div className="flex items-center gap-3">
                          <BookOpenText className="h-5 w-5 text-primary"/>
                          <span className="font-medium">Departamento:</span>
                          <span>{course.departamento || 'No asignado'}</span>
                      </div>
                      <div className="flex items-center gap-3">
                          <Clock className="h-5 w-5 text-primary"/>
                          <span className="font-medium">Horario:</span>
                          <span>{course.horario || 'No asignado'}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Users className="h-5 w-5 text-primary"/>
                        <span className="font-medium">Capacidad:</span>
                        <span>{course.cantidad_estudiantes_matriculados}/{course.capacidad}</span>
                      </div>
                      {course.url_plan_estudios && (
                        <div className="flex items-center gap-3">
                          <BarChart className="h-5 w-5 text-primary"/>
                          <span className="font-medium">Plan de Estudios:</span>
                          <a 
                            href={course.url_plan_estudios} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                          >
                            Ver documento
                          </a>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
            </Card>
        </div>

        <Card className="lg:col-span-2 shadow-lg">
          <CardHeader>
            <div className="flex items-center gap-2">
                <ListOrdered className="h-5 w-5 text-muted-foreground" />
                <CardTitle>
                  Estudiantes Inscritos ({enrolledStudents.length})
                  {studentsLoading && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
                </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {studentsError ? (
              <div className="text-center p-10 text-destructive">
                <p>Error al cargar estudiantes: {studentsError}</p>
              </div>
            ) : studentsLoading ? (
              <div className="text-center p-10">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
                <p>Cargando estudiantes...</p>
              </div>
            ) : (
              <>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Nombre</TableHead>
                            <TableHead>ID de Estudiante</TableHead>
                            <TableHead>Nivel</TableHead>
                            <TableHead>Progreso</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {enrolledStudents.map((student: EnrolledStudent) => (
                            <TableRow key={student.id_estudiante}>
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <Avatar className="h-9 w-9">
                                            <AvatarImage src={student.url_avatar || ''} alt={student.nombre} />
                                            <AvatarFallback>{student.nombre.substring(0, 2)}</AvatarFallback>
                                        </Avatar>
                                        <Link href={`/admin/students/${student.id_estudiante}`} className="font-medium text-foreground hover:underline">
                                            {student.nombre}
                                        </Link>
                                    </div>
                                </TableCell>
                                <TableCell className="text-muted-foreground">{student.id_estudiante}</TableCell>
                                <TableCell>
                                  <Badge variant="outline">
                                    {student.nivel} {student.grado}º
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <div className="w-16 bg-muted rounded-full h-2">
                                      <div 
                                        className="bg-primary h-2 rounded-full" 
                                        style={{ width: `${student.progreso || 0}%` }}
                                      />
                                    </div>
                                    <span className="text-sm text-muted-foreground">
                                      {student.progreso || 0}%
                                    </span>
                                  </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
                {enrolledStudents.length === 0 && (
                    <div className="text-center p-10 text-muted-foreground">
                        <Users className="h-10 w-10 mx-auto mb-2" />
                        <p>No hay estudiantes inscritos en este curso.</p>
                    </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar Eliminación</DialogTitle>
            <DialogDescription>
              ¿Está seguro de que desea eliminar el curso "{course.nombre}"? Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
              {isDeleting ? "Eliminando..." : "Eliminar Curso"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

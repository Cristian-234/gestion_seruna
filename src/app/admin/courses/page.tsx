
'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Users,
  Filter,
  UserPlus,
  UserMinus,
  Search as SearchIcon,
  Edit,
  Trash2,
  FileText,
  ListOrdered,
  MessageSquare,
  Send,
  Camera,
  ChevronRight,
  Loader2,
  User,
  BookOpenText,
  PlusCircle,
  Clock,
  Trash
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { PageTitle } from "@/components/common/PageTitle";
import type { Course, CreateCourseData } from '@/hooks/useCourses';
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useCourses } from "@/hooks/useCourses";
import { useTeachers } from '@/hooks/useTeachers';
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';


const primaryGrades = Array.from({ length: 6 }, (_, i) => String(i + 1));
const secondaryGrades = Array.from({ length: 5 }, (_, i) => String(i + 1));

export default function CoursesPage() {
  const { courses, loading, error, fetchCourses, createCourse, updateCourse, deleteCourse } = useCourses();
  const { teachers } = useTeachers();
  const [searchTerm, setSearchTerm] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [currentCourse, setCurrentCourse] = useState<Course | null>(null);

  // Form fields
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [courseDescription, setCourseDescription] = useState("");
  const [schedule, setSchedule] = useState<ScheduleEntry[]>([]);
  const [courseInstructorId, setCourseInstructorId] = useState("");
  const [courseCapacity, setCourseCapacity] = useState(30);
  const [courseDepartment, setCourseDepartment] = useState("");
  const [courseLevel, setCourseLevel] = useState<'Primaria' | 'Secundaria' | ''>('');
  const [courseGrade, setCourseGrade] = useState('');
  const [courseSection, setCourseSection] = useState('');
  const [courseSyllabusUrl, setCourseSyllabusUrl] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { toast } = useToast();
  
  type ScheduleEntry = {
    day: string;
    startTime: string;
    endTime: string;
  };

  const searchFilteredCourses = useMemo(() => {
    return courses.filter(course =>
      (course.nombre || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (course.codigo || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [courses, searchTerm]);

  const primaryCourses = useMemo(() => searchFilteredCourses.filter(c => c.nivel === 'Primaria'), [searchFilteredCourses]);
  const secondaryCourses = useMemo(() => searchFilteredCourses.filter(c => c.nivel === 'Secundaria'), [searchFilteredCourses]);
  
  const availableDepartments = useMemo(() => {
    const departments = courses
      .map(course => course.departamento)
      .filter((value, index, self): value is string => value !== null && value !== '' && self.indexOf(value) === index);
    return Array.from(new Set(departments));
  }, [courses]);


  const resetForm = () => {
    setCourseCode('');
    setCourseName('');
    setCourseDescription('');
    setSchedule([]);
    setCourseInstructorId('');
    setCourseCapacity(30);
    setCourseDepartment('');
    setCourseLevel('');
    setCourseGrade('');
    setCourseSection('');
    setCourseSyllabusUrl('');
  };

  const handleOpenModal = (mode: 'add' | 'edit', course?: Course) => {
    setModalMode(mode);
    resetForm();
    if (mode === 'edit' && course) {
      setCurrentCourse(course);
      setCourseCode(course.codigo);
      setCourseName(course.nombre);
      setCourseDescription(course.descripcion || '');
      setCourseInstructorId(course.id_instructor || 'none');
      setCourseCapacity(course.capacidad);
      setCourseDepartment(course.departamento || 'none');
      setCourseLevel(course.nivel || '');
      setCourseGrade(course.grado?.toString() || '');
      setCourseSection(course.seccion || '');
      setCourseSyllabusUrl(course.url_plan_estudios || '');
      try {
        if(course.horario) {
          const entries = course.horario.split(',').map(s => s.trim()).filter(Boolean);
          const parsedSchedule = entries.map(entry => {
            const parts = entry.split(' ');
            if (parts.length < 2) return null;
            const day = parts[0];
            const timeRange = parts[1].split('-');
            if (timeRange.length < 2) return null;
            return { day, startTime: timeRange[0], endTime: timeRange[1] };
          }).filter((item): item is ScheduleEntry => item !== null);
          setSchedule(parsedSchedule);
        }
      } catch (e) {
        console.error("Could not parse schedule string", e);
        setSchedule([]);
      }
    } else {
      setCurrentCourse(null);
    }
    setIsModalOpen(true);
  };
  
  const handleAddScheduleEntry = () => {
    setSchedule(prev => [...prev, { day: 'Lunes', startTime: '08:00', endTime: '09:00' }]);
  };
  
  const handleScheduleChange = (index: number, field: keyof ScheduleEntry, value: string) => {
    setSchedule(prev => {
      const newSchedule = [...prev];
      newSchedule[index] = { ...newSchedule[index], [field]: value };
      return newSchedule;
    });
  };
  
  const handleRemoveScheduleEntry = (index: number) => {
    setSchedule(prev => prev.filter((_, i) => i !== index));
  };


  const handleCloseModal = () => {
    setIsModalOpen(false);
    setCurrentCourse(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim() || !courseName.trim() || courseCapacity <= 0 || !courseLevel || !courseGrade) {
      toast({
        title: "Campos incompletos",
        description: "Código, nombre, capacidad, nivel y grado son obligatorios.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      const instructor = teachers.find(t => t.id === courseInstructorId);
      
      const courseData: CreateCourseData = {
        codigo: courseCode,
        nombre: courseName,
        descripcion: courseDescription || undefined,
        horario: schedule.map(s => `${s.day} ${s.startTime}-${s.endTime}`).join(', '),
        instructor: instructor ? `${instructor.primer_nombre} ${instructor.apellido}` : undefined,
        id_instructor: courseInstructorId === 'none' ? undefined : courseInstructorId || undefined,
        cantidad_estudiantes_matriculados: currentCourse?.cantidad_estudiantes_matriculados ?? 0,
        capacidad: courseCapacity,
        departamento: courseDepartment === 'none' ? undefined : courseDepartment || undefined,
        url_plan_estudios: courseSyllabusUrl || undefined,
        nivel: courseLevel as 'Primaria' | 'Secundaria',
        grado: parseInt(courseGrade),
        seccion: courseSection
      };

      if (modalMode === 'add') {
        await createCourse(courseData);
        toast({ title: "Curso Agregado", description: `El curso "${courseName}" ha sido creado exitosamente.` });
      } else if (currentCourse) {
        await updateCourse(currentCourse.id, courseData);
        toast({ title: "Curso Actualizado", description: `El curso "${courseName}" ha sido actualizado exitosamente.` });
      }

      await fetchCourses();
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
    if (!confirm(`¿Estás seguro de que quieres eliminar el curso "${course.nombre}"?`)) return;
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

  const levelBadgeColor = (level: string | null | undefined) => {
    if (!level) return 'bg-muted text-muted-foreground';
    if (level.toLowerCase() === 'primaria') return 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300';
    if (level.toLowerCase() === 'secundaria') return 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300';
    return 'bg-muted text-muted-foreground';
  };
  
  const renderCoursesTableBody = (coursesToRender: Course[], emptyMessage: string) => {
    return (
      <TableBody>
        {loading ? (
          <TableRow><TableCell colSpan={7} className="text-center h-24"><Loader2 className="h-6 w-6 animate-spin mx-auto"/></TableCell></TableRow>
        ) : coursesToRender.length > 0 ? (
          coursesToRender.map((course) => (
            <TableRow key={course.id} className="hover:bg-muted/50 transition-colors">
              <TableCell className="font-medium text-primary">{course.codigo}</TableCell>
              <TableCell>
                <Link href={`/admin/courses/${course.id}`} className="font-medium text-foreground hover:underline">
                  {course.nombre}
                </Link>
              </TableCell>
              <TableCell>
                <Badge variant="secondary" className={levelBadgeColor(course.nivel)}>
                  {course.nivel || 'No asignado'}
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
          ))
        ) : (
            <TableRow>
                <TableCell colSpan={7} className="text-center h-24">
                  {emptyMessage}
                </TableCell>
            </TableRow>
        )}
      </TableBody>
    );
  };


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
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <CardTitle>Cursos Disponibles</CardTitle>
              <div className="relative w-full sm:w-auto">
                <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Buscar cursos..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 w-full sm:w-[300px]"
                />
              </div>
            </div>
            <CardDescription className="mt-2">
                Administra todos los cursos del sistema educativo.
            </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Tabs defaultValue="todos" className="w-full">
            <div className="px-6">
              <TabsList className="grid w-full grid-cols-3 mx-auto max-w-sm mb-4">
                <TabsTrigger value="todos">Todos</TabsTrigger>
                <TabsTrigger value="primaria">Primaria</TabsTrigger>
                <TabsTrigger value="secundaria">Secundaria</TabsTrigger>
              </TabsList>
            </div>
            <div className="border-t">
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
                <TabsContent value="todos" asChild>
                  {renderCoursesTableBody(searchFilteredCourses, searchTerm ? 'No se encontraron cursos que coincidan con la búsqueda.' : 'No hay cursos registrados.')}
                </TabsContent>
                <TabsContent value="primaria" asChild>
                  {renderCoursesTableBody(primaryCourses, searchTerm ? 'No se encontraron cursos de primaria.' : 'No hay cursos de primaria registrados.')}
                </TabsContent>
                <TabsContent value="secundaria" asChild>
                  {renderCoursesTableBody(secondaryCourses, searchTerm ? 'No se encontraron cursos de secundaria.' : 'No hay cursos de secundaria registrados.')}
                </TabsContent>
              </Table>
            </div>
          </Tabs>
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
          <form onSubmit={handleSubmit} className="space-y-4 max-h-[70vh] overflow-y-auto px-1 pt-2">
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
            
            <div className="space-y-4 border p-4 rounded-md">
                <Label className="font-semibold flex items-center gap-2"><Clock className="h-4 w-4"/> Horarios</Label>
                {schedule.map((entry, index) => (
                    <div key={index} className="grid grid-cols-4 gap-2 items-center">
                        <Select value={entry.day} onValueChange={(value) => handleScheduleChange(index, 'day', value)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Lunes">Lunes</SelectItem>
                                <SelectItem value="Martes">Martes</SelectItem>
                                <SelectItem value="Miércoles">Miércoles</SelectItem>
                                <SelectItem value="Jueves">Jueves</SelectItem>
                                <SelectItem value="Viernes">Viernes</SelectItem>
                                <SelectItem value="Sábado">Sábado</SelectItem>
                            </SelectContent>
                        </Select>
                        <Input type="time" value={entry.startTime} onChange={(e) => handleScheduleChange(index, 'startTime', e.target.value)} />
                        <Input type="time" value={entry.endTime} onChange={(e) => handleScheduleChange(index, 'endTime', e.target.value)} />
                        <Button type="button" variant="destructive" size="icon" onClick={() => handleRemoveScheduleEntry(index)}>
                            <Trash className="h-4 w-4" />
                        </Button>
                    </div>
                ))}
                <Button type="button" variant="outline" onClick={handleAddScheduleEntry}>Agregar Horario</Button>
            </div>
            
            <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="courseLevel">Nivel *</Label>
                  <Select value={courseLevel} onValueChange={(value) => {
                    setCourseLevel(value as 'Primaria' | 'Secundaria');
                    setCourseGrade(''); // Reset grade on level change
                  }} required>
                    <SelectTrigger><SelectValue placeholder="Seleccionar Nivel"/></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Primaria">Primaria</SelectItem>
                      <SelectItem value="Secundaria">Secundaria</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="courseGrade">Grado *</Label>
                  <Select value={courseGrade} onValueChange={setCourseGrade} disabled={!courseLevel} required>
                    <SelectTrigger><SelectValue placeholder="Seleccionar Grado"/></SelectTrigger>
                    <SelectContent>
                      {courseLevel === 'Primaria' && primaryGrades.map(g => <SelectItem key={g} value={g}>{g}º</SelectItem>)}
                      {courseLevel === 'Secundaria' && secondaryGrades.map(g => <SelectItem key={g} value={g}>{g}º</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="courseSection">Sección *</Label>
                  <Select value={courseSection} onValueChange={setCourseSection} required>
                    <SelectTrigger><SelectValue placeholder="Sección"/></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="A">A</SelectItem>
                      <SelectItem value="B">B</SelectItem>
                      <SelectItem value="C">C</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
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

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="courseInstructorId">Instructor</Label>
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
                        Cargando...
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="courseDepartment">Departamento</Label>
                 <Select value={courseDepartment} onValueChange={setCourseDepartment}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar departamento" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin departamento</SelectItem>
                    {availableDepartments.map((dept) => (
                      <SelectItem key={dept} value={dept}>
                        {dept}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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

            <DialogFooter className="pt-4 border-t">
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

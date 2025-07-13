
'use client';

import { useState, useMemo, useEffect } from "react";
import { PageTitle } from "@/components/common/PageTitle";
import { 
  NotebookText, 
  Search, 
  Award,
  Loader2,
  PlusCircle,
  Database,
  Save,
  Edit,
  Trash2
} from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

interface TeacherCourse {
    id: string;
    nombre: string;
    nivel: 'Primaria' | 'Secundaria';
    grado: number;
    seccion?: string;
}

interface Task {
  id: string;
  id_curso: string;
  titulo: string;
  descripcion: string;
  fecha_entrega: string;
  estado: string;
  fecha_publicacion: string;
}

const primaryGrades = [
  { value: '1', label: '1º de Primaria' },
  { value: '2', label: '2º de Primaria' },
  { value: '3', label: '3º de Primaria' },
  { value: '4', label: '4º de Primaria' },
  { value: '5', label: '5º de Primaria' },
  { value: '6', label: '6º de Primaria' },
];

const secondaryGrades = [
  { value: '1', label: '1º de Secundaria' },
  { value: '2', label: '2º de Secundaria' },
  { value: '3', label: '3º de Secundaria' },
  { value: '4', label: '4º de Secundaria' },
  { value: '5', label: '5º de Secundaria' },
];

export default function TeacherGradesPage() {
  const { toast } = useToast();
  const { usuario } = useAuth();
  
  const [teacherCourses, setTeacherCourses] = useState<TeacherCourse[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  const [selectedCourse, setSelectedCourse] = useState('');
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [currentTask, setCurrentTask] = useState<Task | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');


  // Fetch teacher's courses on component mount
  useEffect(() => {
    async function fetchTeacherCourses(teacherId: string) {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/maestros/${teacherId}/cursos`);
        if (response.ok) {
          const data = await response.json();
          setTeacherCourses(data);
        } else {
            setTeacherCourses([]);
        }
      } catch (error) {
        console.error("Error fetching teacher courses:", error);
        toast({ title: "Error", description: "No se pudieron cargar los cursos.", variant: "destructive" });
      } finally {
        setIsLoading(false);
      }
    }

    if (usuario?.identificador) {
      fetchTeacherCourses(usuario.identificador);
    } else {
      setIsLoading(false);
    }
  }, [usuario, toast]);

  const fetchTasks = async (courseId: string) => {
    if (!courseId) return;
    setIsSearching(true);
    setTasks([]);
    try {
      const response = await fetch(`/api/maestros/tareas?courseId=${courseId}`);
      if (!response.ok) {
        throw new Error('Error al cargar las tareas');
      }
      const data = await response.json();
      setTasks(data);
    } catch (error) {
      console.error(error);
      toast({ title: "Error", description: (error as Error).message, variant: "destructive" });
      setTasks([]);
    } finally {
      setIsSearching(false);
    }
  };
  
  // Fetch tasks when selectedCourse changes
  useEffect(() => {
      if(selectedCourse) {
          fetchTasks(selectedCourse);
      }
  }, [selectedCourse]);
  
  const handleOpenModal = (mode: 'add' | 'edit', task: Task | null) => {
    setModalMode(mode);
    if (mode === 'edit' && task) {
        setCurrentTask(task);
        setTitle(task.titulo);
        setDescription(task.descripcion);
        setDueDate(format(new Date(task.fecha_entrega), 'yyyy-MM-dd'));
    } else {
        setCurrentTask(null);
        setTitle('');
        setDescription('');
        setDueDate('');
    }
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedCourse) {
        toast({ title: "Curso no seleccionado", description: "Debe seleccionar un curso para crear una tarea.", variant: "destructive"});
        return;
    }
    setIsSubmitting(true);

    const taskData = {
      id: modalMode === 'edit' ? currentTask?.id : undefined,
      id_curso: selectedCourse,
      titulo: title,
      descripcion: description,
      fecha_entrega: dueDate
    };

    try {
        const response = await fetch('/api/maestros/tareas', {
            method: modalMode === 'add' ? 'POST' : 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(taskData)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'No se pudo guardar la tarea');
        }

        toast({
            title: `Tarea ${modalMode === 'add' ? 'Creada' : 'Actualizada'}`,
            description: "La tarea se ha guardado exitosamente.",
            variant: "success"
        });

        setIsModalOpen(false);
        fetchTasks(selectedCourse);

    } catch (error) {
        toast({ title: "Error", description: (error as Error).message, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const handleDeleteTask = async (taskId: string) => {
    if (!confirm('¿Estás seguro de que quieres eliminar esta tarea? Esta acción no se puede deshacer.')) return;
    
    try {
        const response = await fetch('/api/maestros/tareas', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: taskId })
        });
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'No se pudo eliminar la tarea');
        }
        toast({ title: "Tarea Eliminada", description: "La tarea ha sido eliminada.", variant: "success" });
        fetchTasks(selectedCourse);
    } catch (error) {
        toast({ title: "Error al Eliminar", description: (error as Error).message, variant: "destructive" });
    }
  };

  return (
    <>
      <div className="space-y-6">
        <PageTitle title="Tareas y Calificaciones" icon={NotebookText} />
        
        <Card className="shadow-lg animate-fade-in">
            <CardHeader>
                <CardTitle>Seleccionar Curso</CardTitle>
                <CardDescription>Elija un curso para gestionar sus tareas y calificaciones.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="grid gap-2">
                        <Label htmlFor="course">Curso</Label>
                        <Select value={selectedCourse} onValueChange={setSelectedCourse} disabled={isLoading}>
                            <SelectTrigger id="course">
                                <SelectValue placeholder={isLoading ? "Cargando cursos..." : "Seleccionar un curso"} />
                            </SelectTrigger>
                            <SelectContent>
                                {teacherCourses.map(course => (
                                    <SelectItem key={course.id} value={course.id}>{course.nombre} ({course.nivel} {course.grado}º)</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            </CardContent>
        </Card>
        
        <div className="space-y-4 pt-4 animate-fade-in" style={{ animationDelay: '200ms' }}>
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold">Tareas del Curso</h2>
                <Button onClick={() => handleOpenModal('add', null)} disabled={!selectedCourse}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Crear Tarea
                </Button>
            </div>
            <Separator />
          {isSearching ? (
             <div className="flex justify-center items-center py-10">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
             </div>
          ) : tasks.length > 0 ? (
            tasks.map((task) => (
              <Card key={task.id} className="bg-card shadow-sm w-full mx-auto overflow-hidden">
                <CardContent className="p-4 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                  <div className="flex-grow">
                    <h3 className="font-bold text-lg text-foreground">{task.titulo}</h3>
                    <p className="text-sm text-muted-foreground">
                      Vence: {format(new Date(task.fecha_entrega), "dd 'de' MMMM, yyyy", { locale: es })}
                    </p>
                    <p className="text-sm font-semibold text-green-600 dark:text-green-400">
                      Estado: {task.estado}
                    </p>
                  </div>
                  <div className="flex items-center sm:border-l sm:pl-4 sm:ml-4 border-t sm:border-t-0 pt-4 sm:pt-0 mt-4 sm:mt-0">
                    <Button variant="outline" size="sm" className="mr-2" onClick={() => toast({description: 'Funcionalidad de calificar próximamente'})}>
                      <Award className="mr-2 h-4 w-4"/>Calificar
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-green-600 hover:text-green-700" onClick={() => handleOpenModal('edit', task)}>
                      <Edit className="h-5 w-5"/>
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive/80" onClick={() => handleDeleteTask(task.id)}>
                      <Trash2 className="h-5 w-5"/>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
             <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="p-4 bg-accent/20 rounded-full mb-4">
                  <Database className="h-12 w-12 text-accent" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">Sin Tareas</h3>
                <p className="text-sm text-muted-foreground">
                    {selectedCourse ? 'No se encontraron tareas para este curso. ¡Crea una!' : 'Por favor, seleccione un curso para ver sus tareas.'}
                </p>
              </div>
          )}
        </div>
      </div>

       <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-md" onInteractOutside={(e) => { if (isSubmitting) e.preventDefault(); }}>
          <DialogHeader>
            <DialogTitle>{modalMode === 'add' ? 'Crear Nueva Tarea' : 'Editar Tarea'}</DialogTitle>
            <DialogDescription>
                Complete los detalles para {modalMode === 'add' ? 'crear una nueva' : 'editar la'} tarea.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleFormSubmit}>
            <div className="space-y-4 py-4">
                <div className="grid gap-2">
                    <Label htmlFor="title-edit">Título</Label>
                    <Input id="title-edit" value={title} onChange={e => setTitle(e.target.value)} required disabled={isSubmitting} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="description-edit">Descripción</Label>
                    <Textarea id="description-edit" value={description} onChange={e => setDescription(e.target.value)} required disabled={isSubmitting} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="due-date-edit">Fecha de Entrega</Label>
                    <Input id="due-date-edit" type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} required disabled={isSubmitting} />
                </div>
            </div>
            <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>Cancelar</Button>
                <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : (modalMode === 'add' ? <PlusCircle className="mr-2 h-4 w-4" /> : <Save className="mr-2 h-4 w-4" />) }
                {isSubmitting ? 'Guardando...' : (modalMode === 'add' ? 'Crear Tarea' : 'Guardar Cambios')}
                </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

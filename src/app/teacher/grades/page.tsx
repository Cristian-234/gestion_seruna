'use client';

import { useState, useMemo, useEffect } from "react";
import { PageTitle } from "@/components/common/PageTitle";
import { 
  NotebookText, 
  UploadCloud, 
  Search, 
  Eye, 
  Download, 
  Edit, 
  Trash2,
  Loader2,
  PlusCircle,
  Database,
  Save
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
          if (data.length > 0) {
            setSelectedCourse(data[0].id);
            // Fetch tasks for the first course by default
            fetchTasks(data[0].id);
          }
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

  const handleSearch = () => {
    if (selectedCourse) {
      fetchTasks(selectedCourse);
    } else {
      toast({ title: "Seleccione un curso", description: "Por favor, elija un curso para ver las tareas.", variant: "info"});
    }
  };
  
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
    // Simple confirmation for now. A better UX would use a confirmation dialog.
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
        <div className="flex justify-between items-center animate-fade-in">
          <PageTitle title="Tareas y Calificaciones" icon={NotebookText} />
          <Button onClick={() => handleOpenModal('add', null)} disabled={!selectedCourse}>
            <PlusCircle className="mr-2 h-4 w-4" />
            Crear Tarea
          </Button>
        </div>
        
        <Separator />

        <div className="space-y-6 animate-fade-in" style={{ animationDelay: '200ms' }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
             <div className="grid gap-2 md:col-span-3">
              <Label htmlFor="course">Curso</Label>
              <Select value={selectedCourse} onValueChange={setSelectedCourse} disabled={isLoading}>
                  <SelectTrigger id="course">
                      <SelectValue placeholder={isLoading ? "Cargando cursos..." : "Seleccionar Curso"}/>
                  </SelectTrigger>
                  <SelectContent>
                      {teacherCourses.map((course) => (
                          <SelectItem key={course.id} value={course.id}>{course.nombre} ({course.nivel} {course.grado}º)</SelectItem>
                      ))}
                  </SelectContent>
              </Select>
            </div>
            <Button onClick={handleSearch} disabled={isSearching || !selectedCourse}>
              {isSearching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
              Encontrar
            </Button>
          </div>

          <Separator />
          
          <div className="space-y-4">
          {isSearching ? (
             <div className="flex justify-center items-center py-10">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
             </div>
          ) : tasks.length > 0 ? (
            tasks.map((task) => (
              <Card key={task.id} className="bg-card shadow-sm w-full max-w-2xl mx-auto overflow-hidden">
                <CardHeader className="p-4 pb-2">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-lg">{task.titulo}</CardTitle>
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${task.estado === 'Calificado' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                      {task.estado}
                    </span>
                  </div>
                  <CardDescription>
                    Publicado: {format(new Date(task.fecha_publicacion), "dd 'de' MMMM, yyyy", { locale: es })}
                    <span className="mx-2">|</span>
                    Vence: {format(new Date(task.fecha_entrega), "dd 'de' MMMM, yyyy", { locale: es })}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-0 pb-2">
                  <p className="text-sm text-muted-foreground">{task.descripcion}</p>
                </CardContent>
                <CardFooter className="p-2 flex justify-between items-center border-t bg-muted/30">
                   <Button variant="outline" size="sm">Ver Entregas</Button>
                  <div className="flex items-center">
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-600 hover:text-blue-700" onClick={() => handleOpenModal('edit', task)}>
                      <Edit className="h-4 w-4"/>
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive/80" onClick={() => handleDeleteTask(task.id)}>
                      <Trash2 className="h-4 w-4"/>
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            ))
          ) : (
             <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="p-4 bg-accent/20 rounded-full mb-4">
                  <Database className="h-12 w-12 text-accent" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">Sin Tareas</h3>
                <p className="text-sm text-muted-foreground">No se encontraron tareas para el curso seleccionado, o aún no has creado ninguna.</p>
              </div>
          )}
        </div>
          
          {tasks.length > 5 && (
            <div className="flex justify-end items-center gap-2 pt-4">
                <Button variant="outline" size="sm">anterior</Button>
                <Button variant="default" size="sm">1</Button>
                <Button variant="outline" size="sm">próximo</Button>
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

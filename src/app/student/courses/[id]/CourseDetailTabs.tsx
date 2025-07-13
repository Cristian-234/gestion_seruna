
'use client';

import { useState, useEffect } from 'react';
import {
  BookOpenText,
  UserCircle,
  Clock,
  FileDown,
  UploadCloud,
  CheckCircle2,
  Loader2,
  ListTodo,
  History,
} from 'lucide-react';
import Link from 'next/link';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface CourseDetails {
  id: string;
  nombre: string;
  codigo: string;
  descripcion: string;
  horario: string;
  instructor: string;
  avatar_instructor: string;
  departamento: string;
  url_plan_estudios: string;
}

interface Assignment {
    id_tarea: string;
    titulo: string;
    descripcion: string;
    fecha_entrega: string;
    estado_tarea: 'Pendiente' | 'Entregado' | 'Calificado';
    nombre_curso: string;
    estado_entrega: 'Entregado' | 'Calificado' | 'Observado' | null;
    fecha_entregada: string | null;
    archivo_url: string | null;
    calificacion: number | null;
    comentario_docente: string | null;
}

interface CourseAnnouncement {
  id: string;
  titulo: string;
  contenido: string;
  fecha: string;
}

interface CourseDetailTabsProps {
    courseDetails: CourseDetails;
    announcements: CourseAnnouncement[];
    studentId: string;
}

export function CourseDetailTabs({ courseDetails, announcements, studentId }: CourseDetailTabsProps) {
  const { toast } = useToast();
  const [pendingAssignments, setPendingAssignments] = useState<Assignment[]>([]);
  const [submittedAssignments, setSubmittedAssignments] = useState<Assignment[]>([]);
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(true);
  const [fileName, setFileName] = useState('Ningún archivo seleccionado');
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);

  async function fetchAssignments() {
    try {
      setIsLoadingAssignments(true);
      const response = await fetch(`/api/estudiantes/${studentId}/tareas`);
      if (!response.ok) {
        throw new Error('No se pudieron cargar las tareas.');
      }
      const data = await response.json();
      
      const courseTasks = {
          pendientes: data.pendientes.filter((t: Assignment) => t.nombre_curso === courseDetails.nombre),
          entregadas: data.entregadas.filter((t: Assignment) => t.nombre_curso === courseDetails.nombre),
      }

      setPendingAssignments(courseTasks.pendientes);
      setSubmittedAssignments(courseTasks.entregadas);
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: "No se pudieron cargar las tareas.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingAssignments(false);
    }
  }

  useEffect(() => {
    if(studentId){
      fetchAssignments();
    }
  }, [courseDetails.nombre, studentId]);
  

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      setFile(event.target.files[0]);
      setFileName(event.target.files[0].name);
    } else {
      setFile(null);
      setFileName('Ningún archivo seleccionado');
    }
  };

  const handleFileUpload = async (taskId: string, taskTitle: string) => {
    if (!file) {
      toast({ title: "Sin archivo", description: "Por favor, seleccione un archivo para subir.", variant: "destructive" });
      return;
    }

    setIsUploading(true);
    
    try {
      // En una aplicación real, aquí subirías el archivo a un servicio de almacenamiento (S3, Firebase Storage, etc.)
      // y obtendrías la URL. Para esta simulación, solo usamos el nombre del archivo.
      const simulatedFileUrl = `/uploads/${studentId}/${file.name}`;

      const response = await fetch('/api/entregas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_tarea: taskId,
          id_estudiante: studentId,
          archivo_url: simulatedFileUrl,
          comentario_estudiante: "Entrega del estudiante."
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al entregar la tarea.');
      }
      
      toast({
        title: "Tarea Subida",
        description: `Tu archivo para "${taskTitle}" ha sido entregado.`,
        variant: "success",
      });
      
      await fetchAssignments(); // Recargar las tareas para reflejar el cambio de estado
      setIsSubmitModalOpen(false);

    } catch (error) {
       toast({
        title: "Error al Entregar",
        description: error instanceof Error ? error.message : "No se pudo entregar la tarea.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      setFileName('Ningún archivo seleccionado');
      setFile(null);
    }
  };
  
  const getStatusBadge = (task: Assignment) => {
    if (task.estado_entrega === 'Calificado') {
      return <Badge variant="secondary" className="bg-green-500/20 text-green-600 border-green-500/30">Calificado</Badge>;
    }
    if (task.estado_entrega === 'Entregado' || task.estado_entrega === 'Observado') {
      return <Badge variant="secondary" className="bg-blue-500/20 text-blue-600 border-blue-500/30">Entregado</Badge>;
    }
    return <Badge variant="destructive">Pendiente</Badge>;
  };

  const AssignmentCard = ({ task, isPending }: { task: Assignment; isPending: boolean }) => (
    <Card key={task.id_tarea} className="bg-muted/30">
        <CardHeader className="pb-4">
            <div className="flex justify-between items-start">
                <div>
                    <CardTitle className="text-lg">{task.titulo}</CardTitle>
                    <CardDescription>
                        Fecha de entrega: {format(new Date(task.fecha_entrega), "dd 'de' MMMM 'de' yyyy", { locale: es })}
                    </CardDescription>
                </div>
                {getStatusBadge(task)}
            </div>
        </CardHeader>
        <CardContent>
            <p className="text-sm text-muted-foreground">{task.descripcion}</p>
             {task.estado_entrega === 'Calificado' && (
                <div className="mt-4 p-3 bg-green-500/10 border border-green-500/20 rounded-md">
                    <h4 className="font-semibold text-green-700 dark:text-green-300">Calificación: {task.calificacion}/20</h4>
                    {task.comentario_docente && <p className="text-xs text-green-600 dark:text-green-400 mt-1">Feedback: {task.comentario_docente}</p>}
                </div>
            )}
            {task.estado_entrega === 'Entregado' && (
                <div className="mt-4 flex items-center gap-2 text-sm text-foreground p-3 bg-blue-500/10 border border-blue-500/20 rounded-md">
                    <CheckCircle2 className="h-5 w-5 text-blue-600" />
                    <span>Entregado: {new Date(task.fecha_entregada!).toLocaleString('es-ES')}</span>
                </div>
            )}
        </CardContent>
        <CardFooter>
            {isPending && (
                <Dialog open={isSubmitModalOpen} onOpenChange={setIsSubmitModalOpen}>
                    <DialogTrigger asChild>
                        <Button>
                            <UploadCloud className="mr-2 h-4 w-4"/>
                            Subir Tarea
                        </Button>
                    </DialogTrigger>
                    <DialogContent onInteractOutside={(e) => { if(isUploading) e.preventDefault(); }}>
                        <DialogHeader>
                            <DialogTitle>Subir: {task.titulo}</DialogTitle>
                        </DialogHeader>
                        <div className="py-4 space-y-4">
                            <p className="text-sm text-muted-foreground">Sube tu archivo para completar la tarea. Formatos aceptados: PDF, DOCX, PNG, JPG.</p>
                            <div className="grid gap-2">
                                <Label htmlFor="task-file">Archivo de la tarea</Label>
                                <div className="flex items-center gap-2">
                                    <Input id="task-file" type="file" className="hidden" onChange={handleFileChange} disabled={isUploading} />
                                    <Button asChild variant="outline" disabled={isUploading}>
                                        <Label htmlFor="task-file" className="cursor-pointer font-normal">Seleccionar archivo</Label>
                                    </Button>
                                    <span className="text-sm text-muted-foreground truncate">{fileName}</span>
                                </div>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" onClick={() => handleFileUpload(task.id_tarea, task.titulo)} disabled={isUploading || fileName === 'Ningún archivo seleccionado'}>
                                {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                                {isUploading ? "Subiendo..." : "Entregar Tarea"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
        </CardFooter>
    </Card>
  );

  return (
    <Tabs defaultValue="info" className="w-full">
        <TabsList className="grid w-full grid-cols-3 sm:max-w-md">
          <TabsTrigger value="info">Información</TabsTrigger>
          <TabsTrigger value="tareas">Tareas y Calificaciones</TabsTrigger>
          <TabsTrigger value="anuncios">Anuncios</TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="mt-6">
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Detalles del Curso</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="text-muted-foreground">{courseDetails.descripcion}</p>
              <Separator />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3">
                      <UserCircle className="h-5 w-5 text-primary"/>
                      <span className="font-medium text-foreground">Instructor:</span>
                      <span>{courseDetails.instructor}</span>
                  </div>
                   <div className="flex items-center gap-3">
                      <Clock className="h-5 w-5 text-primary"/>
                      <span className="font-medium text-foreground">Horario:</span>
                      <span>{courseDetails.horario}</span>
                   </div>
                   <div className="flex items-center gap-3">
                      <BookOpenText className="h-5 w-5 text-primary"/>
                      <span className="font-medium text-foreground">Departamento:</span>
                      <span>{courseDetails.departamento}</span>
                  </div>
              </div>
              {courseDetails.url_plan_estudios && (
                <>
                  <Separator />
                  <div>
                    <h4 className="font-semibold text-foreground mb-3">Plan de Estudio</h4>
                    <Button asChild>
                      <Link href={courseDetails.url_plan_estudios} target="_blank" download>
                        <FileDown className="mr-2 h-4 w-4" />
                        Descargar Plan de Estudio
                      </Link>
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tareas" className="mt-6">
            {isLoadingAssignments ? (
                <div className="flex justify-center items-center py-20">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : (
                <div className="space-y-8">
                    <div>
                        <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 text-foreground">
                            <ListTodo className="h-6 w-6 text-primary"/>
                            Tareas Pendientes
                        </h3>
                        <div className="space-y-4">
                            {pendingAssignments.length > 0 ? (
                                pendingAssignments.map(task => <AssignmentCard key={task.id_tarea} task={task} isPending={true} />)
                            ) : (
                                <p className="text-center text-muted-foreground py-8">¡Felicidades! No tienes tareas pendientes en este curso.</p>
                            )}
                        </div>
                    </div>
                    <Separator />
                    <div>
                        <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 text-foreground">
                            <History className="h-6 w-6 text-primary"/>
                            Historial de Entregas
                        </h3>
                        <div className="space-y-4">
                            {submittedAssignments.length > 0 ? (
                                submittedAssignments.map(task => <AssignmentCard key={task.id_tarea} task={task} isPending={false} />)
                            ) : (
                                <p className="text-center text-muted-foreground py-8">Aún no has entregado ninguna tarea en este curso.</p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </TabsContent>

        <TabsContent value="anuncios" className="mt-6">
          <Card className="shadow-lg">
             <CardHeader>
                <CardTitle>Anuncios del Curso</CardTitle>
                <CardDescription>Anuncios importantes de tu instructor.</CardDescription>
             </CardHeader>
            <CardContent className="space-y-4">
                {announcements.length > 0 ? (
                    announcements.map(announcement => (
                        <div key={announcement.id} className="p-4 border-l-4 border-primary bg-muted/30 rounded-r-lg">
                            <div className="flex justify-between items-center">
                                <h4 className="font-semibold text-foreground">{announcement.titulo}</h4>
                                <span className="text-xs text-muted-foreground">{new Date(announcement.fecha).toLocaleDateString('es-ES')}</span>
                            </div>
                            <p className="text-sm text-muted-foreground mt-2">{announcement.contenido}</p>
                        </div>
                    ))
                ) : (
                    <p className="text-center text-muted-foreground py-8">No hay anuncios para este curso.</p>
                )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
  );
}

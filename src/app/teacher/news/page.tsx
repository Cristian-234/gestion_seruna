

'use client';

import { useState, useMemo, useEffect } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { 
  Newspaper, 
  FileText, 
  Filter, 
  Check,
  ClipboardList,
  Eye,
  Download,
  Edit,
  Trash2,
  Users,
  BookOpenText,
  User,
  Loader2,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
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
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useAuth } from '@/hooks/useAuth';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

interface TeacherCourse {
    id: string;
    nombre: string;
    nivel: 'Primaria' | 'Secundaria';
    grado: number;
    seccion?: string;
}

interface StudentForTeacher {
  id: string;
  nombre: string;
  nivel: string;
  grado: number;
  seccion: string;
}

interface Notice {
  id: string;
  titulo: string;
  contenido: string;
  fecha: string;
  remitente: string;
  tipo: 'Comunicado General' | 'Anuncio de Curso';
  estado?: string;
}

export default function TeacherNewsPage() {
  const { toast } = useToast();
  const { usuario } = useAuth();
  
  // Form state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [importance, setImportance] = useState('normal');
  const [fileName, setFileName] = useState('Ningún archivo seleccionado');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Announcements board state
  const [notices, setNotices] = useState<Notice[]>([]);
  const [isLoadingNotices, setIsLoadingNotices] = useState(true);

  // Targeting state
  const [sendTo, setSendTo] = useState('all');
  const [targetId, setTargetId] = useState('');

  // Data for filters
  const [teacherCourses, setTeacherCourses] = useState<TeacherCourse[]>([]);
  const [studentsOfTeacher, setStudentsOfTeacher] = useState<StudentForTeacher[]>([]);

  // Fetch data for filters
  useEffect(() => {
    async function fetchData(teacherId: string) {
      try {
        const [coursesRes, studentsRes] = await Promise.all([
          fetch(`/api/maestros/${teacherId}/cursos`),
          fetch(`/api/maestros/${teacherId}/estudiantes`),
        ]);
        if (coursesRes.ok) setTeacherCourses(await coursesRes.json());
        if (studentsRes.ok) setStudentsOfTeacher(await studentsRes.json());
      } catch (error) {
        console.error("Error fetching teacher data:", error);
        toast({ title: "Error", description: "No se pudieron cargar los datos del docente.", variant: "destructive" });
      }
    }
    if (usuario?.identificador) {
      fetchData(usuario.identificador);
    }
  }, [usuario, toast]);

  // Fetch notices for the board
  async function fetchNotices() {
    if (!usuario?.identificador) {
      setIsLoadingNotices(false);
      return;
    }
    setIsLoadingNotices(true);
    try {
      const response = await fetch(`/api/maestros/anuncio?teacherId=${usuario.identificador}`);
      if (!response.ok) {
        throw new Error('No se pudieron cargar los anuncios.');
      }
      const data = await response.json();
      setNotices(data);
    } catch (error) {
      toast({ title: "Error", description: (error as Error).message, variant: "destructive" });
      setNotices([]);
    } finally {
      setIsLoadingNotices(false);
    }
  }

  useEffect(() => {
    fetchNotices();
  }, [usuario]);


  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      setFileName(event.target.files[0].name);
    } else {
      setFileName('Ningún archivo seleccionado');
    }
  };

  const handleReset = () => {
    setTitle('');
    setBody('');
    setImportance('normal');
    setFileName('Ningún archivo seleccionado');
    setSendTo('all');
    setTargetId('');
    const form = document.getElementById('create-notice-form') as HTMLFormElement;
    if (form) form.reset();
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!usuario?.identificador) {
      toast({ title: "Error", description: "No se pudo identificar al usuario.", variant: "destructive" });
      return;
    }
    if (sendTo !== 'all' && !targetId) {
      toast({ title: "Falta destinatario", description: "Por favor, seleccione un curso o estudiante específico.", variant: "destructive" });
      return;
    }
    
    setIsSubmitting(true);
    
    const payload = {
      teacherId: usuario.identificador,
      title,
      body,
      sendTo,
      targetId: sendTo === 'all' ? usuario.identificador : targetId,
    };

    try {
      const response = await fetch('/api/maestros/anuncio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "No se pudo enviar el aviso.");
      }

      toast({
        title: "Aviso enviado",
        description: "El nuevo aviso ha sido publicado.",
        variant: "success",
      });
      handleReset();
      await fetchNotices(); // Refresh the announcements board
    } catch (error) {
       toast({
        title: "Error al enviar",
        description: (error as Error).message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const importanceColors: { [key: string]: string } = {
    normal: 'bg-green-500',
    media: 'bg-yellow-500',
    alta: 'bg-red-500',
  };

  return (
    <div className="space-y-6">
      <PageTitle title="Tablón de anuncios" icon={Newspaper} />
      
      <Tabs defaultValue="crear-aviso" className="w-full animate-fade-in">
        <TabsList className="grid w-full grid-cols-2 sm:max-w-xs">
          <TabsTrigger value="crear-aviso">Crear aviso</TabsTrigger>
          <TabsTrigger value="tablon-de-anuncios">Tablón de anuncios</TabsTrigger>
        </TabsList>

        <TabsContent value="crear-aviso" className="mt-6">
          <Card className="shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-muted-foreground" />
                <CardTitle className="text-lg">Crear aviso</CardTitle>
              </div>
              <Button variant="ghost" size="icon">
                <Filter className="h-4 w-4" />
              </Button>
            </CardHeader>
            <Separator />
            <form id="create-notice-form" onSubmit={handleSubmit}>
              <CardContent className="pt-6 space-y-6">
                
                <div className="grid gap-3 p-4 border rounded-lg bg-muted/30">
                  <Label className="font-semibold text-foreground">Enviar a:</Label>
                  <RadioGroup value={sendTo} onValueChange={setSendTo} className="flex flex-col sm:flex-row gap-4" disabled={isSubmitting}>
                      <div className="flex items-center space-x-2">
                          <RadioGroupItem value="all" id="send-to-all" />
                          <Label htmlFor="send-to-all" className="flex items-center gap-2"><Users className="h-4 w-4" /> Todos mis estudiantes</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                          <RadioGroupItem value="class" id="send-to-class" />
                          <Label htmlFor="send-to-class" className="flex items-center gap-2"><BookOpenText className="h-4 w-4" /> Curso específico</Label>
                      </div>
                       <div className="flex items-center space-x-2">
                          <RadioGroupItem value="student" id="send-to-student" />
                          <Label htmlFor="send-to-student" className="flex items-center gap-2"><User className="h-4 w-4" /> Alumno específico</Label>
                      </div>
                  </RadioGroup>

                  {sendTo === 'student' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 animate-fade-in">
                       <div className="grid gap-2 sm:col-span-2">
                            <Label htmlFor="student-select">Seleccionar Estudiante</Label>
                            <Select onValueChange={setTargetId} disabled={isSubmitting}>
                                <SelectTrigger id="student-select">
                                    <SelectValue placeholder="-- Seleccionar Estudiante --" />
                                </SelectTrigger>
                                <SelectContent>
                                    {studentsOfTeacher.map(student => (
                                        <SelectItem key={student.id} value={student.id}>{student.nombre} ({student.nivel} {student.grado}º {student.seccion})</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                  )}

                  {sendTo === 'class' && (
                    <div className="grid grid-cols-1 pt-2 animate-fade-in">
                       <div className="grid gap-2">
                        <Label htmlFor="class-select">Seleccionar Curso</Label>
                        <Select onValueChange={setTargetId} disabled={isSubmitting}>
                          <SelectTrigger id="class-select"><SelectValue placeholder="-- Seleccionar Curso --" /></SelectTrigger>
                          <SelectContent>
                            {teacherCourses.map(course => (
                                <SelectItem key={course.id} value={course.id}>{course.nombre}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="aviso-titulo">Título del aviso</Label>
                  <Input id="aviso-titulo" placeholder="título del aviso" value={title} onChange={(e) => setTitle(e.target.value)} required disabled={isSubmitting} />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="aviso-cuerpo">Cuerpo del aviso</Label>
                  <Textarea id="aviso-cuerpo" placeholder="Escriba el cuerpo del aviso aquí..." value={body} onChange={(e) => setBody(e.target.value)} required disabled={isSubmitting}/>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="aviso-archivo">Cualquier archivo</Label>
                  <div className="flex items-center gap-2">
                    <Input id="aviso-archivo" type="file" className="hidden" onChange={handleFileChange} disabled={isSubmitting} />
                    <Button asChild variant="outline" className="shrink-0" disabled={isSubmitting}>
                      <Label htmlFor="aviso-archivo" className="cursor-pointer font-normal">Seleccionar archivo</Label>
                    </Button>
                    <span className="text-sm text-muted-foreground truncate">{fileName}</span>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label>Importancia</Label>
                  <RadioGroup value={importance} onValueChange={setImportance} className="flex items-center gap-4" disabled={isSubmitting}>
                    <Label htmlFor="importance-green" className="cursor-pointer">
                      <RadioGroupItem value="normal" id="importance-green" className="peer sr-only" />
                      <div className="h-6 w-6 rounded-full bg-green-500 flex items-center justify-center ring-2 ring-transparent peer-data-[state=checked]:ring-primary">
                        {importance === 'normal' && <Check className="h-4 w-4 text-white" />}
                      </div>
                    </Label>
                    <Label htmlFor="importance-yellow" className="cursor-pointer">
                      <RadioGroupItem value="media" id="importance-yellow" className="peer sr-only" />
                      <div className="h-6 w-6 rounded-full bg-yellow-500 flex items-center justify-center ring-2 ring-transparent peer-data-[state=checked]:ring-primary">
                        {importance === 'media' && <Check className="h-4 w-4 text-white" />}
                      </div>
                    </Label>
                    <Label htmlFor="importance-red" className="cursor-pointer">
                      <RadioGroupItem value="alta" id="importance-red" className="peer sr-only" />
                      <div className="h-6 w-6 rounded-full bg-red-500 flex items-center justify-center ring-2 ring-transparent peer-data-[state=checked]:ring-primary">
                        {importance === 'alta' && <Check className="h-4 w-4 text-white" />}
                      </div>
                    </Label>
                  </RadioGroup>
                </div>
              </CardContent>
              <CardFooter className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" type="button" onClick={handleReset} disabled={isSubmitting}>Reiniciar</Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {isSubmitting ? 'Enviando...' : 'Enviar Anuncio'}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </TabsContent>

        <TabsContent value="tablon-de-anuncios" className="mt-6">
           <Card className="shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <div className="flex items-center gap-3">
                <ClipboardList className="h-5 w-5 text-muted-foreground" />
                <CardTitle className="text-lg">Tablón de anuncios</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingNotices ? (
                <div className="flex justify-center items-center py-20">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : notices.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {notices.map((notice) => (
                    <Card key={notice.id} className="flex flex-col justify-between shadow-md hover:shadow-lg transition-shadow bg-muted/20 rounded-lg">
                      <CardHeader className="p-4">
                        <CardTitle className="text-base font-medium text-foreground">{notice.titulo}</CardTitle>
                        <CardDescription className="text-xs">
                          {format(new Date(notice.fecha), "dd 'de' MMMM, yyyy", { locale: es })}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="px-4 pb-4 flex-grow">
                        <p className="text-sm text-foreground font-medium">{notice.contenido}</p>
                      </CardContent>
                      <Separator />
                      <CardFooter className="p-2 flex justify-between items-center">
                        <div className="text-xs text-muted-foreground">{notice.remitente}</div>
                        <div className="flex items-center">
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-green-600 hover:text-green-700"><Edit className="h-4 w-4"/></Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive/80"><Trash2 className="h-4 w-4"/></Button>
                        </div>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              ) : (
                 <div className="text-center py-20 text-muted-foreground">
                    <p>No has publicado ningún anuncio.</p>
                </div>
              )}
            </CardContent>
            {notices.length > 5 && (
              <CardFooter className="flex justify-end items-center gap-2 pt-4 border-t">
                  <Button variant="outline" size="sm">anterior</Button>
                  <Button variant="default" size="sm">1</Button>
                  <Button variant="outline" size="sm">próximo</Button>
              </CardFooter>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

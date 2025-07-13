
'use client';

import { useState, useMemo, useEffect } from "react";
import { PageTitle } from "@/components/common/PageTitle";
import { 
  Award, 
  FileText, 
  Filter, 
  Upload, 
  ChevronRight, 
  List, 
  Save, 
  ArrowLeft,
  Search,
  Database,
  Loader2,
  MessageSquare
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface TeacherCourse {
    id: string;
    nombre: string;
    nivel: 'Primaria' | 'Secundaria';
    grado: number;
}
interface StudentForGrading {
  id: string;
  nombre: string;
  url_avatar: string;
  // We'll store grades in the component state
  grade: string;
  feedback: string;
}

// Componente de diálogo extraído para evitar re-renderizados no deseados.
function UploadDialog({
  open,
  onOpenChange,
  selectedTask,
  setSelectedTask,
  selectedClassInfo,
  setSelectedClassInfo,
  availableClasses,
  selectedSection,
  setSelectedSection,
  availableSections,
  selectedCourse,
  setSelectedCourse,
  availableCourses,
  onContinue
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedTask: string;
  setSelectedTask: (value: string) => void;
  selectedClassInfo: string;
  setSelectedClassInfo: (value: string) => void;
  availableClasses: string[];
  selectedSection: string;
  setSelectedSection: (value: string) => void;
  availableSections: string[];
  selectedCourse: string;
  setSelectedCourse: (value: string) => void;
  availableCourses: TeacherCourse[];
  onContinue: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-auto p-6 flex flex-col items-center justify-center space-y-3 rounded-lg shadow-md bg-card hover:bg-muted/50 border-border cursor-pointer">
          <div className="p-3 bg-green-100 dark:bg-green-900/40 rounded-md">
            <Upload className="h-8 w-8 text-green-600 dark:text-green-400" />
          </div>
          <span className="text-lg font-semibold text-foreground">Subir Calificaciones</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Subir resultado</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="exam-title">Título de Examen/Tarea</Label>
            <Input id="exam-title" value={selectedTask} onChange={(e) => setSelectedTask(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="class-select">Grado</Label>
              <Select value={selectedClassInfo} onValueChange={setSelectedClassInfo}>
                <SelectTrigger id="class-select">
                  <SelectValue placeholder="Grado" />
                </SelectTrigger>
                <SelectContent>
                  {availableClasses.map(classInfo => (
                    <SelectItem key={classInfo} value={classInfo}>{classInfo}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="section-select">Sección</Label>
              <Select value={selectedSection} onValueChange={setSelectedSection}>
                <SelectTrigger id="section-select">
                  <SelectValue placeholder="Sección" />
                </SelectTrigger>
                <SelectContent>
                  {availableSections.map(section => (
                    <SelectItem key={section} value={section}>{section}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="course-select">Curso</Label>
            <Select value={selectedCourse} onValueChange={setSelectedCourse} disabled={!selectedSection}>
              <SelectTrigger id="course-select">
                <SelectValue placeholder={!selectedSection ? "Sección requerida" : "Seleccionar Curso"} />
              </SelectTrigger>
              <SelectContent>
                {availableCourses.map((course) => (
                  <SelectItem key={course.id} value={course.id}>{course.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" onClick={onContinue}>
            Continuar <ChevronRight className="ml-2 h-4 w-4" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


export default function TeacherQualificationsPage() {
  const { toast } = useToast();
  const { usuario } = useAuth();

  const [isEnteringGrades, setIsEnteringGrades] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  const [teacherCourses, setTeacherCourses] = useState<TeacherCourse[]>([]);
  const [studentsForGrading, setStudentsForGrading] = useState<StudentForGrading[]>([]);
  
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Filters state
  const [selectedClassInfo, setSelectedClassInfo] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedTask, setSelectedTask] = useState('');

  useEffect(() => {
    async function fetchTeacherCourses() {
      if (!usuario?.identificador) {
        setIsLoadingCourses(false);
        return;
      }
      try {
        const response = await fetch(`/api/maestros/${usuario.identificador}/cursos`);
        if (response.ok) {
          const data = await response.json();
          setTeacherCourses(data);
        }
      } catch (error) {
        console.error("Error fetching teacher courses:", error);
      } finally {
        setIsLoadingCourses(false);
      }
    }
    fetchTeacherCourses();
  }, [usuario]);

  const availableClasses = useMemo(() => {
    return Array.from(new Set(teacherCourses.map(c => `${c.nivel} - ${c.grado}º`)));
  }, [teacherCourses]);
  
  const availableSections = useMemo(() => {
    if(!selectedClassInfo) return [];
    // Assuming sections can be inferred or are standard
    return ["A", "B", "C"];
  },[selectedClassInfo]);

  const availableCourses = useMemo(() => {
    if (!selectedClassInfo || !selectedSection) return [];
     const [level, grade] = selectedClassInfo.split(' - ');
     return teacherCourses.filter(c => c.nivel === level && c.grado.toString() === grade.replace('º',''));
  },[teacherCourses, selectedClassInfo, selectedSection]);


  const handleContinue = async () => {
    if (!selectedClassInfo || !selectedSection || !selectedCourse || !selectedTask) {
        toast({ title: "Faltan filtros", description: "Por favor, seleccione todos los campos.", variant: "destructive" });
        return;
    }
    
    setIsLoadingStudents(true);
    setIsDialogOpen(false);
    
    try {
        // Fetch students for the selected course
        const response = await fetch(`/api/maestros/calificaciones?courseId=${selectedCourse}`);
        if (!response.ok) throw new Error("No se pudieron cargar los estudiantes");
        
        const studentsData = await response.json();
        
        // Prepare state for grading UI
        setStudentsForGrading(studentsData.map((student: any) => ({
            id: student.id,
            nombre: student.nombre,
            url_avatar: student.url_avatar,
            grade: '', // Default empty grade
            feedback: '', // Default empty feedback
        })));

        setIsEnteringGrades(true);
    } catch(error) {
        toast({ title: "Error", description: (error as Error).message, variant: "destructive" });
    } finally {
        setIsLoadingStudents(false);
    }
  };

  const handleBack = () => {
    setIsEnteringGrades(false);
    setStudentsForGrading([]);
    setSelectedClassInfo('');
    setSelectedSection('');
    setSelectedCourse('');
    setSelectedTask('');
  };

  const handleGradeChange = (studentId: string, value: string) => {
    setStudentsForGrading(prev => 
      prev.map(s => s.id === studentId ? { ...s, grade: value } : s)
    );
  };
  
  const handleFeedbackChange = (studentId: string, value: string) => {
    setStudentsForGrading(prev => 
      prev.map(s => s.id === studentId ? { ...s, feedback: value } : s)
    );
  };
  
  const handleSaveGrades = async () => {
    setIsSaving(true);
    
    const gradesToSubmit = studentsForGrading.map(s => ({
      studentId: s.id,
      taskId: selectedTask,
      grade: s.grade,
      feedback: s.feedback,
    }));
    
    try {
      const response = await fetch('/api/maestros/calificaciones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gradesToSubmit),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Error al guardar calificaciones");
      }

      toast({
        title: "Calificaciones Guardadas",
        description: "Las notas han sido registradas exitosamente.",
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Error al Guardar",
        description: "No se pudieron guardar las calificaciones. Intente de nuevo.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };


  return (
    <div className="space-y-6">
      <PageTitle title="Calificaciones" icon={Award} />
      
      <Tabs defaultValue="subir-calificaciones" className="w-full animate-fade-in">
        <TabsList className="grid w-full grid-cols-2 sm:max-w-xs">
          <TabsTrigger value="subir-calificaciones">Subir calificaciones</TabsTrigger>
          <TabsTrigger value="ver-calificaciones">Ver calificaciones</TabsTrigger>
        </TabsList>

        <TabsContent value="subir-calificaciones" className="mt-6">
          {!isEnteringGrades ? (
            <Card className="shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between pb-4">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-muted-foreground" />
                  <CardTitle className="text-lg">Subir calificaciones</CardTitle>
                </div>
                <Button variant="ghost" size="icon">
                  <Filter className="h-4 w-4" />
                </Button>
              </CardHeader>
              <Separator />
              <CardContent className="flex justify-center items-center py-16">
                  {isLoadingCourses ? <Loader2 className="h-8 w-8 animate-spin" /> : (
                    <UploadDialog
                      open={isDialogOpen}
                      onOpenChange={setIsDialogOpen}
                      selectedTask={selectedTask}
                      setSelectedTask={setSelectedTask}
                      selectedClassInfo={selectedClassInfo}
                      setSelectedClassInfo={setSelectedClassInfo}
                      availableClasses={availableClasses}
                      selectedSection={selectedSection}
                      setSelectedSection={setSelectedSection}
                      availableSections={availableSections}
                      selectedCourse={selectedCourse}
                      setSelectedCourse={setSelectedCourse}
                      availableCourses={availableCourses}
                      onContinue={handleContinue}
                    />
                  )}
              </CardContent>
              <Separator />
              <CardFooter className="p-3"></CardFooter>
            </Card>
          ) : (
            <Card className="shadow-lg animate-fade-in">
              <CardHeader className="flex flex-row items-center justify-between pb-4">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-muted-foreground" />
                  <CardTitle className="text-lg">Ingresar Calificaciones para: {selectedTask}</CardTitle>
                </div>
                <Button variant="ghost" size="icon"><Filter className="h-4 w-4" /></Button>
              </CardHeader>
              <Separator />
              <CardContent className="pt-6">
                <div className="flex justify-between items-center mb-6">
                  <div className="flex items-center gap-2">
                    <List className="h-5 w-5 text-muted-foreground" />
                    <h3 className="font-semibold text-foreground">Mostrando {studentsForGrading.length} Estudiantes</h3>
                  </div>
                  <Button variant="outline" onClick={handleBack}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Atrás
                  </Button>
                </div>
                {isLoadingStudents ? <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin" /></div> : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Estudiante</TableHead>
                      <TableHead className="w-[120px] text-center">Nota ( /20)</TableHead>
                      <TableHead className="text-center">Retroalimentación</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {studentsForGrading.map((student, index) => (
                        <TableRow key={student.id}>
                            <TableCell className="font-medium">{index + 1}.</TableCell>
                            <TableCell>
                                <div className="flex items-center gap-3">
                                <Avatar className="h-9 w-9">
                                    <AvatarImage src={student.url_avatar} alt={student.nombre} data-ai-hint="student avatar" />
                                    <AvatarFallback>{student.nombre.charAt(0)}</AvatarFallback>
                                </Avatar>
                                <span className="font-medium text-foreground">{student.nombre}</span>
                                </div>
                            </TableCell>
                            <TableCell className="text-center">
                                <Input 
                                  type="number" 
                                  min="0" max="20" 
                                  placeholder="--" 
                                  className="w-24 mx-auto text-center"
                                  value={student.grade}
                                  onChange={(e) => handleGradeChange(student.id, e.target.value)}
                                />
                            </TableCell>
                            <TableCell>
                                <Input
                                  placeholder="Añadir comentario..." 
                                  className="w-full"
                                  value={student.feedback}
                                  onChange={(e) => handleFeedbackChange(student.id, e.target.value)}
                                />
                            </TableCell>
                        </TableRow>
                    ))}
                  </TableBody>
                </Table>
                )}
              </CardContent>
              <CardFooter className="flex justify-end pt-4 mt-4 border-t">
                <Button onClick={handleSaveGrades} disabled={isSaving} className="bg-green-600 hover:bg-green-700 text-white font-semibold">
                  {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  {isSaving ? "Guardando..." : "Guardar Calificaciones"}
                </Button>
              </CardFooter>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="ver-calificaciones" className="mt-6">
           <div className="space-y-6">
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Buscar Reportes</CardTitle>
                <CardDescription>Esta funcionalidad estará disponible próximamente.</CardDescription>
              </CardHeader>
              <CardContent>
                 <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="p-4 bg-accent/20 rounded-full mb-4">
                    <Database className="h-12 w-12 text-accent" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">Sin registro</h3>
                  <p className="text-sm text-muted-foreground">La búsqueda de reportes de calificaciones estará habilitada en una futura actualización.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

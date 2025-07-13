
'use client';

import { useState, useMemo, useEffect } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Search, ClipboardCheck, Database, Calendar as CalendarIcon, Loader2 } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import { useAuth } from '@/hooks/useAuth';
import { Badge } from '@/components/ui/badge';

interface StudentForTeacher {
  id: string;
  nombre: string;
  primer_nombre: string;
  apellido: string;
  url_avatar: string;
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
  seccion: string;
}

interface TeacherCourse {
    id: string;
    nombre: string;
    nivel: 'Primaria' | 'Secundaria';
    grado: number;
}

interface AttendanceRecord {
    id: string;
    nombre_estudiante: string;
    estado: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado';
}

export default function TeacherAttendancePage() {
  const { toast } = useToast();
  const { usuario } = useAuth();

  const [date, setDate] = useState<Date | undefined>(new Date());
  
  // State for filters
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  
  // Data state
  const [teacherCourses, setTeacherCourses] = useState<TeacherCourse[]>([]);
  const [allStudents, setAllStudents] = useState<StudentForTeacher[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<StudentForTeacher[]>([]);
  const [attendance, setAttendance] = useState<Record<string, boolean>>({});

  // Loading states
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // State for showing attendance history
  const [historyCourse, setHistoryCourse] = useState<string>('');
  const [historyDate, setHistoryDate] = useState<Date | undefined>(new Date());
  const [historyRecords, setHistoryRecords] = useState<AttendanceRecord[] | null>(null);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);

  // Fetch teacher's courses
  useEffect(() => {
    async function fetchTeacherCourses(teacherId: string) {
      try {
        const response = await fetch(`/api/maestros/${teacherId}/cursos`);
        if (response.ok) {
          const data = await response.json();
          setTeacherCourses(data);
          if (data.length > 0) {
            setSelectedCourse(data[0].id);
            setHistoryCourse(data[0].id);
          }
        }
      } catch (error) {
        console.error("Error fetching teacher courses:", error);
      }
    }

    if (usuario?.identificador) {
        fetchTeacherCourses(usuario.identificador);
    }
  }, [usuario]);

  // Fetch all students for the teacher
  useEffect(() => {
    async function fetchAllStudents(teacherId: string) {
      try {
        const response = await fetch(`/api/maestros/${teacherId}/estudiantes`);
        if (response.ok) {
          const data = await response.json();
          setAllStudents(data);
        }
      } catch (error) {
        console.error("Error fetching students:", error);
      } finally {
        setIsDataLoading(false);
      }
    }
     if (usuario?.identificador) {
        fetchAllStudents(usuario.identificador);
    } else {
        setIsDataLoading(false);
    }
  }, [usuario]);

  // Filter students when selectedCourse changes
  useEffect(() => {
    if (selectedCourse === 'all') {
      setFilteredStudents(allStudents);
    } else {
      const course = teacherCourses.find(c => c.id === selectedCourse);
      if(course) {
        const studentsInCourse = allStudents.filter(s => s.nivel === course.nivel && s.grado === course.grado);
        setFilteredStudents(studentsInCourse);
      }
    }
    const initialAttendance = (selectedCourse === 'all' ? allStudents : filteredStudents).reduce((acc, student) => {
      acc[student.id] = true;
      return acc;
    }, {} as Record<string, boolean>);
    setAttendance(initialAttendance);
  }, [selectedCourse, allStudents, teacherCourses]);


  const handleAttendanceChange = (studentId: string, isPresent: boolean) => {
    setAttendance(prev => ({ ...prev, [studentId]: isPresent }));
  };

  const handleSaveAttendance = async () => {
    if (filteredStudents.length === 0 || selectedCourse === 'all') {
      toast({
        title: "Acción requerida",
        description: "Por favor, seleccione un curso específico para guardar la asistencia.",
        variant: "destructive",
      });
      return;
    }
    setIsSaving(true);
    
    const attendanceData = filteredStudents.map(student => ({
        studentId: student.id,
        courseId: selectedCourse,
        date: format(date || new Date(), 'yyyy-MM-dd'),
        status: attendance[student.id] ? 'Presente' : 'Ausente'
    }));

    try {
      const response = await fetch('/api/asistencia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(attendanceData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al guardar la asistencia');
      }

      toast({
        title: "Asistencia Guardada",
        description: `Se ha guardado la asistencia para el curso seleccionado.`,
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Error al Guardar",
        description: error instanceof Error ? error.message : "No se pudo guardar la asistencia. Intente de nuevo.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleShowHistory = async () => {
    if (!historyCourse || !historyDate) {
        toast({ title: "Faltan filtros", description: "Por favor, seleccione un curso y una fecha.", variant: "destructive" });
        return;
    }
    setIsHistoryLoading(true);
    setHistoryRecords(null);
    try {
        const formattedDate = format(historyDate, 'yyyy-MM-dd');
        const response = await fetch(`/api/asistencia/report?courseId=${historyCourse}&date=${formattedDate}`);

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'No se pudo cargar el historial.');
        }

        const data = await response.json();
        setHistoryRecords(data);
    } catch (error) {
        toast({ title: "Error", description: error instanceof Error ? error.message : "Error al buscar el historial.", variant: "destructive" });
        setHistoryRecords([]);
    } finally {
        setIsHistoryLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'presente': return <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300">Presente</Badge>;
      case 'ausente': return <Badge variant="destructive">Ausente</Badge>;
      case 'tarde': return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300">Tarde</Badge>;
      case 'justificado': return <Badge variant="outline">Justificado</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  if (isDataLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageTitle title="Asistencia" icon={ClipboardCheck} subtitle="Tome y revise la asistencia de sus estudiantes." />
      <Tabs defaultValue="tomar-asistencia" className="w-full animate-fade-in">
        <TabsList className="grid w-full grid-cols-2 sm:max-w-xs">
          <TabsTrigger value="tomar-asistencia">Tomar asistencia</TabsTrigger>
          <TabsTrigger value="mostrar-asistencia">Mostrar asistencia</TabsTrigger>
        </TabsList>

        <TabsContent value="tomar-asistencia" className="mt-6">
          <div className="space-y-6">
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Seleccionar clase para la asistencia</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                  <div className="grid gap-2">
                    <Label htmlFor="course">Curso</Label>
                    <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                      <SelectTrigger id="course">
                        <SelectValue placeholder="Seleccionar Curso" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos mis cursos</SelectItem>
                        {teacherCourses.map(course => (
                          <SelectItem key={course.id} value={course.id}>{course.nombre} ({course.nivel} {course.grado}º)</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                   <div className="grid gap-2">
                    <Label htmlFor="date-take">Fecha de Asistencia</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          id="date-take"
                          variant={"outline"}
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !date && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {date ? format(date, "dd 'de' MMMM, yyyy", {locale: es}) : <span>Seleccione una fecha</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar mode="single" selected={date} onSelect={setDate} initialFocus locale={es}/>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Lista de estudiantes ({filteredStudents.length})</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Nombre</TableHead>
                      <TableHead className="text-center">Presente / Ausente</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStudents.length > 0 ? (
                      filteredStudents.map((student, index) => (
                        <TableRow key={student.id}>
                          <TableCell className="font-medium">{index + 1}.</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="h-9 w-9">
                                <AvatarImage src={student.url_avatar} alt={student.nombre} data-ai-hint="student avatar" />
                                <AvatarFallback>{student.primer_nombre?.charAt(0)}{student.apellido?.charAt(0)}</AvatarFallback>
                              </Avatar>
                              <span className="font-medium text-foreground">{student.nombre}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center">
                                <Switch 
                                  id={`attendance-${student.id}`} 
                                  checked={attendance[student.id] ?? true}
                                  onCheckedChange={(checked) => handleAttendanceChange(student.id, checked)}
                                  aria-label={`Marcar asistencia para ${student.nombre}`}
                                />
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={3} className="h-24 text-center">
                          Seleccione un curso para ver la lista de estudiantes.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
              {filteredStudents.length > 0 && (
                <CardFooter className="flex justify-end gap-2 pt-4 border-t">
                    <Button onClick={handleSaveAttendance} disabled={isSaving}>
                      {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ClipboardCheck className="mr-2 h-4 w-4" />}
                      {isSaving ? 'Guardando...' : 'Guardar Asistencia'}
                    </Button>
                </CardFooter>
              )}
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="mostrar-asistencia" className="mt-6">
          <div className="space-y-6">
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Buscar historial de asistencia</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 items-end">
                  <div className="grid gap-2">
                    <Label htmlFor="date-course">Curso</Label>
                    <Select value={historyCourse} onValueChange={setHistoryCourse}>
                      <SelectTrigger id="date-course">
                        <SelectValue placeholder="Seleccionar Curso" />
                      </SelectTrigger>
                      <SelectContent>
                        {teacherCourses.map(course => (
                          <SelectItem key={course.id} value={course.id}>{course.nombre}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                   <div className="grid gap-2">
                    <Label htmlFor="date-history">Fecha</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          id="date-history"
                          variant={"outline"}
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !historyDate && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {historyDate ? format(historyDate, "dd/MM/yyyy") : <span>Seleccione una fecha</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar mode="single" selected={historyDate} onSelect={setHistoryDate} initialFocus locale={es}/>
                      </PopoverContent>
                    </Popover>
                  </div>
                  <Button className="w-full md:w-auto" onClick={handleShowHistory} disabled={isHistoryLoading}>
                    {isHistoryLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                    Encontrar
                  </Button>
                </div>
              </CardContent>
            </Card>
            
            <Card className="shadow-lg">
                <CardHeader>
                  <CardTitle className="text-lg">Hoja de asistencia</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>#</TableHead>
                                <TableHead>Nombre del estudiante</TableHead>
                                <TableHead className="text-right">Estado</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                          {isHistoryLoading ? (
                            <TableRow>
                                <TableCell colSpan={3} className="text-center h-24">
                                    <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
                                </TableCell>
                            </TableRow>
                          ) : historyRecords && historyRecords.length > 0 ? (
                            historyRecords.map((record, index) => (
                                <TableRow key={record.id}>
                                    <TableCell>{index + 1}.</TableCell>
                                    <TableCell className="font-medium">{record.nombre_estudiante}</TableCell>
                                    <TableCell className="text-right">{getStatusBadge(record.estado)}</TableCell>
                                </TableRow>
                            ))
                          ) : (
                            <TableRow>
                                <TableCell colSpan={3} className="text-center h-24">
                                  <div className="flex flex-col items-center justify-center py-10 text-center">
                                      <div className="p-4 bg-accent/20 rounded-full mb-4">
                                          <Database className="h-12 w-12 text-accent" />
                                      </div>
                                      <h3 className="text-lg font-semibold text-foreground">Sin datos</h3>
                                      <p className="text-sm text-muted-foreground">Utilice los filtros de arriba para buscar un registro.</p>
                                  </div>
                                </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

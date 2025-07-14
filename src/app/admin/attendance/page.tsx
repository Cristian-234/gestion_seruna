
'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
  CardDescription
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
import { Search, FileText, Database, Calendar as CalendarIcon, ClipboardCheck, Loader2 } from 'lucide-react';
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
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { PageTitle } from '@/components/common/PageTitle';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

interface FilterOptions {
  niveles: string[];
  secciones: string[];
}

interface Student {
  id: string;
  nombre: string;
  primer_nombre: string;
  apellido: string;
  url_avatar: string;
  id_curso: string;
}

interface AttendanceRecord {
    id: string;
    nombre_estudiante: string;
    estado: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado';
}

const primaryGrades = Array.from({ length: 6 }, (_, i) => String(i + 1));
const secondaryGrades = Array.from({ length: 5 }, (_, i) => String(i + 1));

export default function AttendancePage() {
  const { toast } = useToast();
  
  // State for "Take Attendance" tab
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({ niveles: [], secciones: [] });
  const [selectedLevel, setSelectedLevel] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<Record<string, boolean>>({});
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // State for "Attendance by Date" tab
  const [historyLevel, setHistoryLevel] = useState('');
  const [historyGrade, setHistoryGrade] = useState('');
  const [historySection, setHistorySection] = useState('');
  const [historyDate, setHistoryDate] = useState<Date | undefined>(new Date());
  const [historyRecords, setHistoryRecords] = useState<AttendanceRecord[] | null>(null);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);


  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const response = await fetch('/api/asistencia/opciones-filtros');
        if (response.ok) {
          const data = await response.json();
          setFilterOptions({
            niveles: data.niveles || [],
            secciones: data.secciones || [],
          });
        }
      } catch (error) {
        toast({ title: "Error", description: "No se pudieron cargar los filtros.", variant: "destructive" });
      }
    };
    fetchOptions();
  }, [toast]);

  const handleSearchStudents = async () => {
    if (!selectedLevel || !selectedGrade || !selectedSection) {
      toast({ title: "Filtros incompletos", description: "Por favor, seleccione nivel, grado y sección.", variant: "destructive" });
      return;
    }
    setIsSearching(true);
    try {
      const params = new URLSearchParams({ nivel: selectedLevel, grado: selectedGrade, seccion: selectedSection });
      const response = await fetch(`/api/asistencia/estudiantes?${params.toString()}`);
      if (!response.ok) throw new Error("No se pudo encontrar a los estudiantes.");
      
      const data: Student[] = await response.json();
      setStudents(data);
      
      const initialAttendance = data.reduce((acc, student) => {
        acc[student.id] = true; // Default to present
        return acc;
      }, {} as Record<string, boolean>);
      setAttendance(initialAttendance);

    } catch (error) {
      toast({ title: "Error", description: (error as Error).message, variant: "destructive" });
      setStudents([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleAttendanceChange = (studentId: string, isPresent: boolean) => {
    setAttendance(prev => ({ ...prev, [studentId]: isPresent }));
  };
  
  const resetAttendance = () => {
      const resetState = students.reduce((acc, student) => {
        acc[student.id] = true;
        return acc;
      }, {} as Record<string, boolean>);
      setAttendance(resetState);
      toast({ title: "Asistencia reiniciada", description: "Todos los estudiantes han sido marcados como presentes." });
  };
  
  const handleSaveAttendance = async () => {
    if (students.length === 0) {
      toast({ title: "Sin estudiantes", description: "No hay estudiantes en la lista para guardar asistencia.", variant: "info" });
      return;
    }
    setIsSaving(true);
    
    const courseId = students[0].id_curso; // Assuming all students are from the same course for this session
    
    const attendanceData = Object.entries(attendance).map(([studentId, isPresent]) => ({
      studentId: studentId,
      courseId: courseId,
      date: format(new Date(), 'yyyy-MM-dd'),
      status: isPresent ? 'Presente' : 'Ausente'
    }));

    try {
      const response = await fetch('/api/asistencia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(attendanceData)
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al guardar la asistencia');
      }
      toast({ title: "Éxito", description: "La asistencia ha sido guardada correctamente.", variant: "success" });
      setStudents([]); // Clear list after saving
      setAttendance({});

    } catch (error) {
      toast({ title: "Error al Guardar", description: (error as Error).message, variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };
  
  const handleShowHistory = async () => {
    if (!historyLevel || !historyGrade || !historySection || !historyDate) {
        toast({ title: "Faltan filtros", description: "Por favor, seleccione todos los campos.", variant: "destructive" });
        return;
    }
    setIsHistoryLoading(true);
    setHistoryRecords(null);
    try {
        const formattedDate = format(historyDate, 'yyyy-MM-dd');
        // This is a simplified search. A real app might need a courseId.
        const response = await fetch(`/api/asistencia/report?nivel=${historyLevel}&grado=${historyGrade}&seccion=${historySection}&date=${formattedDate}`);

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'No se pudo cargar el historial.');
        }

        const data = await response.json();
        setHistoryRecords(data);
    } catch (error) {
        toast({ title: "Error", description: (error as Error).message, variant: "destructive" });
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

  return (
    <div className="space-y-6">
      <PageTitle title="Gestión de Asistencia" subtitle="Tome asistencia diaria o consulte registros históricos por fecha." icon={ClipboardCheck} />
      
      <Tabs defaultValue="tomar-asistencia" className="w-full animate-fade-in">
        <TabsList className="grid w-full grid-cols-2 sm:max-w-xs">
          <TabsTrigger value="tomar-asistencia">Tomar asistencia</TabsTrigger>
          <TabsTrigger value="asistencia-fecha">Asistencia por fecha</TabsTrigger>
        </TabsList>
        <TabsContent value="tomar-asistencia" className="mt-6">
          <div className="space-y-6">
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Filtros de Asistencia</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                   <div className="grid gap-2">
                    <Label htmlFor="level-take">Nivel</Label>
                    <Select value={selectedLevel} onValueChange={(value) => {
                        setSelectedLevel(value);
                        setSelectedGrade('');
                    }}>
                      <SelectTrigger id="level-take"><SelectValue placeholder="-- Nivel --" /></SelectTrigger>
                      <SelectContent>
                        {filterOptions.niveles.map(level => <SelectItem key={level} value={level}>{level}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="grade-take">Grado</Label>
                    <Select value={selectedGrade} onValueChange={setSelectedGrade} disabled={!selectedLevel}>
                      <SelectTrigger id="grade-take"><SelectValue placeholder={!selectedLevel ? "Seleccione un nivel" : "-- Grado --"} /></SelectTrigger>
                      <SelectContent>
                         {selectedLevel === 'Primaria' && primaryGrades.map(grade => <SelectItem key={grade} value={grade}>{grade}º</SelectItem>)}
                         {selectedLevel === 'Secundaria' && secondaryGrades.map(grade => <SelectItem key={grade} value={grade}>{grade}º</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="section-take">Sección</Label>
                    <Select value={selectedSection} onValueChange={setSelectedSection}>
                      <SelectTrigger id="section-take"><SelectValue placeholder="-- Sección --" /></SelectTrigger>
                      <SelectContent>
                        {filterOptions.secciones.map(sec => <SelectItem key={sec} value={sec}>{sec}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button className="w-full md:w-auto" onClick={handleSearchStudents} disabled={isSearching}>
                    {isSearching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                    Encontrar
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Lista de estudiantes</CardTitle>
                 <CardDescription>Por defecto, todos están presentes. Desactive el interruptor para marcar a un estudiante como ausente.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Nombre</TableHead>
                      <TableHead className="text-center">Asistencia</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.length > 0 ? (
                      students.map((student, index) => (
                        <TableRow key={student.id}>
                          <TableCell className="font-medium">{index + 1}.</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="h-9 w-9">
                                <AvatarImage src={student.url_avatar || `https://placehold.co/40x40.png`} alt={student.nombre} data-ai-hint="student avatar" />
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
                                />
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                        <TableRow>
                            <TableCell colSpan={3} className="text-center h-24">
                                Use los filtros para buscar una clase.
                            </TableCell>
                        </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
              {students.length > 0 && (
                <CardFooter className="flex justify-end gap-2 pt-4 border-t">
                    <Button variant="outline" onClick={resetAttendance} disabled={isSaving}>Reiniciar</Button>
                    <Button onClick={handleSaveAttendance} disabled={isSaving}>
                      {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                      Guardar
                    </Button>
                </CardFooter>
              )}
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="asistencia-fecha" className="mt-6">
          <div className="space-y-6">
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Buscar por Fecha</CardTitle>
              </CardHeader>
              <CardContent>
                 <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                   <div className="grid gap-2">
                    <Label htmlFor="level-find">Nivel</Label>
                     <Select value={historyLevel} onValueChange={(v) => {setHistoryLevel(v); setHistoryGrade('')}}>
                      <SelectTrigger id="level-find"><SelectValue placeholder="-- Nivel --" /></SelectTrigger>
                      <SelectContent>
                        {filterOptions.niveles.map(level => <SelectItem key={level} value={level}>{level}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="grade-find">Grado</Label>
                    <Select value={historyGrade} onValueChange={setHistoryGrade} disabled={!historyLevel}>
                      <SelectTrigger id="grade-find"><SelectValue placeholder="-- Grado --" /></SelectTrigger>
                      <SelectContent>
                        {historyLevel === 'Primaria' && primaryGrades.map(grade => <SelectItem key={grade} value={grade}>{grade}º</SelectItem>)}
                        {historyLevel === 'Secundaria' && secondaryGrades.map(grade => <SelectItem key={grade} value={grade}>{grade}º</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                   <div className="grid gap-2">
                    <Label htmlFor="section-find">Sección</Label>
                    <Select value={historySection} onValueChange={setHistorySection}>
                      <SelectTrigger id="section-find"><SelectValue placeholder="-- Sección --" /></SelectTrigger>
                      <SelectContent>
                        {filterOptions.secciones.map(sec => <SelectItem key={sec} value={sec}>{sec}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                   <div className="grid gap-2">
                    <Label htmlFor="date">Fecha</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          id="date"
                          variant={"outline"}
                          className={cn( "w-full justify-start text-left font-normal", !historyDate && "text-muted-foreground")}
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
                  <Button className="w-full md:w-auto mt-4 md:mt-0 md:col-span-full lg:col-span-1" onClick={handleShowHistory} disabled={isHistoryLoading}>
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
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>#</TableHead>
                                <TableHead>Nombre</TableHead>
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
                                <TableCell colSpan={3} className="text-center h-48">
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


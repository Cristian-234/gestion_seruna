'use client';

import { useState, useEffect, useMemo } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { ClipboardCheck, Loader2, Search, Database, Calendar as CalendarIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from '@/hooks/useAuth';
import type { Course, AttendanceRecord } from '@/lib/mockData';
import { useToast } from '@/hooks/use-toast';
import { AttendanceDoughnutChart, type AttendanceData } from '@/components/dashboard/AttendanceDoughnutChart';
import type { ChartConfig } from '@/components/ui/chart';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';

export default function StudentAttendancePage() {
  const { usuario } = useAuth();
  const { toast } = useToast();
  
  const [courses, setCourses] = useState<Course[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  
  // MOCK DATA - To be replaced with API call
  useEffect(() => {
    async function fetchData(studentId: string) {
      setIsLoading(true);
      // Simulate API call to get courses
      const courseResponse = await fetch(`/api/estudiantes/${studentId}/cursos`);
      if(courseResponse.ok) {
        const courseData = await courseResponse.json();
        setCourses(courseData);
      }
      // TODO: Fetch attendance data from new API endpoint
      // For now, using mock data is commented out as we'll build the API next
      // setAttendanceRecords(mockAttendance.filter(att => att.studentId === studentId));
      setIsLoading(false);
    }

    if(usuario?.identificador) {
      fetchData(usuario.identificador);
    } else {
      setIsLoading(false);
    }
  }, [usuario]);

  const handleSearch = () => {
    toast({
      title: 'Búsqueda de Asistencia',
      description: 'Esta funcionalidad se conectará a la base de datos próximamente.',
      variant: 'info'
    });
    // Placeholder for actual API call
  };

  const attendanceStats: AttendanceData[] = useMemo(() => {
    if (attendanceRecords.length === 0) return [
        { status: 'presente', students: 0, fill: "hsl(var(--chart-1))" },
        { status: 'ausente', students: 0, fill: "hsl(var(--chart-2))" },
        { status: 'tarde', students: 0, fill: "hsl(var(--chart-3))" },
        { status: 'justificado', students: 0, fill: "hsl(var(--chart-4))" },
    ];
    
    const stats = attendanceRecords.reduce((acc, record) => {
      const statusKey = record.status.toLowerCase();
      acc[statusKey] = (acc[statusKey] || 0) + 1;
      return acc;
    }, {} as { [key: string]: number });
    
    return [
      { status: 'presente', students: stats.presente || 0, fill: "hsl(var(--chart-1))" },
      { status: 'ausente', students: stats.ausente || 0, fill: "hsl(var(--chart-2))" },
      { status: 'tarde', students: stats.tarde || 0, fill: "hsl(var(--chart-3))" },
      { status: 'justificado', students: stats.justificado || 0, fill: "hsl(var(--chart-4))" },
    ];
  }, [attendanceRecords]);

  const chartConfig = {
    presente: { label: "Presente", color: "hsl(var(--chart-1))" },
    ausente: { label: "Ausente", color: "hsl(var(--chart-2))" },
    tarde: { label: "Tarde", color: "hsl(var(--chart-3))" },
    justificado: { label: "Justificado", color: "hsl(var(--chart-4))" },
  } satisfies ChartConfig;

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'presente': return <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300">Presente</Badge>;
      case 'ausente': return <Badge variant="destructive">Ausente</Badge>;
      case 'tarde': return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300">Tarde</Badge>;
      case 'justificado': return <Badge variant="outline">Justificado</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageTitle title="Mi Asistencia" subtitle="Revisa tu historial de asistencia a clases." icon={ClipboardCheck} />
      
      <Card className="shadow-lg animate-fade-in">
        <CardHeader>
            <CardTitle>Filtros de Asistencia</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-end">
            <div className="grid gap-2 lg:col-span-1">
                <Label htmlFor="course-select">Curso</Label>
                <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                    <SelectTrigger id="course-select" className="bg-card">
                        <SelectValue placeholder="Seleccionar curso" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Todos mis cursos</SelectItem>
                        {courses.map(course => (
                            <SelectItem key={course.id} value={course.id}>{course.nombre}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            
            <div className="grid gap-2">
              <Label htmlFor="start-date">Fecha desde</Label>
              <Popover>
                  <PopoverTrigger asChild>
                      <Button
                          id="start-date"
                          variant={"outline"}
                          className={cn(
                              "w-full justify-start text-left font-normal h-10 bg-card",
                              !startDate && "text-muted-foreground"
                          )}
                      >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {startDate ? format(startDate, "dd/MM/yyyy") : <span>Seleccionar fecha</span>}
                      </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                      <Calendar
                          mode="single"
                          selected={startDate}
                          onSelect={setStartDate}
                          initialFocus
                          locale={es}
                      />
                  </PopoverContent>
              </Popover>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="end-date">Fecha hasta</Label>
              <Popover>
                  <PopoverTrigger asChild>
                      <Button
                          id="end-date"
                          variant={"outline"}
                          className={cn(
                              "w-full justify-start text-left font-normal h-10 bg-card",
                              !endDate && "text-muted-foreground"
                          )}
                      >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {endDate ? format(endDate, "dd/MM/yyyy") : <span>Seleccionar fecha</span>}
                      </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                      <Calendar
                          mode="single"
                          selected={endDate}
                          onSelect={setEndDate}
                          initialFocus
                          locale={es}
                      />
                  </PopoverContent>
              </Popover>
            </div>

            <Button onClick={handleSearch} className="h-10 w-full lg:w-auto">
                <Search className="mr-2 h-4 w-4"/>
                Buscar
            </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1 shadow-lg animate-fade-in">
          <CardHeader>
            <CardTitle>Resumen Estadístico</CardTitle>
            <CardDescription>Tu asistencia en el período seleccionado.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center">
            <AttendanceDoughnutChart chartData={attendanceStats} chartConfig={chartConfig} />
            <div className="w-full max-w-[250px] mt-4 space-y-2 text-sm">
              {Object.entries(chartConfig).map(([key, value]) => (
                <div key={key} className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-sm" style={{backgroundColor: value.color}} />
                    <span>{value.label}</span>
                  </div>
                  <span className="font-semibold">
                    {attendanceStats.find(s => s.status === key)?.students ?? 0}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        
        <Card className="lg:col-span-2 shadow-lg animate-fade-in">
          <CardHeader>
            <CardTitle>Historial de Asistencia</CardTitle>
            <CardDescription>Aquí verás tu registro detallado.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Fecha</TableHead>
                        <TableHead>Curso</TableHead>
                        <TableHead className="text-right">Estado</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {attendanceRecords.length > 0 ? (
                        attendanceRecords.map(record => (
                            <TableRow key={record.id}>
                                <TableCell>{format(new Date(record.date), "dd 'de' MMM, yyyy", {locale: es})}</TableCell>
                                <TableCell>{record.courseName}</TableCell>
                                <TableCell className="text-right">{getStatusBadge(record.status)}</TableCell>
                            </TableRow>
                        ))
                    ) : (
                        <TableRow>
                            <TableCell colSpan={3} className="text-center h-24">
                                <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                                    <Database className="h-8 w-8" />
                                    <span>No hay registros de asistencia.</span>
                                </div>
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
          </CardContent>
          {attendanceRecords.length > 0 && (
            <CardFooter className="flex justify-end pt-4 border-t">
              <Button variant="outline">Ver más</Button>
            </CardFooter>
          )}
        </Card>
      </div>

    </div>
  );
}

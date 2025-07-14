
'use client';

import { useState } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { CalendarClock, Search, Loader2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from "@/hooks/use-toast";
import { Badge } from '@/components/ui/badge';

interface CourseSchedule {
  id: string;
  nombre: string;
  horario: string | null;
  instructor: string | null;
}

interface ScheduleEntry {
  time: string;
  subject: string;
  instructor: string;
}

const daysOfWeek = [
  { key: 'Lunes', abbr: ['Lun'] },
  { key: 'Martes', abbr: ['Mar'] },
  { key: 'Miércoles', abbr: ['Mié', 'Mie'] },
  { key: 'Jueves', abbr: ['Jue'] },
  { key: 'Viernes', abbr: ['Vie'] },
  { key: 'Sábado', abbr: ['Sáb', 'Sab'] },
];

const primaryGrades = Array.from({ length: 6 }, (_, i) => ({ value: (i + 1).toString(), label: `${i + 1}º` }));
const secondaryGrades = Array.from({ length: 5 }, (_, i) => ({ value: (i + 1).toString(), label: `${i + 1}º` }));

export default function SchedulePage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  const [selectedLevel, setSelectedLevel] = useState<'Primaria' | 'Secundaria' | ''>('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  
  const [schedulesByDay, setSchedulesByDay] = useState<Record<string, ScheduleEntry[]>>({});

  const [displayFilters, setDisplayFilters] = useState({ level: '', grade: '', section: '' });

  const processSchedules = (courses: CourseSchedule[]) => {
    const groupedByDay: Record<string, ScheduleEntry[]> = {};
    daysOfWeek.forEach(day => { groupedByDay[day.key] = []; });
    
    courses.forEach(course => {
      if (course.horario) {
        // Example: "Lun, Mié 10:00-11:30" or "Mar 09:00-10:00, Jue 09:00-10:00"
        const scheduleEntries = course.horario.split(',').map(s => s.trim());
        scheduleEntries.forEach(entry => {
          const parts = entry.match(/([a-zA-ZáéíóúÁÉÍÓÚ]+)\s+([\d]{2}:[\d]{2}-[\d]{2}:[\d]{2})/);
          if (parts) {
            const dayAbbr = parts[1];
            const time = parts[2];
            
            const dayInfo = daysOfWeek.find(d => d.abbr.some(a => dayAbbr.startsWith(a)));
            if (dayInfo) {
              groupedByDay[dayInfo.key].push({
                time,
                subject: course.nombre,
                instructor: course.instructor || 'Por asignar',
              });
            }
          } else {
             // Handle cases like "Lun 08:00-09:00"
             const singleDayMatch = entry.match(/([a-zA-ZáéíóúÁÉÍÓÚ]+)\s+([\d]{1,2}:[\d]{2}-[\d]{1,2}:[\d]{2})/);
             if(singleDayMatch) {
                const dayAbbr = singleDayMatch[1];
                const time = singleDayMatch[2];
                const dayInfo = daysOfWeek.find(d => d.abbr.some(a => dayAbbr.startsWith(a)));
                if(dayInfo) {
                    groupedByDay[dayInfo.key].push({
                        time,
                        subject: course.nombre,
                        instructor: course.instructor || 'Por asignar',
                    });
                }
             }
          }
        });
      }
    });

    Object.keys(groupedByDay).forEach(day => {
      groupedByDay[day].sort((a, b) => a.time.localeCompare(b.time));
    });

    setSchedulesByDay(groupedByDay);
  };
  
  const handleFind = async () => {
    if (!selectedLevel || !selectedGrade || !selectedSection) {
      toast({ title: 'Filtros incompletos', description: 'Por favor seleccione nivel, grado y sección.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    setShowSchedule(false);
    try {
      const params = new URLSearchParams({ nivel: selectedLevel, grado: selectedGrade, seccion: selectedSection });
      const res = await fetch(`/api/horarios?${params.toString()}`);
      
      if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.error || "No se pudo obtener el horario.");
      }
      
      const data: CourseSchedule[] = await res.json();
      
      if (data.length === 0) {
        toast({ title: 'Sin resultados', description: 'No se encontraron cursos para los filtros seleccionados.', variant: 'default' });
      }
      
      processSchedules(data);
      setShowSchedule(true);
      setDisplayFilters({ level: selectedLevel, grade: selectedGrade, section: selectedSection });
    } catch(err) {
      toast({ title: "Error", description: (err as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleDayChange = (offset: number) => {
    setSelectedDayIndex((prevIndex) => {
      let newIndex = prevIndex + offset;
      if (newIndex < 0) newIndex = daysOfWeek.length - 1;
      if (newIndex >= daysOfWeek.length) newIndex = 0;
      return newIndex;
    });
  };

  const currentDayKey = daysOfWeek[selectedDayIndex].key;
  const currentSchedule = schedulesByDay[currentDayKey] || [];
  
  const gradeLabel = selectedLevel === 'Primaria' 
    ? primaryGrades.find(g => g.value === displayFilters.grade)?.label 
    : secondaryGrades.find(g => g.value === displayFilters.grade)?.label;

  return (
    <div className="space-y-8 animate-fade-in">
      <PageTitle title="Horario de Clases" subtitle="Consulte los horarios de las diferentes clases." icon={CalendarClock} />
      
      <Card className="shadow-lg">
        <CardHeader>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Search className="h-5 w-5" />
            Buscar Horario
          </h2>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div className="grid gap-1.5 flex-grow sm:flex-grow-0">
              <Label htmlFor="level">Nivel</Label>
              <Select value={selectedLevel} onValueChange={(value) => {
                  setSelectedLevel(value as any);
                  setSelectedGrade('');
              }}>
                <SelectTrigger id="level" className="w-full sm:w-[200px]">
                  <SelectValue placeholder="-- Nivel --" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Primaria">Primaria</SelectItem>
                  <SelectItem value="Secundaria">Secundaria</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5 flex-grow sm:flex-grow-0">
              <Label htmlFor="grade">Grado</Label>
              <Select value={selectedGrade} onValueChange={setSelectedGrade} disabled={!selectedLevel}>
                <SelectTrigger id="grade" className="w-full sm:w-[200px]">
                  <SelectValue placeholder={!selectedLevel ? "Seleccione nivel" : "-- Grado --"} />
                </SelectTrigger>
                <SelectContent>
                  {selectedLevel === 'Primaria' && primaryGrades.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                  {selectedLevel === 'Secundaria' && secondaryGrades.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5 flex-grow sm:flex-grow-0">
              <Label htmlFor="section">Sección</Label>
              <Select value={selectedSection} onValueChange={setSelectedSection}>
                <SelectTrigger id="section" className="w-full sm:w-[200px]">
                  <SelectValue placeholder="-- Sección --" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="A">A</SelectItem>
                  <SelectItem value="B">B</SelectItem>
                  <SelectItem value="C">C</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full sm:w-auto" onClick={handleFind} disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
              Encontrar
            </Button>
          </div>
        </CardContent>
      </Card>

      {showSchedule && (
        <Card className="shadow-lg animate-fade-in">
          <CardHeader>
            <Badge className="w-fit text-base font-semibold px-4 py-1.5 bg-muted text-muted-foreground hover:bg-muted">
              {displayFilters.level} - {gradeLabel} Grado - Sección {displayFilters.section}
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between border rounded-md p-1 bg-muted/50 mb-6">
              <Button variant="ghost" className="text-muted-foreground" onClick={() => handleDayChange(-1)}>
                Anterior
              </Button>
              <div className="flex-grow text-center">
                <Button variant="default" className="w-32 shadow-md">
                  {daysOfWeek[selectedDayIndex].key}
                </Button>
              </div>
              <Button variant="ghost" className="text-muted-foreground" onClick={() => handleDayChange(1)}>
                Siguiente
              </Button>
            </div>

            <Table>
              <TableHeader>
                <TableRow className="border-b-primary hover:bg-transparent">
                  <TableHead className="text-primary font-semibold">Hora</TableHead>
                  <TableHead className="text-primary font-semibold">Materia</TableHead>
                  <TableHead className="text-primary font-semibold">Instructor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={3} className="h-24 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /></TableCell></TableRow>
                ) : currentSchedule.length > 0 ? (
                  currentSchedule.map((item, index) => (
                    <TableRow key={index}>
                      <TableCell>{item.time}</TableCell>
                      <TableCell>{item.subject}</TableCell>
                      <TableCell>{item.instructor}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center">No hay clases programadas para este día.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}


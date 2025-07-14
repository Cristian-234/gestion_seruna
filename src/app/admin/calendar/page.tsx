
'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardFooter,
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
import { Separator } from '@/components/ui/separator';
import { CalendarClock, Search, Edit, Save, XCircle, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { PageTitle } from '@/components/common/PageTitle';
import { useSchedule, type Schedule } from '@/hooks/useSchedule';
import { useToast } from '@/hooks/use-toast';

type ScheduleItem = Schedule;

const daysOfWeek = [
  { key: 'Lunes', label: 'LUNES' },
  { key: 'Martes', label: 'MARTES' },
  { key: 'Miercoles', label: 'MIÉRCOLES' },
  { key: 'Jueves', label: 'JUEVES' },
  { key: 'Viernes', label: 'VIERNES' },
];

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

export default function SchedulePage() {
  const { schedules, loading, error, fetchSchedules, updateSchedule } = useSchedule();
  const { toast } = useToast();

  const [showSchedule, setShowSchedule] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [schedulesByDay, setSchedulesByDay] = useState<Record<string, ScheduleItem[]>>({});
  const [tempSchedules, setTempSchedules] = useState<Record<string, ScheduleItem[]>>({});
  
  const [selectedLevel, setSelectedLevel] = useState<'Primaria' | 'Secundaria' | ''>('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedSection, setSelectedSection] = useState('');

  const [displayFilters, setDisplayFilters] = useState({ level: '', grade: '', section: '' });

  const processSchedules = useCallback((scheduleList: Schedule[]) => {
      const groupedByDay: Record<string, ScheduleItem[]> = {};
      daysOfWeek.forEach(day => groupedByDay[day.key] = []);

      scheduleList.forEach(schedule => {
          if (groupedByDay[schedule.dia]) {
              groupedByDay[schedule.dia].push(schedule);
          }
      });
      
      daysOfWeek.forEach(day => {
        groupedByDay[day.key].sort((a,b) => a.hora_inicio.localeCompare(b.hora_inicio));
      });
      
      setSchedulesByDay(groupedByDay);
  }, []);

  const handleFind = async () => {
    if (!selectedLevel || !selectedGrade || !selectedSection) {
      toast({ title: 'Filtros incompletos', description: 'Por favor seleccione nivel, grado y sección.', variant: 'destructive' });
      return;
    }
    await fetchSchedules({ nivel: selectedLevel, grado: selectedGrade, seccion: selectedSection });
    setShowSchedule(true);
    setDisplayFilters({ level: selectedLevel, grade: selectedGrade, section: selectedSection });
  };

  useEffect(() => {
    processSchedules(schedules);
  }, [schedules, processSchedules]);

  const handleEdit = () => {
    setTempSchedules(JSON.parse(JSON.stringify(schedulesByDay))); // Deep copy
    setIsEditing(true);
  };
  
  const handleSave = async () => {
    setIsSaving(true);
    try {
        const updatedSchedules: Schedule[] = Object.values(tempSchedules).flat();
        
        // This is a simple approach. A more robust way would be to track changes
        // and only send updated/new/deleted items to the backend.
        for (const schedule of updatedSchedules) {
            const originalSchedule = schedules.find(s => s.id === schedule.id);
            if (JSON.stringify(originalSchedule) !== JSON.stringify(schedule)) {
                await updateSchedule(schedule.id, schedule);
            }
        }
        
        toast({ title: "Horario Guardado", description: "Los cambios se han guardado correctamente."});
        await handleFind(); // Refetch data
        setIsEditing(false);
    } catch(err) {
        toast({ title: "Error", description: "No se pudieron guardar los cambios.", variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  };
  
  const handleCancel = () => {
    setIsEditing(false);
  };
  
  const handleScheduleChange = (dayKey: string, itemIndex: number, field: keyof Schedule, value: string) => {
    setTempSchedules(prev => {
        const newSchedules = { ...prev };
        const daySchedule = [...newSchedules[dayKey]];
        const updatedItem = { ...daySchedule[itemIndex], [field]: value };
        daySchedule[itemIndex] = updatedItem;
        newSchedules[dayKey] = daySchedule;
        return newSchedules;
    });
  };

  const handleDayChange = (offset: number) => {
    if (isEditing) return;
    setSelectedDayIndex((prevIndex) => {
      const newIndex = prevIndex + offset;
      if (newIndex < 0) return daysOfWeek.length - 1;
      if (newIndex >= daysOfWeek.length) return 0;
      return newIndex;
    });
  };

  const currentDayKey = daysOfWeek[selectedDayIndex].key;
  const currentSchedule = (isEditing ? tempSchedules[currentDayKey] : schedulesByDay[currentDayKey]) || [];

  const gradeLabel = [...primaryGrades, ...secondaryGrades].find(g => g.value === displayFilters.grade)?.label;

  return (
    <div className="space-y-8 animate-fade-in">
      <PageTitle title="Horario de Clases" subtitle="Gestione los horarios de las diferentes clases." icon={CalendarClock} />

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
              }} disabled={isEditing}>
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
              <Select value={selectedGrade} onValueChange={setSelectedGrade} disabled={isEditing || !selectedLevel}>
                <SelectTrigger id="grade" className="w-full sm:w-[200px]">
                  <SelectValue placeholder={!selectedLevel ? "Seleccione un nivel" : "-- Grado --"} />
                </SelectTrigger>
                <SelectContent>
                  {selectedLevel === 'Primaria' && primaryGrades.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                  {selectedLevel === 'Secundaria' && secondaryGrades.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5 flex-grow sm:flex-grow-0">
              <Label htmlFor="section">Sección</Label>
              <Select value={selectedSection} onValueChange={setSelectedSection} disabled={isEditing}>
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
            <Button className="w-full sm:w-auto" onClick={handleFind} disabled={isEditing || !selectedGrade || !selectedSection || loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
              Encontrar
            </Button>
          </div>
        </CardContent>
      </Card>

      {showSchedule && (
        <Card className="shadow-lg animate-fade-in" style={{ animationDelay: '200ms' }}>
          <CardHeader>
            <Badge className="w-fit text-base font-semibold px-4 py-1.5 bg-muted text-muted-foreground hover:bg-muted">
              {gradeLabel ? `${gradeLabel} - Sección ${displayFilters.section}` : 'Horario'}
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between border rounded-md p-1 bg-muted/50 mb-6">
              <Button variant="ghost" className="text-muted-foreground" onClick={() => handleDayChange(-1)} disabled={isEditing}>
                anterior
              </Button>
              <div className="flex-grow text-center">
                 <Button variant="default" className="w-32 shadow-md" disabled={isEditing}>
                    {daysOfWeek[selectedDayIndex].label}
                 </Button>
              </div>
              <Button variant="ghost" className="text-muted-foreground" onClick={() => handleDayChange(1)} disabled={isEditing}>
                próximo
              </Button>
            </div>

            <Table>
              <TableHeader>
                <TableRow className="border-b-amber-500 hover:bg-transparent">
                  <TableHead className="text-amber-600 dark:text-amber-400 font-semibold">Inicio</TableHead>
                  <TableHead className="text-amber-600 dark:text-amber-400 font-semibold">Fin</TableHead>
                  <TableHead className="text-amber-600 dark:text-amber-400 font-semibold">Materia</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentSchedule.map((item, index) =>
                  (item as any).type === 'break' ? (
                    <TableRow key={index} className="hover:bg-transparent">
                      <TableCell colSpan={3} className="text-center font-semibold bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300 py-3">
                        {(item as any).name}
                      </TableCell>
                    </TableRow>
                  ) : (
                    <TableRow key={item.id}>
                      <TableCell>
                        {isEditing ? (
                           <Input 
                            value={item.hora_inicio} 
                            onChange={(e) => handleScheduleChange(currentDayKey, index, 'hora_inicio', e.target.value)}
                            className="bg-background/50"
                           />
                        ) : (
                          item.hora_inicio
                        )}
                      </TableCell>
                      <TableCell>
                        {isEditing ? (
                           <Input 
                            value={item.hora_fin} 
                            onChange={(e) => handleScheduleChange(currentDayKey, index, 'hora_fin', e.target.value)}
                            className="bg-background/50"
                           />
                        ) : (
                          item.hora_fin
                        )}
                      </TableCell>
                       <TableCell>
                        {isEditing ? (
                           <Input 
                            value={item.materia} 
                            onChange={(e) => handleScheduleChange(currentDayKey, index, 'materia', e.target.value)}
                            className="bg-background/50"
                           />
                        ) : (
                          item.materia
                        )}
                      </TableCell>
                    </TableRow>
                  )
                )}
              </TableBody>
            </Table>
          </CardContent>
          <CardFooter className="flex justify-between items-center pt-6 mt-4 border-t">
            {isEditing ? (
                <div className="flex gap-2">
                    <Button onClick={handleSave} className="bg-green-600 text-white hover:bg-green-700 font-semibold shadow-md" disabled={isSaving}>
                        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                        Guardar
                    </Button>
                    <Button variant="outline" onClick={handleCancel}>
                        <XCircle className="mr-2 h-4 w-4" /> Cancelar
                    </Button>
                </div>
            ) : (
                <Button onClick={handleEdit} className="bg-blue-600 text-white hover:bg-blue-700 font-semibold shadow-md">
                    <Edit className="mr-2 h-4 w-4" /> Editar
                </Button>
            )}
            <div className="text-right">
                <p className="text-xs text-muted-foreground">Última edición por usted</p>
                <p className="text-xs text-muted-foreground">{new Date().toLocaleDateString('es-ES')}</p>
            </div>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}

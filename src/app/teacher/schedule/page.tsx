
'use client';

import { useState, useEffect } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { CalendarClock, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';

type ScheduleEntry = {
  time: string;
  subject: string;
  instructor: string;
};

type ScheduleData = {
  Lunes: ScheduleEntry[];
  Martes: ScheduleEntry[];
  Miercoles: ScheduleEntry[];
  Jueves: ScheduleEntry[];
  Viernes: ScheduleEntry[];
};

const daysOfWeek = [
  { key: 'Lunes', label: 'LUNES' },
  { key: 'Martes', label: 'MARTES' },
  { key: 'Miercoles', label: 'MIÉRCOLES' },
  { key: 'Jueves', label: 'JUEVES' },
  { key: 'Viernes', label: 'VIERNES' },
];

export default function TeacherSchedulePage() {
  const { usuario } = useAuth();
  const { toast } = useToast();
  const [scheduleData, setScheduleData] = useState<ScheduleData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  useEffect(() => {
    async function fetchSchedule(teacherId: string) {
      if (!teacherId) {
        setIsLoading(false);
        return;
      }
      try {
        setIsLoading(true);
        const response = await fetch(`/api/horario/${teacherId}`);
        if (!response.ok) {
          throw new Error('No se pudo cargar el horario.');
        }
        const data: ScheduleData = await response.json();
        setScheduleData(data);
      } catch (error) {
        toast({
          title: "Error al cargar el horario",
          description: "No se pudo obtener el horario desde el servidor.",
          variant: "destructive"
        });
        setScheduleData(null);
      } finally {
        setIsLoading(false);
      }
    }

    if (usuario?.identificador) {
      fetchSchedule(usuario.identificador);
    } else {
      setIsLoading(false);
    }
  }, [usuario, toast]);

  const handleDayChange = (offset: number) => {
    setSelectedDayIndex((prevIndex) => {
      let newIndex = prevIndex + offset;
      if (newIndex < 0) newIndex = daysOfWeek.length - 1;
      if (newIndex >= daysOfWeek.length) newIndex = 0;
      return newIndex;
    });
  };

  const currentDayKey = daysOfWeek[selectedDayIndex].key as keyof ScheduleData;
  const currentSchedule = scheduleData ? scheduleData[currentDayKey] : [];

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <div className="flex items-center gap-3">
          <CalendarClock className="h-7 w-7 text-muted-foreground" />
          <h1 className="text-2xl font-semibold text-foreground">Mi Horario Semanal</h1>
        </div>
        <Separator className="mt-4" />
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <Badge className="w-fit text-base font-semibold px-4 py-1.5 bg-muted text-muted-foreground hover:bg-muted">Mi Carga Académica</Badge>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between border rounded-md p-1 bg-muted/50 mb-6">
            <Button variant="ghost" className="text-muted-foreground" onClick={() => handleDayChange(-1)}>
              Anterior
            </Button>
            <div className="flex-grow text-center">
               <Button variant="default" className="w-32 shadow-md">
                  {daysOfWeek[selectedDayIndex].label}
               </Button>
            </div>
            <Button variant="ghost" className="text-muted-foreground" onClick={() => handleDayChange(1)}>
              Siguiente
            </Button>
          </div>
          
          {isLoading ? (
            <div className="flex justify-center items-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-b-amber-500 hover:bg-transparent">
                  <TableHead className="text-amber-600 dark:text-amber-400 font-semibold">Inicio del periodo</TableHead>
                  <TableHead className="text-amber-600 dark:text-amber-400 font-semibold">Fin del período</TableHead>
                  <TableHead className="text-amber-600 dark:text-amber-400 font-semibold">Sujeto</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentSchedule && currentSchedule.length > 0 ? (
                  currentSchedule.map((item, index) => (
                    <TableRow key={index}>
                      <TableCell>{item.time.split('-')[0]}</TableCell>
                      <TableCell>{item.time.split('-')[1]}</TableCell>
                      <TableCell>{item.subject}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground py-10">
                      No hay clases programadas para este día.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

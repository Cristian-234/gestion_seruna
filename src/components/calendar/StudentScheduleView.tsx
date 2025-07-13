
'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Book, User, CalendarDays } from "lucide-react";

export type ScheduleEntry = {
  time: string;
  subject: string;
  instructor: string;
};

export type ScheduleData = {
  lunes: ScheduleEntry[];
  martes: ScheduleEntry[];
  miercoles: ScheduleEntry[];
  jueves: ScheduleEntry[];
  viernes: ScheduleEntry[];
};

const daysOfWeek = [
  { key: 'lunes', label: 'LUNES' },
  { key: 'martes', label: 'MARTES' },
  { key: 'miercoles', label: 'MIÉRCOLES' },
  { key: 'jueves', label: 'JUEVES' },
  { key: 'viernes', label: 'VIERNES' },
];

interface StudentScheduleViewProps {
  scheduleData: ScheduleData | null;
}

export function StudentScheduleView({ scheduleData }: StudentScheduleViewProps) {
  const [selectedDayIndex, setSelectedDayIndex] = useState(() => {
    const day = new Date().getDay(); // Sunday = 0, Monday = 1...
    return day > 0 && day < 6 ? day - 1 : 0; // Default to Monday if it's weekend
  });

  const handleDayChange = (offset: number) => {
    setSelectedDayIndex((prevIndex) => {
      let newIndex = prevIndex + offset;
      if (newIndex < 0) newIndex = daysOfWeek.length - 1;
      if (newIndex >= daysOfWeek.length) newIndex = 0;
      return newIndex;
    });
  };

  const currentDayKey = daysOfWeek[selectedDayIndex]?.key as keyof ScheduleData;
  const currentSchedule = scheduleData ? scheduleData[currentDayKey] || [] : [];

  return (
    <Card className="shadow-lg animate-fade-in">
      <CardHeader>
        <CardTitle>Horario Semanal</CardTitle>
        <CardDescription>Aquí verás tus clases para cada día de la semana.</CardDescription>
      </CardHeader>
      <CardContent>
          <div className="flex items-center justify-between border rounded-md p-1 bg-muted/50 mb-6">
            <Button variant="ghost" className="text-muted-foreground" onClick={() => handleDayChange(-1)}>
              Anterior
            </Button>
            <div className="flex-grow text-center">
               <Button variant="default" className="w-32 shadow-md">
                  {daysOfWeek[selectedDayIndex]?.label || 'FIN DE SEMANA'}
               </Button>
            </div>
            <Button variant="ghost" className="text-muted-foreground" onClick={() => handleDayChange(1)}>
              Siguiente
            </Button>
          </div>

          <Table>
              <TableHeader>
                  <TableRow>
                      <TableHead>Hora</TableHead>
                      <TableHead>Asignatura</TableHead>
                      <TableHead>Docente</TableHead>
                  </TableRow>
              </TableHeader>
              <TableBody>
                  {currentSchedule.length > 0 ? (
                      currentSchedule.map((entry, index) => (
                          <TableRow key={index} className="hover:bg-muted/50">
                              <TableCell className="font-medium text-primary">{entry.time}</TableCell>
                              <TableCell>
                                  <div className="flex items-center gap-2">
                                      <Book className="h-4 w-4 text-muted-foreground" />
                                      <span>{entry.subject}</span>
                                  </div>
                              </TableCell>
                              <TableCell>
                                   <div className="flex items-center gap-2">
                                      <User className="h-4 w-4 text-muted-foreground" />
                                      <span>{entry.instructor}</span>
                                  </div>
                              </TableCell>
                          </TableRow>
                      ))
                  ) : (
                      <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground py-16">
                            <div className="flex flex-col items-center gap-3">
                              <CalendarDays className="h-10 w-10 opacity-50"/>
                              <span>No tienes clases programadas para este día.</span>
                            </div>
                          </TableCell>
                      </TableRow>
                  )}
              </TableBody>
          </Table>
      </CardContent>
    </Card>
  );
}


'use client';

import { useState, useEffect } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { CalendarClock, Loader2 } from "lucide-react";
import { StudentScheduleView } from "@/components/calendar/StudentScheduleView";
import { useAuth } from '@/hooks/useAuth';
import type { ScheduleData } from '@/components/calendar/StudentScheduleView';

export default function StudentSchedulePage() {
    const { usuario } = useAuth();
    const [scheduleData, setScheduleData] = useState<ScheduleData | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        async function fetchSchedule(studentId: string) {
            if (!studentId) {
                setIsLoading(false);
                return;
            }
            try {
                setIsLoading(true);
                const response = await fetch(`/api/horario/${studentId}`);
                if (!response.ok) {
                    throw new Error('No se pudo cargar el horario.');
                }
                const data: ScheduleData = await response.json();
                setScheduleData(data);
            } catch (error) {
                console.error(error);
                setScheduleData({ lunes: [], martes: [], miercoles: [], jueves: [], viernes: [] }); // Set empty schedule on error
            } finally {
                setIsLoading(false);
            }
        }

        if (usuario?.identificador) {
            fetchSchedule(usuario.identificador);
        } else {
          setIsLoading(false);
        }

    }, [usuario]);


  return (
    <div className="space-y-6">
      <PageTitle title="Mi Horario" subtitle="Tu horario de clases semanal." icon={CalendarClock} />
       {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
      ) : (
        <StudentScheduleView scheduleData={scheduleData} />
      )}
    </div>
  );
}

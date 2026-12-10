
'use client';

import * as React from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AttendanceDoughnutChart, type AttendanceData, type AttendanceStatus } from './AttendanceDoughnutChart';
import { cn } from '@/lib/utils';
import type { ChartConfig } from '@/components/ui/chart';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

const chartConfig = {
    presente: { label: "Presente", color: "hsl(var(--chart-1))" },
    ausente: { label: "Ausente", color: "hsl(var(--chart-2))" },
    tarde: { label: "Tarde", color: "hsl(var(--chart-3))" },
    justificado: { label: "Justificado", color: "hsl(var(--chart-4))" },
} satisfies ChartConfig;

export function DailyAttendanceCalendar({ className }: { className?: string }) {
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(undefined);
  const [attendanceData, setAttendanceData] = React.useState<AttendanceData[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const { toast } = useToast();
  
  React.useEffect(() => {
    setSelectedDate(new Date());
  }, []);

  React.useEffect(() => {
    const fetchAttendanceStats = async (date: Date) => {
      setIsLoading(true);
      try {
        const formattedDate = format(date, 'yyyy-MM-dd');
        const response = await fetch(`/api/asistencia/estadisticas?fecha=${formattedDate}`);
        if (!response.ok) {
          throw new Error('No se pudieron cargar las estadísticas.');
        }
        const responseData: { generalStats?: { estado: string; total: number }[] } = await response.json();
        const stats = responseData.generalStats || [];

        const dataForChart: AttendanceData[] = Object.keys(chartConfig).map(key => {
            const stat = stats.find((s) => s.estado.toLowerCase() === key);
            return {
                status: key as AttendanceStatus,
                students: stat ? stat.total : 0,
                fill: chartConfig[key as keyof typeof chartConfig].color,
            };
        });
        
        setAttendanceData(dataForChart);
      } catch (error) {
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Error al cargar datos.",
          variant: "destructive",
        });
        setAttendanceData([]);
      } finally {
        setIsLoading(false);
      }
    };

    if (selectedDate) {
      fetchAttendanceStats(selectedDate);
    }
  }, [selectedDate, toast]);


  const totalStudents = React.useMemo(() => {
    return attendanceData.reduce((acc, curr) => acc + curr.students, 0)
  }, [attendanceData])

  return (
    <Card className={cn("shadow-lg animate-fade-in flex flex-col", className)}>
      <CardHeader>
        <CardTitle>Resumen de Asistencia Diario</CardTitle>
        <CardDescription>
          {selectedDate
            ? `Estadísticas para ${format(selectedDate, 'PPP', { locale: es })}`
            : 'Seleccione un día del calendario.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-grow grid grid-cols-1 lg:grid-cols-2 gap-4 items-center p-4">
        <div className="flex justify-center">
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={setSelectedDate}
            locale={es}
            className="rounded-md border p-2 shadow-inner bg-muted/20"
            formatters={{
              formatWeekdayName: (day) => format(day, 'EE', { locale: es }).slice(0, 2).toLowerCase(),
            }}
            classNames={{
              day_selected: "bg-accent text-accent-foreground hover:bg-accent/90 focus:bg-accent",
              day_today: "bg-background ring-1 ring-primary",
              head_cell: "text-muted-foreground font-semibold text-xs w-8",
              cell: "h-8 w-8 p-0",
              day: "h-8 w-8",
              caption_label: "text-sm font-semibold",
              nav_button: "h-7 w-7",
            }}
            disabled={isLoading}
          />
        </div>
        <div className="flex flex-col items-center justify-center space-y-4 w-full">
          {isLoading ? (
             <div className="flex items-center justify-center h-full min-h-[250px]">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
             </div>
          ) : (
            <>
              <div className='relative w-full max-w-[180px] aspect-square mx-auto'>
                 <AttendanceDoughnutChart chartData={attendanceData} chartConfig={chartConfig} />
                 <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-3xl font-bold">{totalStudents}</span>
                    <span className="text-xs text-muted-foreground">Estudiantes</span>
                 </div>
              </div>

              <div className="w-full text-xs text-muted-foreground max-w-[220px]">
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                  {attendanceData.map((item) => (
                    <div key={item.status} className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: chartConfig[item.status].color }} />
                      <span className="text-foreground/80 flex-1">{chartConfig[item.status].label}</span>
                      <span className='font-semibold text-foreground'>{item.students}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

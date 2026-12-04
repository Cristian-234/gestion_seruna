'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { AttendanceDoughnutChart, type AttendanceData, type AttendanceStatus } from './AttendanceDoughnutChart';
import type { ChartConfig } from '@/components/ui/chart';

const chartConfig = {
  presente: { label: "Presente", color: "hsl(var(--chart-1))" },
  ausente: { label: "Ausente", color: "hsl(var(--chart-2))" },
  tarde: { label: "Tarde", color: "hsl(var(--chart-3))" },
  justificado: { label: "Justificado", color: "hsl(var(--chart-4))" },
} satisfies ChartConfig;

interface StudentAttendanceChartProps {
    attendanceSummary: {
        Presente: number;
        Ausente: number;
        Tarde: number;
        Justificado: number;
    } | null;
}

export function StudentAttendanceChart({ attendanceSummary }: StudentAttendanceChartProps) {
  
  const chartData: AttendanceData[] = React.useMemo(() => {
      if (!attendanceSummary) {
          return Object.keys(chartConfig).map(status => ({ status: status as AttendanceStatus, students: 0, fill: chartConfig[status as keyof typeof chartConfig].color }));
      }
      return Object.entries(attendanceSummary).map(([status, count]) => ({
          status: status.toLowerCase() as AttendanceStatus,
          students: count,
          fill: chartConfig[status.toLowerCase() as keyof typeof chartConfig]?.color || 'hsl(var(--muted))'
      }));
  }, [attendanceSummary]);

  const totalDays = React.useMemo(() => {
    return chartData.reduce((acc, curr) => acc + curr.students, 0);
  }, [chartData]);
  
  const presentPercentage = React.useMemo(() => {
    if (totalDays === 0) return 0;
  const presentDays = chartData.find(d => d.status === 'presente')?.students || 0;
    return Math.round((presentDays / totalDays) * 100);
  }, [chartData, totalDays]);

  return (
    <Card className="shadow-lg animate-fade-in">
      <CardHeader>
        <CardTitle>Mi Asistencia</CardTitle>
        <CardDescription>Resumen de tu asistencia en el semestre.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
            <div className="relative w-full max-w-[180px] aspect-square mx-auto">
                <AttendanceDoughnutChart chartData={chartData} chartConfig={chartConfig} />
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-3xl font-bold">{presentPercentage}%</span>
                    <span className="text-xs text-muted-foreground">Presente</span>
                </div>
            </div>
            <div className="text-sm text-muted-foreground space-y-2">
                {chartData.map((item) => (
                    <div key={item.status} className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: chartConfig[item.status as keyof typeof chartConfig].color }} />
                        <span className="text-foreground/80 flex-1">{chartConfig[item.status as keyof typeof chartConfig].label}</span>
                        <span className='font-semibold text-foreground'>{item.students} días</span>
                    </div>
                ))}
                <div className="flex items-center gap-2 pt-2 border-t mt-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-transparent" />
                    <span className="text-foreground/80 flex-1 font-bold">Total Días</span>
                    <span className='font-semibold text-foreground'>{totalDays} días</span>
                </div>
            </div>
        </div>
      </CardContent>
    </Card>
  );
}

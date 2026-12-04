
'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { PageTitle } from "@/components/common/PageTitle";
import { Award, Loader2, Save, ChevronLeft } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from "@/hooks/use-toast";
import { useAuth } from '@/hooks/useAuth';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface Student {
  id: string;
  nombre: string;
  url_avatar: string;
}

interface Task {
  id: string;
  titulo: string;
  id_curso: string;
}

interface Grade {
    studentId: string;
    grade: string;
    feedback: string;
}

export default function GradeTaskPage() {
  const { toast } = useToast();
  const { usuario } = useAuth();
  const router = useRouter();
  const params = useParams();
  const taskId = params?.taskId as string | undefined;

  const [task, setTask] = useState<Task | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [grades, setGrades] = useState<Record<string, { grade: string; feedback: string }>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function fetchData() {
      if (!taskId) return;
      setIsLoading(true);
      try {
        // Fetch the specific task by its ID
        const taskResponse = await fetch(`/api/maestros/tareas?taskId=${taskId}`);
        if (!taskResponse.ok) {
            throw new Error('No se pudo encontrar la tarea.');
        }
        const currentTask = await taskResponse.json();
        setTask(currentTask);

        if (currentTask) {
            // Fetch students for the course of that task
            const studentsResponse = await fetch(`/api/maestros/calificaciones?courseId=${currentTask.id_curso}`);
            if (studentsResponse.ok) {
                const studentData = await studentsResponse.json();
                setStudents(studentData);
                // Initialize grades state
                const initialGrades: Record<string, { grade: string; feedback: string }> = {};
                studentData.forEach((s: Student) => {
                    initialGrades[s.id] = { grade: '', feedback: '' };
                });
                setGrades(initialGrades);
            }
        } else {
             throw new Error('Tarea no encontrada en el sistema.');
        }
      } catch (error) {
        toast({ title: "Error", description: (error as Error).message, variant: "destructive" });
        router.push('/teacher/grades');
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
  }, [taskId, router, toast]);

  const handleGradeChange = (studentId: string, field: 'grade' | 'feedback', value: string) => {
    setGrades(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [field]: value
      }
    }));
  };

  const handleSaveGrades = async () => {
    setIsSaving(true);
    
    const gradesData = Object.entries(grades).map(([studentId, data]) => ({
      studentId,
      taskId,
      grade: data.grade ? parseInt(data.grade, 10) : null,
      feedback: data.feedback
    }));

    try {
        const response = await fetch('/api/maestros/calificaciones', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(gradesData)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'No se pudieron guardar las calificaciones.');
        }

        toast({ title: "Calificaciones Guardadas", description: "Las notas han sido registradas exitosamente.", variant: "success" });
        router.push('/teacher/grades');
    } catch (error) {
        toast({ title: "Error al Guardar", description: (error as Error).message, variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  };


  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-10 w-10 animate-spin" /></div>;
  }
  
  if (!task) {
    return <div className="text-center">Tarea no encontrada.</div>;
  }

  return (
    <div className="space-y-6">
      <PageTitle title={`Calificar: ${task.titulo}`} icon={Award}>
        <Button variant="outline" onClick={() => router.back()}>
          <ChevronLeft className="mr-2 h-4 w-4" />
          Volver a Tareas
        </Button>
      </PageTitle>

      <Card>
        <CardHeader>
          <CardTitle>Ingresar Calificaciones</CardTitle>
          <CardDescription>
            Ingrese la nota (sobre 20) y un comentario para cada estudiante.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[250px]">Estudiante</TableHead>
                  <TableHead className="w-[100px]">Nota (/20)</TableHead>
                  <TableHead>Feedback / Comentario</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map(student => (
                  <TableRow key={student.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                            <AvatarImage src={student.url_avatar} alt={student.nombre} data-ai-hint="student avatar" />
                            <AvatarFallback>{student.nombre.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{student.nombre}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input 
                        type="number"
                        min="0"
                        max="20"
                        value={grades[student.id]?.grade || ''}
                        onChange={(e) => handleGradeChange(student.id, 'grade', e.target.value)}
                        className="text-center"
                      />
                    </TableCell>
                    <TableCell>
                      <Textarea 
                        placeholder="Buen trabajo..."
                        value={grades[student.id]?.feedback || ''}
                        onChange={(e) => handleGradeChange(student.id, 'feedback', e.target.value)}
                        className="min-h-[40px]"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
        <CardContent className="flex justify-end pt-6 border-t">
          <Button onClick={handleSaveGrades} disabled={isSaving}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {isSaving ? 'Guardando...' : 'Guardar Calificaciones'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

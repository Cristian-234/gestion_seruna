
'use client';

import { useState, useMemo, useEffect } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useTeachers, type Teacher } from "@/hooks/useTeachers";
import { useCourses, type Course } from "@/hooks/useCourses";
import { NotebookText, ChevronLeft, ChevronRight, Loader2, User, BookOpen } from "lucide-react";
import { Separator } from '@/components/ui/separator';

export default function CourseAssignmentPage() {
  const { toast } = useToast();
  const { teachers, loading: teachersLoading } = useTeachers();
  const { courses, updateCourse, fetchCourses } = useCourses();

  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');

  const selectedTeacher = useMemo(() => {
    return teachers.find(t => t.id === selectedTeacherId);
  }, [teachers, selectedTeacherId]);

  const { assignedCourses, availableCourses } = useMemo(() => {
    if (!selectedTeacherId) {
      return { assignedCourses: [], availableCourses: [] };
    }
    const assigned = courses.filter(c => c.id_instructor === selectedTeacherId);
    const available = courses.filter(c => !c.id_instructor);
    return { assignedCourses: assigned, availableCourses: available };
  }, [courses, selectedTeacherId]);

  const handleAssignment = async (course: Course, assign: boolean) => {
    if (!selectedTeacher) return;
    
    const updateData = assign 
      ? { id_instructor: selectedTeacher.id, instructor: `${selectedTeacher.primer_nombre} ${selectedTeacher.apellido}` }
      : { id_instructor: undefined, instructor: undefined };
      
    try {
      await updateCourse(course.id, updateData);
      toast({
        title: 'Asignación Actualizada',
        description: `El curso '${course.nombre}' ha sido ${assign ? 'asignado' : 'desasignado'}.`,
        variant: 'success'
      });
      // fetchCourses will be called inside updateCourse hook, so no need to call it again.
    } catch (error) {
      toast({
        title: 'Error de Asignación',
        description: `No se pudo ${assign ? 'asignar' : 'desasignar'} el curso.`,
        variant: 'destructive'
      });
    }
  };

  const CourseList = ({ listCourses, onAssign, buttonIcon, buttonText }: { listCourses: Course[], onAssign: (course: Course) => void, buttonIcon: React.ReactNode, buttonText: string }) => {
    if (listCourses.length === 0) {
      return <p className="text-sm text-center text-muted-foreground py-4">No hay cursos en esta lista.</p>;
    }

    return (
      <ul className="space-y-2">
        {listCourses.map(course => (
          <li key={course.id} className="flex items-center justify-between p-2 bg-card rounded-md border">
            <div>
              <p className="font-medium text-sm text-foreground">{course.nombre}</p>
              <p className="text-xs text-muted-foreground">{course.codigo} - {course.nivel} {course.grado}º</p>
            </div>
            <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => onAssign(course)}>
              {buttonIcon}
              <span className="sr-only">{buttonText}</span>
            </Button>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="space-y-6">
      <PageTitle title="Asignación de Cursos a Docentes" subtitle="Asigne la carga académica a cada docente." icon={NotebookText} />
      
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>1. Seleccionar Docente</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 max-w-md">
            <Label htmlFor="teacher-select">Docente</Label>
            <Select value={selectedTeacherId} onValueChange={setSelectedTeacherId} disabled={teachersLoading}>
              <SelectTrigger id="teacher-select">
                <SelectValue placeholder={teachersLoading ? 'Cargando docentes...' : 'Seleccionar un docente'} />
              </SelectTrigger>
              <SelectContent>
                {teachers.map(teacher => (
                  <SelectItem key={teacher.id} value={teacher.id}>
                    {teacher.primer_nombre} {teacher.apellido}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {selectedTeacherId && (
        <Card className="shadow-lg animate-fade-in">
          <CardHeader>
            <CardTitle>2. Gestionar Cursos para: {selectedTeacher?.primer_nombre} {selectedTeacher?.apellido}</CardTitle>
            <CardDescription>Asigne o desasigne cursos para el docente seleccionado.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            <div className="space-y-3">
              <h3 className="font-semibold flex items-center gap-2"><BookOpen className="h-5 w-5 text-primary"/> Cursos Disponibles</h3>
              <Separator />
              <div className="border rounded-lg p-3 h-96 overflow-y-auto bg-muted/30">
                <CourseList 
                  listCourses={availableCourses}
                  onAssign={(course) => handleAssignment(course, true)}
                  buttonIcon={<ChevronRight className="h-4 w-4" />}
                  buttonText="Asignar curso"
                />
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold flex items-center gap-2"><User className="h-5 w-5 text-green-600"/> Cursos Asignados</h3>
              <Separator />
              <div className="border rounded-lg p-3 h-96 overflow-y-auto bg-muted/30">
                <CourseList 
                  listCourses={assignedCourses}
                  onAssign={(course) => handleAssignment(course, false)}
                  buttonIcon={<ChevronLeft className="h-4 w-4" />}
                  buttonText="Desasignar curso"
                />
              </div>
            </div>

          </CardContent>
        </Card>
      )}
    </div>
  );
}

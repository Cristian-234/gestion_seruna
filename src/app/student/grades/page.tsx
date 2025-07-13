'use client';

import { useState, useEffect } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { Award, Loader2 } from "lucide-react";
import { GradesView } from "./GradesView";
import { useAuth } from '@/hooks/useAuth';

export interface GradeEntry {
  nombre_curso: string;
  codigo_curso: string;
  nota_final: number;
};

export interface BimesterGrades {
  bimestre: number;
  grades: GradeEntry[];
  average: number;
};

export default function StudentGradesPage() {
  const { usuario } = useAuth();
  const [studentGrades, setStudentGrades] = useState<BimesterGrades[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function getStudentGrades(studentId: string) {
      if (!studentId) {
        setIsLoading(false);
        return;
      }
      
      setIsLoading(true);
      try {
        const response = await fetch(`/api/estudiantes/${studentId}/calificaciones`);
        if (!response.ok) {
          throw new Error('No se pudieron cargar las calificaciones.');
        }
        const data: BimesterGrades[] = await response.json();
        setStudentGrades(data);
      } catch (error) {
        console.error(error);
        setStudentGrades([]);
      } finally {
        setIsLoading(false);
      }
    }

    if (usuario?.identificador) {
      getStudentGrades(usuario.identificador);
    } else {
      setIsLoading(false);
    }
  }, [usuario]);
  
  return (
    <div className="space-y-6">
      <PageTitle title="Mis Calificaciones" subtitle="Consulta tu reporte de notas por bimestre." icon={Award} />
      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
      ) : (
        <GradesView studentGrades={studentGrades} studentId={usuario?.identificador || ''} />
      )}
    </div>
  );
}


'use client';

import { useState } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { Award, Printer, FileDown } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from '@/components/ui/separator';
import { getConnection } from "@/lib/db";
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { unstable_noStore as noStore } from 'next/cache';

const MOCKED_STUDENT_ID = 'S001';

interface GradeEntry {
  nombre_curso: string;
  codigo_curso: string;
  nota_final: number;
};

interface BimesterGrades {
  bimestre: number;
  grades: GradeEntry[];
  average: number;
};

async function getStudentGrades(studentId: string): Promise<BimesterGrades[]> {
  noStore();
  const conn = await getConnection();
  try {
    const [bimesters]: any[] = await conn.query(
      'SELECT id, bimestre, promedio FROM notas_bimestre WHERE id_estudiante = ? ORDER BY bimestre ASC',
      [studentId]
    );

    const gradesData: BimesterGrades[] = [];

    for (const bimester of bimesters) {
      const [grades]: any[] = await conn.query(
        'SELECT nombre_curso, codigo_curso, nota_final FROM entradas_notas WHERE id_nota_bimestre = ?',
        [bimester.id]
      );
      
      gradesData.push({
        bimestre: bimester.bimestre,
        grades: grades.map((g: any) => ({
            courseName: g.nombre_curso,
            courseCode: g.codigo_curso,
            finalGrade: g.nota_final
        })),
        average: parseFloat(bimester.promedio),
      });
    }

    return gradesData;
  } finally {
    conn.release();
  }
}

export default async function StudentGradesPage() {
  const studentGrades = await getStudentGrades(MOCKED_STUDENT_ID);
  
  return (
    <>
      <div className="space-y-6">
        <PageTitle title="Mis Calificaciones" subtitle="Consulta tu reporte de notas por bimestre." icon={Award}>
            <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => window.print()}>
                    <Printer className="mr-2 h-4 w-4" />
                    Imprimir
                </Button>
            </div>
        </PageTitle>

        <div id="printable-area" className="space-y-8">
            <div className="print:block hidden text-center mb-8">
                <h1 className="text-2xl font-bold">Reporte de Calificaciones</h1>
                <p className="text-lg">Estudiante: {MOCKED_STUDENT_ID}</p>
            </div>
          {studentGrades.length > 0 ? studentGrades.map((bimesterData) => (
             <Card key={bimesterData.bimestre} className="shadow-lg animate-fade-in print:shadow-none print:border-none">
              <CardHeader>
                <CardTitle>Bimestre {bimesterData.bimestre}</CardTitle>
                <CardDescription>Calificaciones finales del período.</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Curso</TableHead>
                      <TableHead>Código</TableHead>
                      <TableHead className="text-center font-bold text-primary">Nota Final</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bimesterData.grades.map((grade) => (
                       <TableRow key={grade.codigo_curso}>
                        <TableCell className="font-medium">{grade.nombre_curso}</TableCell>
                        <TableCell className="text-muted-foreground">{grade.codigo_curso}</TableCell>
                        <TableCell className={`text-center font-bold text-lg ${grade.nota_final < 11 ? 'text-destructive' : 'text-foreground'}`}>
                            {grade.nota_final}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Separator className="my-4" />
                <div className="text-right">
                    <p className="text-md font-semibold text-foreground">
                        Promedio del Bimestre: <span className="text-primary text-lg">{bimesterData.average.toFixed(2)}</span>
                    </p>
                </div>
              </CardContent>
            </Card>
          )) : (
            <Card className="text-center py-12">
              <CardHeader>
                <Award className="mx-auto h-12 w-12 text-muted-foreground" />
                <CardTitle className="mt-4">Sin Calificaciones</CardTitle>
                <CardDescription>Aún no se han registrado calificaciones para ti.</CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>
      </div>
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-area, #printable-area * {
            visibility: visible;
          }
          #printable-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .no-print {
            display: none;
          }
        }
      `}</style>
    </>
  );
}

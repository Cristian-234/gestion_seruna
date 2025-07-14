
'use client';

import { useState, useMemo } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { ClipboardEdit, Search, Printer, Save, CheckCircle, Loader2, XCircle, BookOpen } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { useStudents } from '@/hooks/useStudents';
import { useEnrollment } from '@/hooks/useEnrollment';
import { useStudentCourses } from '@/hooks/useCourses';


declare module 'jspdf' {
    interface jsPDF {
      autoTable: (options: any) => jsPDF;
      lastAutoTable: { finalY: number };
    }
}

export default function EnrollmentPage() {
  const { toast } = useToast();
  const { students, loading: loadingStudents, fetchStudents } = useStudents();
  const [searchTerm, setSearchTerm] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [selectedCourses, setSelectedCourses] = useState<Set<string>>(new Set());
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const { courses: enrolledCourses, fetchCourses: fetchEnrolledCourses } = useStudentCourses(selectedStudent?.id || '');
  const { enrollStudent, fetchEnrollments } = useEnrollment(selectedStudent?.id || '');

  const [allCourses, setAllCourses] = useState<any[]>([]);
  const [loadingAllCourses, setLoadingAllCourses] = useState(false);
  const fetchAllCourses = async () => {
    setLoadingAllCourses(true);
    try {
      const res = await fetch('/api/cursos');
      const data = await res.json();
      setAllCourses(data);
    } finally {
      setLoadingAllCourses(false);
    }
  };

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      toast({ title: "Empty search", description: "Please enter a name or ID to search.", variant: "destructive" });
      return;
    }
    setIsSearching(true);
    try {
      await fetchStudents(searchTerm);
      setSearchResults(students.filter(student =>
        (student.nombre + ' ' + student.apellido).toLowerCase().includes(searchTerm.toLowerCase()) ||
        String(student.id).toLowerCase().includes(searchTerm.toLowerCase())
      ));
      setSelectedStudent(null);
      setIsEnrolled(false);
    } catch (error) {
      toast({ title: "Search error", description: "An error occurred while searching for students. Please try again.", variant: "destructive" });
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectStudent = (student: any) => {
    setSelectedStudent(student);
    setIsEnrolled(false);
    setSelectedCourses(new Set());
    fetchAllCourses();
    fetchEnrolledCourses();
  };

  const resetSelection = () => {
    setSearchTerm('');
    setSearchResults([]);
    setSelectedStudent(null);
    setIsEnrolled(false);
    setSelectedCourses(new Set());
  };

  const getStudentClassId = (student: any) => {
    if (!student) return null;
    const nivel = student.nivel?.toLowerCase();
    const grado = student.grado;
    
    if (nivel === 'primaria') {
      return `${grado}-pri`;
    } else if (nivel === 'secundaria') {
      return `${grado}-sec`;
    }
    return null;
  };

  const availableCourses = useMemo(() => {
    if (!selectedStudent || loadingAllCourses) return [];
    const enrolledIds = new Set(enrolledCourses.map(c => String(c.id)));
    const studentClassId = getStudentClassId(selectedStudent);
    
    return allCourses.filter(c => 
      !enrolledIds.has(String(c.id)) && 
      String(c.id_clase) === String(studentClassId)
    );
  }, [selectedStudent, allCourses, enrolledCourses, loadingAllCourses]);

  const handleCourseToggle = (courseId: string) => {
    setSelectedCourses(prev => {
      const newSet = new Set(prev);
      if (newSet.has(courseId)) {
        newSet.delete(courseId);
      } else {
        newSet.add(courseId);
      }
      return newSet;
    });
  };

  const handleSaveEnrollment = async () => {
    if (!selectedStudent) return;
    setIsSaving(true);
    let anyAlreadyEnrolled = false;
    let anySuccess = false;
    try {
      for (const courseId of selectedCourses) {
        try {
          await enrollStudent(courseId);
          anySuccess = true;
        } catch (err: any) {
          const msg = typeof err === 'object' && err !== null && 'message' in err ? (err as any).message : String(err);
          if (msg.includes('ya está inscrito')) {
            anyAlreadyEnrolled = true;
          } else {
            throw err;
          }
        }
      }
      if (anyAlreadyEnrolled && anySuccess) {
        toast({
          title: "Algunos cursos ya estaban inscritos",
          description: "El estudiante ya estaba inscrito en uno o más de los cursos seleccionados. Los demás se inscribieron correctamente.",
          variant: "destructive"
        });
      } else if (anyAlreadyEnrolled) {
        toast({
          title: "Curso ya inscrito",
          description: "El estudiante ya está inscrito en todos los cursos seleccionados.",
          variant: "destructive"
        });
      } else {
        toast({
          title: "Matrícula guardada",
          description: `Estudiante ${selectedStudent.nombre} matriculado correctamente.`,
          variant: "success"
        });
      }
      setIsEnrolled(true);
      await fetchEnrolledCourses();
      setSelectedCourses(new Set());
    } catch (error) {
      toast({
        title: "Error al guardar",
        description: `No se pudo guardar la matrícula. Intente de nuevo.`,
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };
  
  const handlePrint = () => {
    if (!selectedStudent) return;
    const doc = new jsPDF();
    const studentClassId = getStudentClassId(selectedStudent);
    const enrolledCoursesDetails = enrolledCourses.filter(
      c => String(c.id_clase) === String(studentClassId)
    );
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 15;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(40, 52, 71);
    doc.text("Sofía Educa", margin, 20);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text("Sistema Integral de Aprendizaje", margin, 26);
    doc.setDrawColor(64, 181, 246);
    doc.setLineWidth(1);
    doc.line(margin, 32, pageW - margin, 32);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(40, 52, 71);
    doc.text("Ficha de Matrícula", pageW / 2, 45, { align: 'center' });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Fecha de Emisión: ${new Date().toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' })}`, pageW - margin, 55, { align: 'right' });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(40, 52, 71);
    doc.text("1. Datos del Estudiante", margin, 65);
    const studentInfo = [
      ["Nombre Completo:", selectedStudent.nombre + ' ' + selectedStudent.apellido],
      ["ID de Estudiante:", selectedStudent.id],
      ["Grado y Sección:", `${selectedStudent.grado} - Sección ${selectedStudent.seccion}`],
      ["Fecha de Nacimiento:", new Date(selectedStudent.fecha_nacimiento || '').toLocaleDateString('es-ES')],
    ];
    doc.autoTable({
        startY: 70,
        body: studentInfo,
        theme: 'plain',
        styles: { cellPadding: 1.5, fontSize: 10, halign: 'left' },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 50, textColor: [40, 52, 71] } },
        margin: { left: margin },
    });
    let lastY = doc.lastAutoTable.finalY;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(40, 52, 71);
    doc.text("2. Datos del Apoderado", margin, lastY + 10);
    const guardianInfo = [
      ["Nombre del Apoderado:", selectedStudent.nombre_tutor || 'N/A'],
      ["Contacto del Apoderado:", selectedStudent.contacto_tutor || 'N/A'],
    ];
    doc.autoTable({
        startY: lastY + 15,
        body: guardianInfo,
        theme: 'plain',
        styles: { cellPadding: 1.5, fontSize: 10, halign: 'left' },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 50, textColor: [40, 52, 71] } },
        margin: { left: margin },
    });
    lastY = doc.lastAutoTable.finalY;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(40, 52, 71);
    doc.text("3. Cursos Matriculados", margin, lastY + 15);
    if (enrolledCoursesDetails.length > 0) {
      doc.autoTable({
          startY: lastY + 20,
          head: [['#', 'Código', 'Nombre del Curso', 'Docente']],
          body: enrolledCoursesDetails.map((course, index) => [
              index + 1,
              course.codigo || 'N/A',
              course.nombre || 'N/A',
              course.instructor || 'N/A'
          ]),
          theme: 'striped',
          headStyles: { 
            fillColor: [45, 62, 80],
            textColor: [255, 255, 255], 
            fontStyle: 'bold' 
          },
          alternateRowStyles: { fillColor: [240, 244, 248] },
          margin: { left: margin, right: margin }
      });
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text("No hay cursos matriculados en este momento.", margin, lastY + 25);
      lastY = lastY + 30;
    }
    if (enrolledCoursesDetails.length > 0) {
      lastY = doc.lastAutoTable.finalY;
    }
    const signatureY = lastY + 30 > pageH - 40 ? pageH - 50 : lastY + 30;
    doc.setLineWidth(0.5);
    doc.setDrawColor(150);
    doc.line(margin + 10, signatureY, margin + 70, signatureY);
    doc.line(pageW - margin - 70, signatureY, pageW - margin - 10, signatureY);
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text("Firma del Apoderado", margin + 40, signatureY + 5, { align: 'center' });
    doc.text("Firma de Administración", pageW - margin - 40, signatureY + 5, { align: 'center' });
    doc.setLineWidth(0.2);
    doc.setDrawColor(200);
    doc.line(margin, pageH - 20, pageW - margin, pageH - 20);
    doc.setFontSize(8);
    doc.text(`Documento generado el ${new Date().toLocaleString('es-ES')}`, pageW/2, pageH - 15, { align: 'center' });
    doc.text("Sofía Educa - Compromiso con la Excelencia", pageW/2, pageH - 10, { align: 'center' });
    doc.save(`ficha_matricula_${selectedStudent.id}.pdf`);
  };

  return (
    <div className="space-y-6">
      <PageTitle title="Módulo de Matrículas" subtitle="Busque un estudiante para matricularlo en sus cursos." icon={ClipboardEdit} />
      
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Search className="h-5 w-5" /> Buscar Estudiante</CardTitle>
          <CardDescription>Ingrese el nombre, apellido o ID del estudiante para iniciar el proceso de matrícula.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input 
              placeholder="Buscar estudiante..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              disabled={!!selectedStudent}
            />
            <Button onClick={handleSearch} disabled={isSearching || !!selectedStudent}>
              {isSearching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
              Buscar
            </Button>
            {selectedStudent && (
                <Button variant="destructive" onClick={resetSelection}>
                  <XCircle className="mr-2 h-4 w-4" />
                  Limpiar
                </Button>
            )}
          </div>
        </CardContent>
      </Card>
      
      {searchResults.length > 0 && !selectedStudent ? (
        <Card className="shadow-lg animate-fade-in">
          <CardHeader>
            <CardTitle>Resultados de la Búsqueda</CardTitle>
            <CardDescription>
              Se encontraron {searchResults.length} estudiantes. Seleccione uno para continuar.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0 max-h-60 overflow-y-auto">
            <div className="border-t">
              {searchResults.map(student => (
                <div key={student.id} onClick={() => handleSelectStudent(student)} className="flex items-center gap-3 p-3 hover:bg-muted cursor-pointer border-b last:border-b-0">
                  <Avatar>
                    <AvatarImage src={student.url_avatar} data-ai-hint="student avatar"/>
                    <AvatarFallback>{(student.nombre || '').slice(0,2)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{student.nombre + ' ' + student.apellido}</p>
                    <p className="text-sm text-muted-foreground">{student.id} - {student.grado}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : selectedStudent ? (
        <Card className="shadow-lg animate-fade-in">
          <CardHeader>
            <CardTitle>Cursos para {selectedStudent.nombre + ' ' + selectedStudent.apellido}</CardTitle>
            <CardDescription>
              Grado: <span className="font-semibold text-primary">{selectedStudent.grado}</span>. Seleccione los cursos en los que desea matricular al estudiante.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isEnrolled && (
                <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-md flex items-center gap-3 text-green-700 dark:text-green-300">
                    <CheckCircle className="h-5 w-5" />
                    <p className="font-medium">¡Matrícula guardada con éxito!</p>
                </div>
            )}
            {availableCourses.length > 0 ? (
              availableCourses.map(course => (
                <div key={course.id} className="flex items-center space-x-3 p-3 border rounded-md bg-card hover:bg-muted/50">
                  <Checkbox 
                      id={`course-${course.id}`}
                      checked={selectedCourses.has(course.id)}
                      onCheckedChange={() => handleCourseToggle(course.id)}
                      disabled={isSaving || isEnrolled}
                  />
                  <Label htmlFor={`course-${course.id}`} className="flex-1 cursor-pointer">
                    <p className="font-medium text-foreground">{course.nombre} ({course.codigo})</p>
                    <p className="text-sm text-muted-foreground">Docente: {course.instructor}</p>
                  </Label>
                </div>
              ))
            ) : (
                <div className="text-center text-muted-foreground py-8 flex flex-col items-center gap-3">
                    <BookOpen className="h-10 w-10 text-muted-foreground/50"/>
                    <span>No hay cursos disponibles para este grado.</span>
                </div>
            )}
          </CardContent>
          <CardFooter className="flex justify-start gap-2 border-t pt-4">
            <Button onClick={handleSaveEnrollment} disabled={isSaving || isEnrolled}>
                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                {isSaving ? "Guardando..." : "Guardar Matrícula"}
            </Button>
            {isEnrolled && (
              <Button variant="outline" onClick={handlePrint}>
                <Printer className="mr-2 h-4 w-4" />
                Imprimir Ficha
              </Button>
            )}
          </CardFooter>
        </Card>
      ) : null}

    </div>
  );
}

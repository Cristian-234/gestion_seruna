
'use client';

import { useState } from "react";
import { PageTitle } from "@/components/common/PageTitle";
import { 
  Award, 
  Search, 
  Database,
  Printer,
  FileDown,
  Loader2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useCalificaciones } from "@/hooks/useCalificaciones";
import { initialConfig } from "@/lib/config";
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { useEffect } from "react";


declare module 'jspdf' {
    interface jsPDF {
      autoTable: (options: any) => jsPDF;
      lastAutoTable: { finalY: number };
    }
}

const primaryGrades = Array.from({ length: 6 }, (_, i) => ({ value: (i + 1).toString(), label: `${i + 1}º` }));
const secondaryGrades = Array.from({ length: 5 }, (_, i) => ({ value: (i + 1).toString(), label: `${i + 1}º` }));

export default function QualificationsPage() {
  const { toast } = useToast();
  const { obtenerOpcionesFiltros, obtenerReporteClase, loading, error } = useCalificaciones();
  
  const [opciones, setOpciones] = useState<{ niveles: string[], grados: string[], secciones: string[], sesiones: string[] }>({ niveles: [], grados: [], secciones: [], sesiones: [] });
  const [selectedLevel, setSelectedLevel] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedSession, setSelectedSession] = useState('');
  const [reportData, setReportData] = useState<any | null>(null);

  useEffect(() => {
    const cargarOpciones = async () => {
      const data = await obtenerOpcionesFiltros();
      if (data) {
        setOpciones(data);
        if (data.sesiones && data.sesiones.length > 0) {
          setSelectedSession(data.sesiones[0]);
        }
      }
    };
    cargarOpciones();
  }, [obtenerOpcionesFiltros]);

  const handleSearchReport = async () => {
    if (!selectedLevel || !selectedGrade || !selectedSection || !selectedSession) {
        toast({
            title: "Filtro Incompleto",
            description: "Por favor, seleccione todos los filtros para generar el reporte.",
            variant: "destructive"
        });
        return;
    }
    const data = await obtenerReporteClase({
        nivel: selectedLevel,
        grado: selectedGrade,
        seccion: selectedSection,
        sesion: selectedSession,
    });
    setReportData(data);
    if (!data) {
       toast({
        title: "Sin resultados",
        description: error || "No se encontraron datos para la selección.",
        variant: "info",
      });
    }
  };

  const handleExportPDF = () => {
    if (!reportData) {
      toast({
        title: "No hay datos para exportar",
        variant: "destructive",
      });
      return;
    }

    const doc = new jsPDF();
    const tableHead = [["#", "Estudiante", ...reportData.materias]];
    const tableBody = reportData.estudiantes.map((est: any, index: number) => [
      index + 1,
      est.nombre,
      ...est.calificaciones.map((score: number | null) => score?.toString() ?? 'N/A')
    ]);

    doc.setFontSize(18);
    doc.text(`Reporte de Calificaciones - ${reportData.clase}`, 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Sesión: ${selectedSession} | Sección: ${selectedSection}`, 14, 28);
    doc.text(`Generado: ${new Date().toLocaleDateString('es-ES')}`, 200, 28, { align: 'right' });
    
    doc.autoTable({
      head: tableHead,
      body: tableBody,
      startY: 35,
      theme: 'grid',
      headStyles: { fillColor: [22, 163, 74] } // A green color
    });
    
    const finalY = doc.lastAutoTable.finalY + 20;
    doc.setFontSize(10);
    doc.text("________________________", 14, finalY);
    doc.text("Firma del Director(a)", 14, finalY + 5);


    doc.save(`reporte_${reportData.clase.replace(/\s/g, '_')}_${selectedSection}.pdf`);
  };
  
  const handlePrint = () => {
      window.print();
  }

  return (
    <div className="space-y-6">
      <PageTitle title="Reporte de Calificaciones" subtitle="Genere reportes de calificaciones consolidados por clase." icon={Award}>
          <div className="flex items-center gap-2">
            {reportData && (
                <>
                <Button variant="outline" onClick={handlePrint} className="no-print">
                    <Printer className="mr-2 h-4 w-4" />
                    Imprimir
                </Button>
                <Button onClick={handleExportPDF} className="no-print">
                    <FileDown className="mr-2 h-4 w-4" />
                    Exportar a PDF
                </Button>
                </>
            )}
          </div>
      </PageTitle>

      <Card className="shadow-lg no-print">
        <CardHeader>
          <CardTitle className="text-lg">Filtros del Reporte</CardTitle>
          <CardDescription>Seleccione los parámetros para generar el reporte de una clase específica.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 items-end">
            <div className="grid gap-2">
              <Label htmlFor="level-select">Nivel</Label>
              <Select value={selectedLevel} onValueChange={(value) => {
                  setSelectedLevel(value);
                  setSelectedGrade('');
                  setReportData(null);
              }}>
                <SelectTrigger id="level-select"><SelectValue placeholder="-- Nivel --"/></SelectTrigger>
                <SelectContent>
                  {opciones.niveles.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="grade-select">Grado</Label>
              <Select value={selectedGrade} onValueChange={setSelectedGrade} disabled={!selectedLevel}>
                <SelectTrigger id="grade-select"><SelectValue placeholder={!selectedLevel ? "Seleccione nivel" : "-- Grado --"} /></SelectTrigger>
                <SelectContent>
                  {selectedLevel === 'Primaria' && primaryGrades.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                  {selectedLevel === 'Secundaria' && secondaryGrades.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="section-select">Sección</Label>
              <Select value={selectedSection} onValueChange={setSelectedSection}>
                <SelectTrigger id="section-select"><SelectValue placeholder="-- Sección --"/></SelectTrigger>
                <SelectContent>
                  {opciones.secciones.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="session-select">Sesión</Label>
              <Select value={selectedSession} onValueChange={setSelectedSession}>
                <SelectTrigger id="session-select"><SelectValue placeholder="-- Sesión --"/></SelectTrigger>
                <SelectContent>
                  {opciones.sesiones.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full lg:w-auto" onClick={handleSearchReport} disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Search className="mr-2 h-4 w-4" />}
              Generar
            </Button>
          </div>
        </CardContent>
      </Card>
      
      <div id="report-printable-area">
        {loading ? (
            <div className="flex justify-center items-center py-20">
                <Loader2 className="h-10 w-10 animate-spin text-primary"/>
            </div>
        ) : reportData ? (
          <Card className="shadow-lg animate-fade-in mt-6 print-container">
             <div className="print:block hidden text-center mb-4">
                <h2 className="text-xl font-bold">{initialConfig.name} - Reporte de Calificaciones</h2>
                <p className="text-md">Clase: {reportData.clase} - Sección {selectedSection} | Sesión: {selectedSession}</p>
            </div>
            <CardHeader className="flex flex-row justify-between items-center print:hidden">
              <div>
                <CardTitle className="text-xl">Reporte: {reportData.clase}</CardTitle>
                <CardDescription>Mostrando {reportData.estudiantes.length} estudiantes.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">#</TableHead>
                    <TableHead>Estudiante</TableHead>
                    {reportData.materias.map((subject: string) => (
                      <TableHead key={subject} className="text-center">{subject}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportData.estudiantes.map((grade: any, index: number) => (
                    <TableRow key={grade.id_estudiante}>
                      <TableCell>{index + 1}</TableCell>
                      <TableCell className="font-medium">{grade.nombre}</TableCell>
                      {grade.calificaciones.map((score: number | null, scoreIndex: number) => (
                        <TableCell key={scoreIndex} className={`text-center font-medium ${score !== null && score < 11 ? 'text-destructive' : ''}`}>
                          {score ?? '--'}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ) : (
          <Card className="shadow-lg mt-6">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="p-4 bg-accent/20 rounded-full mb-4">
                <Database className="h-12 w-12 text-accent" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">Sin reporte para mostrar</h3>
              <p className="text-sm text-muted-foreground">Seleccione los filtros y genere un reporte.</p>
            </CardContent>
          </Card>
        )}
      </div>

       <style jsx global>{`
        @media print {
            body * {
                visibility: hidden;
            }
            #report-printable-area, #report-printable-area * {
                visibility: visible;
            }
            #report-printable-area {
                position: absolute;
                left: 0;
                top: 0;
                width: 100%;
            }
            .no-print {
                display: none;
            }
            .print-container {
                border: none !important;
                box-shadow: none !important;
            }
        }
      `}</style>
    </div>
  );
}


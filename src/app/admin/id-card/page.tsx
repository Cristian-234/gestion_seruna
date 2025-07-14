'use client';

import { useState, useMemo } from 'react';
import { PageTitle } from '@/components/common/PageTitle';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useStudents, type Student } from '@/hooks/useStudents';
import { Loader2, Palette, Download, CreditCard } from 'lucide-react';
import { StudentIdCard } from '@/components/id-card/StudentIdCard';
import html2canvas from 'html2canvas';

export default function IdCardGeneratorPage() {
  const { students, loading: studentsLoading } = useStudents();
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [primaryColor, setPrimaryColor] = useState('#006466');
  const [secondaryColor, setSecondaryColor] = useState('#4d9d9c');
  const [backgroundColor, setBackgroundColor] = useState('#f8f9fa');
  const [textColor, setTextColor] = useState('#0a3642');
  const [isDownloading, setIsDownloading] = useState(false);

  const classes = useMemo(() => {
    const classSet = new Set(students.map(s => s.clase_display).filter(Boolean));
    return Array.from(classSet);
  }, [students]);

  const [selectedClass, setSelectedClass] = useState('');

  const studentsInClass = useMemo(() => {
    if (!selectedClass) return [];
    return students.filter(s => s.clase_display === selectedClass);
  }, [students, selectedClass]);
  
  const handleSelectStudent = (studentId: string) => {
    const student = students.find(s => s.id === studentId) || null;
    setSelectedStudent(student);
  }

  const handleDownload = () => {
    const cardElement = document.getElementById('id-card-preview');
    if (cardElement) {
      setIsDownloading(true);
      html2canvas(cardElement, {
        scale: 3, // Increase scale for better resolution
        useCORS: true,
        backgroundColor: null,
      }).then(canvas => {
        const link = document.createElement('a');
        link.download = `carnet_${selectedStudent?.id || 'estudiante'}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        setIsDownloading(false);
      }).catch(err => {
        console.error("Error generating image:", err);
        setIsDownloading(false);
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageTitle title="Generador de Carnet de Estudiante" subtitle="Cree, personalice y descargue los carnets de los estudiantes." icon={CreditCard} />
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>1. Seleccionar Estudiante</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="class-select">Clase</Label>
                <Select onValueChange={setSelectedClass} disabled={studentsLoading}>
                  <SelectTrigger id="class-select">
                    <SelectValue placeholder={studentsLoading ? "Cargando..." : "Seleccionar clase"} />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="student-select">Estudiante</Label>
                <Select onValueChange={handleSelectStudent} disabled={!selectedClass}>
                  <SelectTrigger id="student-select">
                    <SelectValue placeholder={!selectedClass ? "Seleccione una clase" : "Seleccionar estudiante"} />
                  </SelectTrigger>
                  <SelectContent>
                    {studentsInClass.map(s => <SelectItem key={s.id} value={s.id}>{s.nombre}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
           <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Palette className="h-5 w-5" /> 2. Personalizar Plantilla</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="primary-color">Color Primario (Encabezado)</Label>
                <Input id="primary-color" type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="secondary-color">Color Secundario (Acentos)</Label>
                <Input id="secondary-color" type="color" value={secondaryColor} onChange={e => setSecondaryColor(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="bg-color">Color de Fondo</Label>
                <Input id="bg-color" type="color" value={backgroundColor} onChange={e => setBackgroundColor(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="text-color">Color de Texto Principal</Label>
                <Input id="text-color" type="color" value={textColor} onChange={e => setTextColor(e.target.value)} />
              </div>
            </CardContent>
          </Card>
           <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>3. Descargar Carnet</CardTitle>
              <CardDescription>
                Descargue el carnet generado como una imagen de alta calidad.
              </CardDescription>
            </CardHeader>
            <CardContent>
                <Button className="w-full" onClick={handleDownload} disabled={!selectedStudent || isDownloading}>
                  {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                  {isDownloading ? 'Generando...' : 'Descargar como PNG'}
                </Button>
            </CardContent>
          </Card>
        </div>

        <div id="id-card-preview" className="lg:col-span-2 flex items-center justify-center p-4 bg-muted/50 rounded-lg">
            <StudentIdCard 
                student={selectedStudent} 
                colors={{ primary: primaryColor, secondary: secondaryColor, background: backgroundColor, text: textColor }}
            />
        </div>
      </div>
    </div>
  );
}

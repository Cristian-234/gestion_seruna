'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { PageTitle } from '@/components/common/PageTitle';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { Student } from '@/hooks/useStudents';
import { Loader2, Palette, Download, CreditCard, UploadCloud, Info, Phone, Globe, MapPin, Search } from 'lucide-react';
import { StudentIdCard } from '@/components/id-card/StudentIdCard';
import { StudentIdCardBack } from '@/components/id-card/StudentIdCardBack';
import { useCalificaciones } from '@/hooks/useCalificaciones';
import { useToast } from '@/hooks/use-toast';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const primaryGrades = Array.from({ length: 6 }, (_, i) => ({ value: (i + 1).toString(), label: `${i + 1}º Primaria` }));
const secondaryGrades = Array.from({ length: 5 }, (_, i) => ({ value: (i + 1).toString(), label: `${i + 1}º Secundaria` }));

export default function IdCardGeneratorPage() {
  const { toast } = useToast();
  const { obtenerOpcionesFiltros, obtenerEstudiantes, loading: studentsLoading } = useCalificaciones();
  
  const [opciones, setOpciones] = useState<{ niveles: string[], grados: string[], secciones: string[] }>({ niveles: [], grados: [], secciones: [] });
  const [students, setStudents] = useState<Student[]>([]);
  
  // Filter state
  const [selectedLevel, setSelectedLevel] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');

  // Customization state
  const [logo, setLogo] = useState<string | null>('/logo-placeholder.png');
  const [backsideText, setBacksideText] = useState('Al utilizar esta tarjeta, el estudiante consiente en adherirse a las normas, regulaciones y código de conducta establecidos por SOFIA EDUCA. Esto implica que el estudiante se compromete a respetar todas las disposiciones y políticas estipuladas por la empresa, las cuales han sido diseñadas para garantizar un ambiente seguro y respetuoso para todos los miembros de la comunidad.');
  const [phone, setPhone] = useState('987654321');
  const [website, setWebsite] = useState('www.sofiaeduca.com.pe');
  const [address, setAddress] = useState('Av. Floral 235');

  // Color state
  const [primaryColor, setPrimaryColor] = useState('#0d4c5c');
  const [secondaryColor, setSecondaryColor] = useState('#45b5c4');
  const [backgroundColor, setBackgroundColor] = useState('#f0f2f5');
  const [textColor, setTextColor] = useState('#0d4c5c');
  
  const [isDownloading, setIsDownloading] = useState(false);
  
  const frontCardRef = useRef<HTMLDivElement>(null);
  const backCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cargarOpciones = async () => {
      const data = await obtenerOpcionesFiltros();
      if (data) setOpciones(data);
    };
    cargarOpciones();
  }, [obtenerOpcionesFiltros]);

  const handleSearch = async () => {
    if (!selectedLevel || !selectedGrade) {
      toast({ title: 'Filtros incompletos', description: 'Por favor, seleccione nivel y grado.', variant: 'destructive' });
      return;
    }
    const data = await obtenerEstudiantes({ nivel: selectedLevel, grado: selectedGrade, seccion: 'A' }); // Seccion is hardcoded as it is not part of filters now
    if (data) setStudents(data);
  };
  
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setLogo(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGeneratePdf = async () => {
    if (students.length === 0) {
      toast({ title: 'No hay estudiantes', description: 'Busque una clase con estudiantes para generar el PDF.', variant: 'destructive' });
      return;
    }
    setIsDownloading(true);

    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'px',
      format: [600, 950] 
    });
    
    const cardWidth = 500;
    const cardHeight = 300;

    for (let i = 0; i < students.length; i++) {
      const student = students[i];

      // Temporarily render the card with the current student's data
      const frontCanvas = await html2canvas(document.getElementById(`front-card-${student.id}`)!, { scale: 2, useCORS: true, backgroundColor: null });
      const backCanvas = await html2canvas(document.getElementById('back-card-preview')!, { scale: 2, useCORS: true, backgroundColor: null });
      
      const frontData = frontCanvas.toDataURL('image/png');
      const backData = backCanvas.toDataURL('image/png');

      if (i > 0) doc.addPage();
      
      // Add front and back side by side
      doc.addImage(frontData, 'PNG', 20, 20, cardWidth/2, cardHeight/2);
      doc.addImage(backData, 'PNG', 20 + cardWidth/2 + 20, 20, cardWidth/2, cardHeight/2);
    }
    
    doc.save(`carnets_${selectedLevel}_${selectedGrade}.pdf`);
    setIsDownloading(false);
  };


  return (
    <div className="space-y-6">
      <PageTitle title="Generador de Carnets Masivo" subtitle="Genere carnets para toda una clase en formato PDF." icon={CreditCard} />
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Search className="h-5 w-5"/> 1. Seleccionar Clase</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="level-select">Nivel</Label>
                <Select onValueChange={setSelectedLevel} value={selectedLevel}>
                  <SelectTrigger id="level-select"><SelectValue placeholder="Seleccionar nivel"/></SelectTrigger>
                  <SelectContent>{opciones.niveles.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="grade-select">Grado</Label>
                <Select onValueChange={setSelectedGrade} value={selectedGrade} disabled={!selectedLevel}>
                  <SelectTrigger id="grade-select"><SelectValue placeholder="Seleccionar grado"/></SelectTrigger>
                  <SelectContent>
                    {selectedLevel === 'Primaria' && primaryGrades.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                    {selectedLevel === 'Secundaria' && secondaryGrades.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleSearch} className="w-full" disabled={studentsLoading}>
                {studentsLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                Buscar Estudiantes
              </Button>
            </CardContent>
          </Card>

           <Card className="shadow-lg">
            <CardHeader><CardTitle className="flex items-center gap-2"><Palette className="h-5 w-5" /> 2. Personalizar Plantilla</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="logo-upload">Logo de la Institución</Label>
                <Input id="logo-upload" type="file" onChange={handleLogoUpload} accept="image/png, image/jpeg" className="text-xs"/>
              </div>
              <Label className="font-semibold">Colores del Carnet</Label>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2"><Label htmlFor="primary-color" className="text-xs">Primario</Label><Input id="primary-color" type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} /></div>
                <div className="grid gap-2"><Label htmlFor="secondary-color" className="text-xs">Secundario</Label><Input id="secondary-color" type="color" value={secondaryColor} onChange={e => setSecondaryColor(e.target.value)} /></div>
                <div className="grid gap-2"><Label htmlFor="bg-color" className="text-xs">Fondo</Label><Input id="bg-color" type="color" value={backgroundColor} onChange={e => setBackgroundColor(e.target.value)} /></div>
                <div className="grid gap-2"><Label htmlFor="text-color" className="text-xs">Texto</Label><Input id="text-color" type="color" value={textColor} onChange={e => setTextColor(e.target.value)} /></div>
              </div>
              <Label className="font-semibold pt-2 block">Información del Reverso</Label>
              <div className="grid gap-2">
                  <Label htmlFor="back-text" className="text-xs flex items-center gap-1"><Info className="h-3 w-3" />Términos y Condiciones</Label>
                  <Textarea id="back-text" value={backsideText} onChange={e => setBacksideText(e.target.value)} rows={5} />
              </div>
              <div className="grid grid-cols-1 gap-4">
                  <div className="grid gap-2"><Label htmlFor="phone" className="text-xs flex items-center gap-1"><Phone className="h-3 w-3" />Teléfono</Label><Input id="phone" value={phone} onChange={e => setPhone(e.target.value)} /></div>
                  <div className="grid gap-2"><Label htmlFor="website" className="text-xs flex items-center gap-1"><Globe className="h-3 w-3" />Sitio Web</Label><Input id="website" value={website} onChange={e => setWebsite(e.target.value)} /></div>
                  <div className="grid gap-2"><Label htmlFor="address" className="text-xs flex items-center gap-1"><MapPin className="h-3 w-3" />Dirección</Label><Input id="address" value={address} onChange={e => setAddress(e.target.value)} /></div>
              </div>
            </CardContent>
          </Card>
          
           <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Download className="h-5 w-5"/> 3. Descargar PDF</CardTitle>
              <CardDescription>
                Se generará un PDF con los carnets de los {students.length} estudiantes encontrados.
              </CardDescription>
            </CardHeader>
            <CardContent>
                <Button className="w-full" onClick={handleGeneratePdf} disabled={isDownloading || students.length === 0}>
                  {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                  {isDownloading ? 'Generando...' : 'Generar PDF para la Clase'}
                </Button>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2 flex flex-col items-center justify-center p-4 bg-muted/50 rounded-lg space-y-8">
            <h3 className="text-lg font-semibold text-foreground">Vista Previa</h3>
            <div id="front-card-preview">
                <StudentIdCard 
                    student={students[0] || null} 
                    colors={{ primary: primaryColor, secondary: secondaryColor, background: backgroundColor, text: textColor }}
                    logo={logo}
                />
            </div>
             <div id="back-card-preview">
                <StudentIdCardBack 
                   colors={{ primary: primaryColor, secondary: secondaryColor, background: backgroundColor, text: textColor }}
                   logo={logo}
                   termsText={backsideText}
                   contact={{ phone, website, address }}
                />
            </div>
        </div>

        {/* Hidden elements for PDF generation */}
        <div className="hidden">
            {students.map(student => (
                 <div key={student.id} id={`front-card-${student.id}`}>
                    <StudentIdCard 
                        student={student} 
                        colors={{ primary: primaryColor, secondary: secondaryColor, background: backgroundColor, text: textColor }}
                        logo={logo}
                    />
                </div>
            ))}
        </div>

      </div>
    </div>
  );
}

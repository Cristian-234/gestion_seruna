
'use client';

import { useState, useMemo, useEffect, useCallback } from "react";
import { PageTitle } from "@/components/common/PageTitle";
import { LibraryBig, Upload, Download, Search, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface TeacherCourse {
  id: string;
  nombre: string;
  nivel: 'Primaria' | 'Secundaria';
  grado: number;
  url_plan_estudios: string | null;
}

const SyllabusUploadDialog = ({ course, onUploadSuccess }: { course: TeacherCourse; onUploadSuccess: () => void; }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [fileName, setFileName] = useState('Ningún archivo seleccionado');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { toast } = useToast();

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files && event.target.files.length > 0) {
            setFileName(event.target.files[0].name);
        } else {
            setFileName('Ningún archivo seleccionado');
        }
    };

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setIsSubmitting(true);
        
        try {
            // En una app real, aquí subirías el archivo a un bucket de almacenamiento
            // y obtendrías la URL. Aquí simulamos la URL.
            const simulatedUrl = `/uploads/syllabi/${course.id}/${fileName}`;
            
            const response = await fetch('/api/maestros/silabo', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ courseId: course.id, syllabusUrl: simulatedUrl }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'No se pudo subir el sílabo.');
            }

            toast({ title: "Sílabo Subido", description: `El sílabo para ${course.nombre} ha sido guardado.`, variant: "success" });
            onUploadSuccess(); // Llama a la función para refrescar la lista
            setIsOpen(false);

        } catch (error) {
            toast({ title: "Error al Subir", description: (error as Error).message, variant: "destructive" });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button size="sm" variant="outline" className="bg-blue-100 hover:bg-blue-200 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300 dark:hover:bg-blue-900">
                    <Upload className="mr-2 h-4 w-4" /> Subir
                </Button>
            </DialogTrigger>
            <DialogContent onInteractOutside={(e) => { if(isSubmitting) e.preventDefault() }}>
                <DialogHeader>
                    <DialogTitle>Subir Sílabo para: {course.nombre}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit}>
                    <div className="py-4 space-y-4">
                        <p className="text-sm text-muted-foreground">Sube el archivo del programa de estudios (PDF, DOCX). Tamaño máximo 20MB.</p>
                        <div className="flex items-center gap-2">
                            <Input id={`syllabus-file-${course.id}`} type="file" className="hidden" onChange={handleFileChange} accept=".pdf,.doc,.docx" disabled={isSubmitting} />
                            <Button asChild variant="outline" className="shrink-0" disabled={isSubmitting}>
                                <Label htmlFor={`syllabus-file-${course.id}`} className="cursor-pointer font-normal">Seleccionar archivo</Label>
                            </Button>
                            <span className="text-sm text-muted-foreground truncate">{fileName}</span>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="submit" disabled={isSubmitting || fileName === 'Ningún archivo seleccionado'}>
                            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                            Guardar Sílabo
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};


export default function TeacherCurriculumPage() {
    const { usuario } = useAuth();
    const { toast } = useToast();
    const [allCourses, setAllCourses] = useState<TeacherCourse[]>([]);
    const [filteredCourses, setFilteredCourses] = useState<TeacherCourse[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSearching, setIsSearching] = useState(false);

    // Filter states
    const [selectedLevel, setSelectedLevel] = useState('');
    const [selectedGrade, setSelectedGrade] = useState('');
    
    // Fetch all courses for the logged-in teacher
    const fetchAllTeacherCourses = useCallback(async () => {
        if (!usuario?.identificador) {
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        try {
            const response = await fetch(`/api/maestros/${usuario.identificador}/cursos`);
            if (!response.ok) throw new Error('No se pudieron cargar tus cursos.');
            const data = await response.json();
            setAllCourses(data);
        } catch (error) {
            toast({ title: "Error", description: (error as Error).message, variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    }, [usuario, toast]);

    useEffect(() => {
        fetchAllTeacherCourses();
    }, [fetchAllTeacherCourses]);
    
    const availableLevels = useMemo(() => Array.from(new Set(allCourses.map(c => c.nivel))), [allCourses]);
    const availableGrades = useMemo(() => {
        if (!selectedLevel) return [];
        return Array.from(new Set(allCourses.filter(c => c.nivel === selectedLevel).map(c => c.grado)))
               .sort((a,b) => a - b);
    }, [allCourses, selectedLevel]);


    const handleSearch = async () => {
        if (!selectedLevel || !selectedGrade) {
            toast({ title: "Filtros incompletos", description: "Por favor, seleccione nivel y grado.", variant: "destructive" });
            return;
        }
        setIsSearching(true);
        try {
            const response = await fetch(`/api/maestros/silabo?teacherId=${usuario?.identificador}&level=${selectedLevel}&grade=${selectedGrade}`);
            if (!response.ok) throw new Error("No se pudieron obtener los sílabos.");
            const data = await response.json();
            setFilteredCourses(data);
        } catch (error) {
            toast({ title: "Error", description: (error as Error).message, variant: "destructive" });
        } finally {
            setIsSearching(false);
        }
    };
    
    const handleDownload = (url: string | null) => {
        if (url) {
            // In a real app, this might be a direct link to a storage bucket
            window.open(url, '_blank');
        } else {
            toast({ title: "No disponible", description: "No hay un archivo de sílabo para descargar.", variant: "info" });
        }
    }

    return (
        <div className="space-y-6">
            <PageTitle title="Programa de estudios" icon={LibraryBig} />
            <Card className="shadow-lg animate-fade-in">
                <CardHeader>
                    <CardTitle className="text-lg">Buscar Programas de Estudio</CardTitle>
                    <CardDescription>Seleccione los filtros para encontrar los planes de estudio de una clase.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-wrap items-end gap-4">
                        <div className="grid gap-2 flex-grow sm:flex-grow-0">
                            <Label htmlFor="level-filter">Nivel</Label>
                            <Select value={selectedLevel} onValueChange={v => {setSelectedLevel(v); setSelectedGrade('')}} disabled={isLoading}>
                                <SelectTrigger id="level-filter" className="w-full sm:w-[200px]">
                                    <SelectValue placeholder="-- Nivel --" />
                                </SelectTrigger>
                                <SelectContent>
                                    {availableLevels.map(level => <SelectItem key={level} value={level}>{level}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-2 flex-grow sm:flex-grow-0">
                            <Label htmlFor="grade-filter">Grado</Label>
                            <Select value={selectedGrade} onValueChange={setSelectedGrade} disabled={!selectedLevel}>
                                <SelectTrigger id="grade-filter" className="w-full sm:w-[200px]">
                                    <SelectValue placeholder={!selectedLevel ? "Seleccione nivel" : "-- Grado --"} />
                                </SelectTrigger>
                                <SelectContent>
                                    {availableGrades.map(grade => <SelectItem key={grade} value={grade.toString()}>{grade}º</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <Button onClick={handleSearch} disabled={isSearching || !selectedGrade}>
                            {isSearching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                            Encontrar
                        </Button>
                    </div>
                </CardContent>
                {isSearching ? (
                     <div className="flex justify-center items-center py-10">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                ) : filteredCourses.length > 0 && (
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[50px]">#</TableHead>
                                    <TableHead>Asignatura (Curso)</TableHead>
                                    <TableHead className="text-center">Programa de estudios</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredCourses.map((course, index) => (
                                    <TableRow key={course.id}>
                                        <TableCell className="font-medium">{index + 1}.</TableCell>
                                        <TableCell>{course.nombre}</TableCell>
                                        <TableCell className="text-center space-x-2">
                                            <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" disabled={!course.url_plan_estudios} onClick={() => handleDownload(course.url_plan_estudios)}>
                                                <Download className="mr-2 h-4 w-4" />
                                                Descargar
                                            </Button>
                                            <SyllabusUploadDialog course={course} onUploadSuccess={handleSearch} />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                )}
            </Card>
        </div>
    );
}


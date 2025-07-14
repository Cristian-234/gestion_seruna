
'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { Users, Filter, UserPlus, ListOrdered, Search as SearchIcon, Edit, Trash2, UsersRound, UserCog, ChevronRight, ChevronsUpDown, Check, Loader2, Hourglass, FileText as NoLeavesIcon, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SimpleMetricCard } from "@/components/dashboard/SimpleMetricCard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { Teacher, CreateTeacherData } from '@/hooks/useTeachers';
import { useToast } from '@/hooks/use-toast';
import { useTeachers } from '@/hooks/useTeachers';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useCourses } from '@/hooks/useCourses';
import type { Course } from '@/hooks/useCourses';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

interface LeaveRequest {
  id: number;
  tipo: string;
  fecha_solicitud: string;
  fecha_inicio: string;
  fecha_fin: string;
  estado: 'Pendiente' | 'Aprobado' | 'Rechazado';
  descripcion: string;
  nombre_personal: string;
  rol: 'estudiante' | 'profesor';
}


const primaryGrades = [
  { value: '1', label: '1º de Primaria' },
  { value: '2', label: '2º de Primaria' },
  { value: '3', label: '3º de Primaria' },
  { value: '4', label: '4º de Primaria' },
  { value: '5', label: '5º de Primaria' },
  { value: '6', label: '6º de Primaria' },
];

const secondaryGrades = [
  { value: '1', label: '1º de Secundaria' },
  { value: '2', label: '2º de Secundaria' },
  { value: '3', label: '3º de Secundaria' },
  { value: '4', label: '4º de Secundaria' },
  { value: '5', label: '5º de Secundaria' },
];

export default function TeachersPage() {
  const { toast } = useToast();
  const { teachers, loading, error, fetchTeachers, createTeacher, updateTeacher, deleteTeacher } = useTeachers();
  const { courses } = useCourses();
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal and form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [currentTeacherId, setCurrentTeacherId] = useState<string | null>(null);
  const [formStep, setFormStep] = useState(1);
  
  // Form fields state
  const [primer_nombre, setPrimerNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [nivel, setNivel] = useState('');
  const [grado, setGrado] = useState('');
  const [seccion, setSeccion] = useState('');
  const [materia_relacionada, setMateriaRelacionada] = useState('');
  const [genero, setGenero] = useState('');
  const [fecha_nacimiento, setFechaNacimiento] = useState('');
  const [numero_telefono, setNumeroTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [direccion, setDireccion] = useState('');
  const [contacto_referencia, setContactoReferencia] = useState('');
  const [relacion_referencia, setRelacionReferencia] = useState('');

  // State for status management modal
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [selectedTeacherForStatus, setSelectedTeacherForStatus] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState<'Activo' | 'Inactivo'>('Activo');
  const [statusSearchTerm, setStatusSearchTerm] = useState('');
  const [isTeacherListOpen, setIsTeacherListOpen] = useState(false);

  // State for delete confirmation dialog
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [teacherToDelete, setTeacherToDelete] = useState<Teacher | null>(null);
  
  const [isSubmitting, setIsSubmitting] = useState(false);

  // State for Leave Requests
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [isLeaveLoading, setIsLeaveLoading] = useState(true);

  const fetchLeaveRequests = useCallback(async () => {
    setIsLeaveLoading(true);
    try {
      const response = await fetch('/api/admin/leave-requests');
      if (!response.ok) throw new Error("No se pudieron cargar las solicitudes.");
      const data = await response.json();
      setLeaveRequests(data);
    } catch (err) {
      toast({ title: "Error", description: (err as Error).message, variant: "destructive" });
    } finally {
      setIsLeaveLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchLeaveRequests();
  }, [fetchLeaveRequests]);


  useEffect(() => {
    if (modalMode === 'edit' && currentTeacherId) {
      const teacherToEdit = teachers.find(t => t.id === currentTeacherId);
      if (teacherToEdit) {
        setPrimerNombre(teacherToEdit.primer_nombre || '');
        setApellido(teacherToEdit.apellido || '');
        setNivel(teacherToEdit.nivel || '');
        setGrado(teacherToEdit.grado?.toString() || '');
        setSeccion(teacherToEdit.seccion || '');
        setMateriaRelacionada(teacherToEdit.materia_relacionada || '');
        setGenero(teacherToEdit.genero || '');
        setFechaNacimiento(teacherToEdit.fecha_nacimiento ? new Date(teacherToEdit.fecha_nacimiento).toISOString().split('T')[0] : '');
        setNumeroTelefono(teacherToEdit.numero_telefono || '');
        setCorreo(teacherToEdit.correo || '');
        setDireccion(teacherToEdit.direccion || '');
        setContactoReferencia(teacherToEdit.contacto_referencia || '');
        setRelacionReferencia(teacherToEdit.relacion_referencia || '');
      }
    }
  }, [modalMode, currentTeacherId, teachers]);


  const resetForm = () => {
    setFormStep(1);
    setPrimerNombre('');
    setApellido('');
    setNivel('');
    setGrado('');
    setSeccion('');
    setMateriaRelacionada('');
    setGenero('');
    setFechaNacimiento('');
    setNumeroTelefono('');
    setCorreo('');
    setDireccion('');
    setContactoReferencia('');
    setRelacionReferencia('');
    setCurrentTeacherId(null);
  };
  
  const handleModalChange = (open: boolean) => {
    setIsModalOpen(open);
    if (!open) {
      resetForm();
    }
  }
  
  const handleStatusModalChange = (open: boolean) => {
      setIsStatusModalOpen(open);
      if (!open) {
          setSelectedTeacherForStatus(null);
          setStatusSearchTerm('');
      }
  };

  const handleOpenAddModal = () => {
    resetForm();
    setModalMode('add');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (teacher: Teacher) => {
    resetForm();
    setModalMode('edit');
    setCurrentTeacherId(teacher.id);
    setIsModalOpen(true);
  };
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    const teacherDataPayload: CreateTeacherData = {
      primer_nombre,
      apellido,
      correo,
      numero_telefono,
      direccion,
      fecha_nacimiento,
      genero,
      nivel: nivel as 'Primaria' | 'Secundaria',
      grado: parseInt(grado),
      seccion,
      materia_relacionada,
      contacto_referencia,
      relacion_referencia,
      estado: 'Activo'
    };

    try {
      if (modalMode === 'add') {
        await createTeacher(teacherDataPayload);
        toast({ title: "Docente Agregado", description: `Se ha registrado a ${primer_nombre} ${apellido}.`, variant: "success"});
      } else if (currentTeacherId) {
        await updateTeacher(currentTeacherId, teacherDataPayload);
        toast({ title: "Docente Actualizado", description: `Se han guardado los cambios para ${primer_nombre} ${apellido}.` });
      }
      handleModalChange(false);
    } catch (error) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "No se pudo guardar el docente.", variant: "destructive"});
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectTeacherForStatus = (teacherId: string) => {
    const teacher = teachers.find(t => t.id === teacherId);
    if (teacher) {
        setSelectedTeacherForStatus(teacher.id);
        setNewStatus(teacher.estado as 'Activo' | 'Inactivo');
    }
  };

  const handleStatusUpdate = async () => {
    if (!selectedTeacherForStatus) return;
    setIsSubmitting(true);
    try {
      await updateTeacher(selectedTeacherForStatus, { estado: newStatus });
      const updatedTeacher = teachers.find(t => t.id === selectedTeacherForStatus);
      toast({ title: "Estado Actualizado", description: `El estado de ${updatedTeacher?.primer_nombre} ha sido cambiado a ${newStatus}.` });
      handleStatusModalChange(false);
    } catch (error) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "No se pudo actualizar el estado del docente.", variant: "destructive"});
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClick = (teacher: Teacher) => {
    setTeacherToDelete(teacher);
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!teacherToDelete) return;
    
    try {
      await deleteTeacher(teacherToDelete.id);
      toast({ title: "Docente Eliminado", description: `${teacherToDelete.primer_nombre} ${teacherToDelete.apellido} ha sido eliminado correctamente.` });
    } catch (error) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "No se pudo eliminar el docente.", variant: "destructive"});
    } finally {
      setIsDeleteDialogOpen(false);
      setTeacherToDelete(null);
    }
  };

  const filteredTeachers = teachers.filter(teacher => 
    `${teacher.primer_nombre} ${teacher.apellido}`.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  const availableCoursesForForm = useMemo(() => {
    if (!nivel || !grado || !courses) return [];
    return courses.filter(course => 
      course.nivel === nivel && 
      course.grado.toString() === grado
    );
  }, [nivel, grado, courses]);

  const selectedTeacherForStatusObject = teachers.find(t => t.id === selectedTeacherForStatus);
  const filteredTeachersForStatusModal = teachers.filter(t => 
    `${t.primer_nombre} ${t.apellido}`.toLowerCase().includes(statusSearchTerm.toLowerCase())
  );

  const handleLeaveRequestAction = async (id: number, newStatus: 'Aprobado' | 'Rechazado') => {
    try {
      const response = await fetch('/api/admin/leave-requests', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, estado: newStatus })
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al actualizar la solicitud');
      }
      toast({ title: 'Éxito', description: `La solicitud ha sido ${newStatus.toLowerCase()}.` });
      fetchLeaveRequests();
    } catch (err) {
      toast({ title: "Error", description: (err as Error).message, variant: "destructive" });
    }
  };

  const leaveRequestsByStatus = useMemo(() => {
    return leaveRequests.reduce((acc, req) => {
      const status = req.estado;
      if (!acc[status]) {
        acc[status] = [];
      }
      acc[status].push(req);
      return acc;
    }, {} as Record<string, LeaveRequest[]>);
  }, [leaveRequests]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return <div className="text-center text-destructive">Error: {error}</div>;
  }

  const LeaveRequestList = ({ requests }: { requests: LeaveRequest[] }) => {
    return (
      <div className="border rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-4 pb-2 border-b font-medium text-sm text-muted-foreground items-center">
          <div className="md:col-span-1">NOMBRE DEL PERSONAL</div>
          <div className="md:col-span-1">TIPO DE LICENCIA</div>
          <div className="md:col-span-1">FECHA DE SOLICITUD</div>
          <div className="md:col-span-1">RANGO DE FECHAS</div>
          <div className="md:col-span-1 text-right">ACCIÓN</div>
        </div>
        {requests.length > 0 ? (
          requests.map(req => (
            <div key={req.id} className="grid grid-cols-1 md:grid-cols-5 gap-4 py-3 border-b last:border-b-0 text-sm items-center">
              <div className="font-medium text-foreground">{req.nombre_personal || 'N/A'}</div>
              <div>{req.tipo}</div>
              <div>{format(new Date(req.fecha_solicitud), 'dd MMM, yyyy', { locale: es })}</div>
              <div>{`${format(new Date(req.fecha_inicio), 'dd/MM/yy')} - ${format(new Date(req.fecha_fin), 'dd/MM/yy')}`}</div>
              <div className="text-right flex justify-end gap-2">
                {req.estado === 'Pendiente' ? (
                  <>
                    <Button size="sm" variant="outline" className="text-green-600 border-green-600 hover:bg-green-100" onClick={() => handleLeaveRequestAction(req.id, 'Aprobado')}>
                      <CheckCircle2 className="h-4 w-4 mr-2" /> Aprobar
                    </Button>
                    <Button size="sm" variant="outline" className="text-red-600 border-red-600 hover:bg-red-100" onClick={() => handleLeaveRequestAction(req.id, 'Rechazado')}>
                      <XCircle className="h-4 w-4 mr-2" /> Rechazar
                    </Button>
                  </>
                ) : (
                  <Badge variant={req.estado === 'Aprobado' ? 'secondary' : 'destructive'} className={cn(
                    req.estado === 'Aprobado' && 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300'
                  )}>{req.estado}</Badge>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-12">
            <NoLeavesIcon className="mx-auto h-16 w-16 text-muted-foreground opacity-50" />
            <p className="mt-4 text-lg font-medium text-muted-foreground">Sin hojas</p>
            <p className="text-sm text-muted-foreground">No hay solicitudes para mostrar en esta categoría.</p>
          </div>
        )}
      </div>
    );
  };


  return (
    <div className="space-y-6">
      <h1 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight animate-fade-in">
        Maestro
      </h1>

      <Tabs defaultValue="agregar" className="w-full animate-fade-in" style={{animationDelay: '100ms'}}>
        <TabsList className="grid w-full grid-cols-1 sm:grid-cols-3 sm:max-w-lg">
          <TabsTrigger value="agregar">Agregar profesor</TabsTrigger>
          <TabsTrigger value="mostrar">Mostrar profesores</TabsTrigger>
          <TabsTrigger value="historial">Los profesores se van</TabsTrigger>
        </TabsList>

        <TabsContent value="agregar" className="mt-6">
          <Card className="shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <div className="flex items-center gap-3">
                <Users className="h-7 w-7 text-primary" />
                <CardTitle className="text-2xl">Profesores</CardTitle>
              </div>
              <Button variant="ghost" size="icon" aria-label="Filtrar profesores">
                <Filter className="h-5 w-5" />
              </Button>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 md:gap-8">
                <Button
                  variant="outline"
                  onClick={handleOpenAddModal}
                  className="h-auto p-6 flex flex-col items-center justify-center space-y-4 rounded-lg shadow-md hover:shadow-lg transition-all duration-300 ease-in-out transform hover:-translate-y-1 group border-border hover:border-primary/50"
                >
                  <div className="bg-green-100 dark:bg-green-500/20 p-5 rounded-xl group-hover:bg-green-200 dark:group-hover:bg-green-500/30 transition-colors">
                    <UserPlus className="h-10 w-10 text-green-600 dark:text-green-400" />
                  </div>
                  <span className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                    Agregar Maestro
                  </span>
                </Button>

                <Button
                  variant="outline"
                  onClick={() => handleStatusModalChange(true)}
                  className="h-auto p-6 flex flex-col items-center justify-center space-y-4 rounded-lg shadow-md hover:shadow-lg transition-all duration-300 ease-in-out transform hover:-translate-y-1 group border-border hover:border-purple-500/50"
                >
                  <div className="bg-purple-100 dark:bg-purple-500/20 p-5 rounded-xl group-hover:bg-purple-200 dark:group-hover:bg-purple-500/30 transition-colors">
                    <UserCog className="h-10 w-10 text-purple-600 dark:text-purple-400" />
                  </div>
                  <span className="text-lg font-semibold text-foreground group-hover:text-purple-600 transition-colors">
                    Gestionar Estado
                  </span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mostrar" className="mt-6">
          <Card className="shadow-lg">
            <CardHeader className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <ListOrdered className="h-6 w-6 text-primary" />
                <CardTitle className="text-xl">Lista de profesores</CardTitle>
              </div>
              <div className="relative w-full sm:w-auto sm:max-w-xs">
                <SearchIcon className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Buscar por nombre..." 
                  className="bg-card w-full pl-9"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">#</TableHead>
                    <TableHead>ID del Profesor</TableHead>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Acción</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTeachers.map((teacher, index) => (
                    <TableRow key={teacher.id}>
                      <TableCell>{index + 1}.</TableCell>
                      <TableCell>{teacher.id}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={teacher.url_avatar || '/default-avatar.png'} alt={`${teacher.primer_nombre} ${teacher.apellido}`} data-ai-hint="teacher avatar" />
                            <AvatarFallback>{(teacher.primer_nombre || '').substring(0, 1)}{(teacher.apellido || '').substring(0, 1)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium">{`${teacher.primer_nombre} ${teacher.apellido}`}</div>
                            <div className="text-sm text-muted-foreground">
                              {teacher.clase_display || 'Sin clase asignada'}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={teacher.estado === 'Activo' ? 'secondary' : 'destructive'} className={cn(teacher.estado === 'Activo' && 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300')}>
                          {teacher.estado}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button variant="outline" size="sm" className="bg-green-500 hover:bg-green-600 text-white border-green-500 hover:border-green-600" onClick={() => handleOpenEditModal(teacher)}>
                          <Edit className="mr-1 h-3 w-3" /> Editar
                        </Button>
                        <Button 
                          variant="destructive" 
                          size="sm" 
                          onClick={() => handleDeleteClick(teacher)}
                        >
                          <Trash2 className="mr-1 h-3 w-3" /> Borrar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {filteredTeachers.length === 0 && (
                <p className="p-6 text-center text-muted-foreground">
                  No se encontraron profesores.
                </p>
              )}
            </CardContent>
            {filteredTeachers.length > 5 && (
                <CardFooter className="flex justify-end items-center gap-2 pt-4">
                    <Button variant="outline" size="sm">anterior</Button>
                    <Button variant="outline" size="sm" className="bg-primary/10 text-primary border-primary">1</Button>
                    <Button variant="outline" size="sm">próximo</Button>
                </CardFooter>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="historial" className="mt-6">
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="text-2xl">Los Profesores Que Se Van</CardTitle>
              <CardDescription>Gestión de licencias y hojas de los profesores y estudiantes.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <SimpleMetricCard
                  title="Total de Personal"
                  value={teachers.length}
                  icon={UsersRound}
                  iconBgClass="bg-blue-100 dark:bg-blue-500/30"
                  iconColorClass="text-blue-500 dark:text-blue-300"
                />
                <SimpleMetricCard
                  title="Licencias Aprobadas"
                  value={leaveRequestsByStatus['Aprobado']?.length ?? 0}
                  icon={Hourglass}
                  iconBgClass="bg-green-100 dark:bg-green-500/30"
                  iconColorClass="text-green-500 dark:text-green-300"
                />
                <SimpleMetricCard
                  title="Solicitudes Pendientes"
                  value={leaveRequestsByStatus['Pendiente']?.length ?? 0}
                  icon={Hourglass}
                  iconBgClass="bg-yellow-100 dark:bg-yellow-500/30"
                  iconColorClass="text-yellow-500 dark:text-yellow-300"
                />
                <SimpleMetricCard
                  title="Solicitudes Rechazadas"
                  value={leaveRequestsByStatus['Rechazado']?.length ?? 0}
                  icon={Hourglass}
                  iconBgClass="bg-red-100 dark:bg-red-500/30"
                  iconColorClass="text-red-500 dark:text-red-300"
                />
              </section>

              <Tabs defaultValue="pendientes" className="w-full">
                <TabsList className="grid w-full grid-cols-3 sm:max-w-md bg-background p-1 rounded-md">
                  <TabsTrigger 
                    value="pendientes" 
                    className="rounded-sm px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-muted text-muted-foreground hover:bg-muted/80 data-[state=active]:bg-white data-[state=active]:text-black data-[state=active]:shadow-sm dark:data-[state=active]:bg-white dark:data-[state=active]:text-black"
                  >
                    Hojas pendientes
                  </TabsTrigger>
                  <TabsTrigger 
                    value="aprobadas"
                    className="rounded-sm px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-muted text-muted-foreground hover:bg-muted/80 data-[state=active]:bg-white data-[state=active]:text-black data-[state=active]:shadow-sm dark:data-[state=active]:bg-white dark:data-[state=active]:text-black"
                  >
                    Licencias Aprobadas
                  </TabsTrigger>
                  <TabsTrigger 
                    value="rechazadas"
                    className="rounded-sm px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-muted text-muted-foreground hover:bg-muted/80 data-[state=active]:bg-white data-[state=active]:text-black data-[state=active]:shadow-sm dark:data-[state=active]:bg-white dark:data-[state=active]:text-black"
                  >
                    Hojas rechazadas
                  </TabsTrigger>
                </TabsList>

                {isLeaveLoading ? (
                    <div className="text-center py-12"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" /></div>
                ) : (
                    <>
                        <TabsContent value="pendientes" className="mt-6">
                            <LeaveRequestList requests={leaveRequestsByStatus['Pendiente'] || []} />
                        </TabsContent>
                        <TabsContent value="aprobadas" className="mt-6">
                            <LeaveRequestList requests={leaveRequestsByStatus['Aprobado'] || []} />
                        </TabsContent>
                        <TabsContent value="rechazadas" className="mt-6">
                            <LeaveRequestList requests={leaveRequestsByStatus['Rechazado'] || []} />
                        </TabsContent>
                    </>
                )}
              </Tabs>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isModalOpen} onOpenChange={handleModalChange}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>{modalMode === 'add' ? 'Detalles del profesor' : 'Editar Detalles del Profesor'}</DialogTitle>
              <DialogDescription>
                Paso {formStep} de 2 - {formStep === 1 ? 'Información Personal' : 'Información de Contacto'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto pr-4">
              {formStep === 1 && (
                <div className="space-y-4">
                  <div className="grid gap-2">
                    <Label htmlFor="name">Nombre completo</Label>
                    <div className="grid grid-cols-2 gap-4">
                      <Input id="primer_nombre" placeholder="Nombres" value={primer_nombre} onChange={e => setPrimerNombre(e.target.value)} required />
                      <Input id="apellido" placeholder="Apellidos" value={apellido} onChange={e => setApellido(e.target.value)} required />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="level">Nivel</Label>
                      <Select onValueChange={setNivel} value={nivel}>
                        <SelectTrigger><SelectValue placeholder="-- Nivel --"/></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Primaria">Primaria</SelectItem>
                          <SelectItem value="Secundaria">Secundaria</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="grade">Grado</Label>
                      <Select onValueChange={setGrado} value={grado} disabled={!nivel}>
                        <SelectTrigger><SelectValue placeholder={!nivel ? "Seleccione nivel" : "-- Grado --"}/></SelectTrigger>
                        <SelectContent>
                          {nivel === 'Primaria' && primaryGrades.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                          {nivel === 'Secundaria' && secondaryGrades.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="section">Sección</Label>
                      <Select onValueChange={setSeccion} value={seccion}>
                        <SelectTrigger><SelectValue placeholder="-- Sección --"/></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="A">A</SelectItem>
                          <SelectItem value="B">B</SelectItem>
                          <SelectItem value="C">C</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                       <Label htmlFor="materia_relacionada">Materia Asignada</Label>
                       <Select onValueChange={setMateriaRelacionada} value={materia_relacionada} disabled={availableCoursesForForm.length === 0}>
                         <SelectTrigger><SelectValue placeholder={availableCoursesForForm.length === 0 ? "Filtros incompletos" : "-- Seleccionar Curso --"} /></SelectTrigger>
                         <SelectContent>
                           {availableCoursesForForm.map(course => (
                             <SelectItem key={course.id} value={course.nombre}>{course.nombre}</SelectItem>
                           ))}
                         </SelectContent>
                       </Select>
                    </div>
                  </div>
                  <div className="grid gap-2">
                     <Label htmlFor="genero">Género</Label>
                     <Select onValueChange={setGenero} value={genero}>
                        <SelectTrigger id="genero"><SelectValue placeholder="Seleccionar género"/></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="masculino">Masculino</SelectItem>
                            <SelectItem value="femenino">Femenino</SelectItem>
                            <SelectItem value="otro">Otro</SelectItem>
                        </SelectContent>
                     </Select>
                  </div>
                   <div className="grid gap-2">
                    <Label htmlFor="fecha_nacimiento">Fecha de nacimiento</Label>
                     <Input id="fecha_nacimiento" type="date" value={fecha_nacimiento} onChange={(e) => setFechaNacimiento(e.target.value)} />
                  </div>
                </div>
              )}
               {formStep === 2 && (
                 <div className="space-y-4">
                    <div className="grid gap-2">
                        <Label htmlFor="numero_telefono">Número de celular</Label>
                        <Input id="numero_telefono" type="tel" maxLength={9} placeholder="987654321" value={numero_telefono} onChange={e => setNumeroTelefono(e.target.value.replace(/\D/g, ''))} required />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="correo">Correo electrónico</Label>
                        <Input id="correo" type="email" placeholder="Ej: docente@ejemplo.com" value={correo} onChange={e => setCorreo(e.target.value)} required />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="direccion">Dirección</Label>
                        <Input id="direccion" placeholder="Ej: Av. Principal 123, Ciudad" value={direccion} onChange={e => setDireccion(e.target.value)} />
                    </div>
                     <div className="grid gap-2">
                        <Label htmlFor="contacto_referencia">Contacto de referencia</Label>
                        <Input id="contacto_referencia" type="tel" maxLength={9} placeholder="912345678" value={contacto_referencia} onChange={e => setContactoReferencia(e.target.value.replace(/\D/g, ''))} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="relacion_referencia">Parentesco</Label>
                        <Input id="relacion_referencia" placeholder="Ej: Esposa, Hermano, etc." value={relacion_referencia} onChange={e => setRelacionReferencia(e.target.value)} />
                    </div>
                </div>
              )}
            </div>
            
            <DialogFooter className="pt-4 mt-4 border-t">
              {formStep === 1 && <Button type="button" onClick={() => setFormStep(2)}>Siguiente <ChevronRight className="ml-2 h-4 w-4" /></Button>}
              {formStep === 2 && (
                <>
                  <Button type="button" variant="outline" onClick={() => setFormStep(1)}>Atrás</Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                    {modalMode === 'add' ? 'Guardar Maestro' : 'Guardar Cambios'}
                  </Button>
                </>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isStatusModalOpen} onOpenChange={handleStatusModalChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Gestionar Estado del Docente</DialogTitle>
            <DialogDescription>
              Busque un docente para cambiar su estado de 'Activo' a 'Inactivo' o viceversa.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="teacher-status-select">Docente</Label>
              <Popover open={isTeacherListOpen} onOpenChange={setIsTeacherListOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="teacher-status-select"
                    variant="outline"
                    role="combobox"
                    aria-expanded={isTeacherListOpen}
                    className="w-full justify-between"
                  >
                    {selectedTeacherForStatusObject
                        ? `${selectedTeacherForStatusObject.primer_nombre} ${selectedTeacherForStatusObject.apellido}`
                        : "Buscar un docente..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                  <div className='p-2'>
                    <Input
                        placeholder="Buscar docente..."
                        value={statusSearchTerm}
                        onChange={(e) => setStatusSearchTerm(e.target.value)}
                        className="w-full"
                    />
                  </div>
                  <ScrollArea className="h-[200px]">
                    <div className="p-1">
                      {filteredTeachersForStatusModal.length > 0 ? (
                        filteredTeachersForStatusModal.map((teacher) => (
                          <Button
                              key={teacher.id}
                              variant="ghost"
                              className="w-full justify-start font-normal"
                              onClick={() => {
                                  handleSelectTeacherForStatus(teacher.id);
                                  setIsTeacherListOpen(false);
                              }}
                          >
                            <Check
                                className={cn(
                                    "mr-2 h-4 w-4",
                                    selectedTeacherForStatus === teacher.id ? "opacity-100" : "opacity-0"
                                )}
                            />
                            {teacher.primer_nombre} {teacher.apellido}
                          </Button>
                        ))
                      ) : (
                        <div className="p-4 text-center text-sm text-muted-foreground">
                          No se encontraron docentes.
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                </PopoverContent>
              </Popover>
            </div>
            {selectedTeacherForStatus && (
              <div className="grid gap-2">
                <Label htmlFor="status-select">Estado</Label>
                <Select onValueChange={(value) => setNewStatus(value as 'Activo' | 'Inactivo')} value={newStatus}>
                  <SelectTrigger id="status-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Activo">Activo</SelectItem>
                    <SelectItem value="Inactivo">Inactivo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => handleStatusModalChange(false)}>Cancelar</Button>
            <Button onClick={handleStatusUpdate} disabled={!selectedTeacherForStatus || isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
              Guardar Cambios
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <ConfirmDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        title="Eliminar Docente"
        description={`¿Estás seguro de que quieres eliminar a ${teacherToDelete?.primer_nombre} ${teacherToDelete?.apellido}? Esta acción no se puede deshacer.`}
        confirmText="Eliminar"
        cancelText="Cancelar"
        onConfirm={handleConfirmDelete}
        variant="destructive"
      />
    </div>
  );
}


'use client';

import { useState, useEffect, useCallback } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { format, isValid } from 'date-fns';
import { es } from 'date-fns/locale';
import { Calendar as CalendarIcon, Hourglass, Trash2, Loader2 } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface LeaveRequest {
    id: number;
    tipo: string;
    fecha_solicitud: string;
    estado: 'Aprobado' | 'Rechazado' | 'Pendiente';
    descripcion: string;
    fecha_inicio: string;
    fecha_fin: string;
}

export default function LeavePage() {
    const { toast } = useToast();
    const { usuario } = useAuth();

    const [leaveType, setLeaveType] = useState('');
    const [description, setDescription] = useState('');
    const [startDate, setStartDate] = useState<Date | undefined>();
    const [endDate, setEndDate] = useState<Date | undefined>();
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
    const [isLoadingHistory, setIsLoadingHistory] = useState(true);

    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [requestToDelete, setRequestToDelete] = useState<number | null>(null);
    
    const statusBadgeColors: {[key: string]: string} = {
        Rechazado: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/50 dark:text-red-300 dark:border-red-700/50',
        Aprobado: 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/50 dark:text-green-300 dark:border-green-700/50',
        Pendiente: 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/50 dark:text-yellow-300 dark:border-yellow-700/50'
    }

    const fetchHistory = useCallback(async (teacherId: string) => {
        setIsLoadingHistory(true);
        try {
            const response = await fetch(`/api/permisos?identificador=${teacherId}`);
            if (!response.ok) throw new Error("No se pudo cargar el historial de licencias.");
            const data = await response.json();
            setLeaveRequests(data);
        } catch (error) {
            toast({ title: "Error", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
        } finally {
            setIsLoadingHistory(false);
        }
    }, [toast]);

    useEffect(() => {
        if (usuario?.identificador) {
            fetchHistory(usuario.identificador);
        } else {
            setIsLoadingHistory(false);
        }
    }, [usuario, fetchHistory]);


    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!usuario || !leaveType || !description || !startDate || !endDate) {
          toast({ title: "Formulario incompleto", description: "Por favor, complete todos los campos.", variant: "destructive" });
          return;
      }
      setIsSubmitting(true);
      try {
        const response = await fetch('/api/permisos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                identificador: usuario.identificador,
                type: leaveType,
                description,
                startDate: format(startDate, 'yyyy-MM-dd'),
                endDate: format(endDate, 'yyyy-MM-dd'),
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || "No se pudo enviar la solicitud.");
        }

        toast({
          title: "Solicitud Enviada",
          description: "Tu solicitud de licencia ha sido enviada para su revisión.",
          variant: "success"
        });
        
        setLeaveType('');
        setDescription('');
        setStartDate(undefined);
        setEndDate(undefined);
        
        await fetchHistory(usuario.identificador);

      } catch (error) {
        toast({
          title: "Error al Enviar",
          description: error instanceof Error ? error.message : "Intente de nuevo.",
          variant: "destructive"
        });
      } finally {
        setIsSubmitting(false);
      }
    };

    const handleDeleteRequest = async () => {
        if (!requestToDelete) return;

        try {
            const response = await fetch(`/api/permisos`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: requestToDelete })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'No se pudo eliminar la solicitud.');
            }

            toast({ title: "Solicitud Retirada", description: "Tu solicitud de licencia ha sido eliminada.", variant: "success"});
            if(usuario?.identificador) {
              await fetchHistory(usuario.identificador);
            }
        } catch (error) {
            toast({ title: "Error al Eliminar", description: error instanceof Error ? error.message : "Intente de nuevo.", variant: "destructive"});
        } finally {
            setRequestToDelete(null);
            setIsConfirmOpen(false);
        }
    };

    const openConfirmDialog = (id: number) => {
        setRequestToDelete(id);
        setIsConfirmOpen(true);
    };

    const formatDateRange = (start: string, end: string) => {
        const startDate = new Date(start);
        const endDate = new Date(end);
        if(!isValid(startDate) || !isValid(endDate)) return "Fechas inválidas";
        return `${format(startDate, 'dd/MM/yyyy', {locale: es})} - ${format(endDate, 'dd/MM/yyyy', {locale: es})}`;
    }

    return (
        <>
            <div className="space-y-6">
                <PageTitle title="Solicitar Licencia" icon={Hourglass} />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in">
                    <form onSubmit={handleSubmit}>
                        <Card className="shadow-lg">
                            <CardHeader>
                                <CardTitle>Nueva Licencia</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <div className="grid gap-2">
                                    <Label htmlFor="leave-type">Tipo de Licencia</Label>
                                    <Select value={leaveType} onValueChange={setLeaveType} disabled={isSubmitting}>
                                        <SelectTrigger id="leave-type">
                                            <SelectValue placeholder="-- Seleccionar tipo --" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Enfermedad">Licencia por Enfermedad</SelectItem>
                                            <SelectItem value="Asunto Personal">Licencia por Asunto Personal</SelectItem>
                                            <SelectItem value="Capacitación">Licencia por Capacitación</SelectItem>
                                            <SelectItem value="Otro">Otro</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="leave-description">Motivo de la Licencia</Label>
                                    <Textarea 
                                        id="leave-description" 
                                        placeholder="Describa brevemente el motivo de su ausencia..." 
                                        className="min-h-[100px]" 
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        disabled={isSubmitting}
                                        required 
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="grid gap-2">
                                        <Label htmlFor="start-date">Fecha de inicio</Label>
                                        <Popover>
                                        <PopoverTrigger asChild>
                                            <Button
                                            id="start-date"
                                            variant={"outline"}
                                            className={cn(
                                                "w-full justify-start text-left font-normal",
                                                !startDate && "text-muted-foreground"
                                            )}
                                            disabled={isSubmitting}
                                            >
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {startDate ? format(startDate, "dd/MM/yyyy") : <span>dd/mm/aaaa</span>}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <Calendar
                                            mode="single"
                                            selected={startDate}
                                            onSelect={setStartDate}
                                            initialFocus
                                            locale={es}
                                            />
                                        </PopoverContent>
                                        </Popover>
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="end-date">Fecha de finalización</Label>
                                        <Popover>
                                        <PopoverTrigger asChild>
                                            <Button
                                            id="end-date"
                                            variant={"outline"}
                                            className={cn(
                                                "w-full justify-start text-left font-normal",
                                                !endDate && "text-muted-foreground"
                                            )}
                                            disabled={isSubmitting}
                                            >
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {endDate ? format(endDate, "dd/MM/yyyy") : <span>dd/mm/aaaa</span>}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <Calendar
                                            mode="single"
                                            selected={endDate}
                                            onSelect={setEndDate}
                                            initialFocus
                                            locale={es}
                                            />
                                        </PopoverContent>
                                        </Popover>
                                    </div>
                                </div>
                            </CardContent>
                            <CardFooter>
                                <Button type="submit" className="w-full" disabled={isSubmitting}>
                                    {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                    {isSubmitting ? 'Enviando...' : 'Enviar Solicitud'}
                                </Button>
                            </CardFooter>
                        </Card>
                    </form>

                    <Card className="shadow-lg">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                            <Hourglass className="h-5 w-5" /> Historial de Licencias
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {isLoadingHistory ? (
                                <div className="flex justify-center items-center py-10">
                                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                </div>
                            ) : leaveRequests.length > 0 ? (
                                <Accordion type="single" collapsible className="w-full">
                                    {leaveRequests.map(request => (
                                        <AccordionItem key={request.id} value={`item-${request.id}`}>
                                            <AccordionTrigger className="hover:no-underline">
                                            <div className="flex justify-between items-center w-full pr-4">
                                                <span className="font-medium text-foreground">{request.tipo}</span>
                                                <Badge variant="outline" className={cn("capitalize", statusBadgeColors[request.estado])}>
                                                    {request.estado}
                                                </Badge>
                                            </div>
                                            </AccordionTrigger>
                                            <AccordionContent className="p-4 space-y-3 bg-muted/30 rounded-md">
                                                <div>
                                                    <h4 className="font-semibold text-xs text-muted-foreground">FECHA DE SOLICITUD</h4>
                                                    <p className="text-sm">{format(new Date(request.fecha_solicitud), "dd 'de' MMMM, yyyy", {locale: es})}</p>
                                                </div>
                                                <div>
                                                    <h4 className="font-semibold text-xs text-muted-foreground">RANGO DE FECHAS</h4>
                                                    <p className="text-sm">{formatDateRange(request.fecha_inicio, request.fecha_fin)}</p>
                                                </div>
                                                <div>
                                                    <h4 className="font-semibold text-xs text-muted-foreground">DESCRIPCIÓN</h4>
                                                    <p className="text-sm">{request.descripcion}</p>
                                                </div>
                                                {request.estado === 'Pendiente' && (
                                                <div>
                                                    <h4 className="font-semibold text-xs text-muted-foreground">ACCIÓN</h4>
                                                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive/80 h-8 w-8" onClick={() => openConfirmDialog(request.id)}>
                                                        <Trash2 className="h-4 w-4" />
                                                        <span className="sr-only">Retirar solicitud</span>
                                                    </Button>
                                                </div>
                                                )}
                                            </AccordionContent>
                                        </AccordionItem>
                                    ))}
                                </Accordion>
                            ) : (
                                <p className="text-center text-muted-foreground py-8">No tienes solicitudes de licencia.</p>
                            )}
                        </CardContent>
                        {leaveRequests.length > 5 && (
                            <CardFooter className="flex justify-end items-center gap-2 pt-4 border-t">
                                <Button variant="outline" size="sm">Anterior</Button>
                                <Button variant="default" size="sm">1</Button>
                                <Button variant="outline" size="sm">Siguiente</Button>
                            </CardFooter>
                        )}
                    </Card>
                </div>
            </div>
            <ConfirmDialog 
                open={isConfirmOpen}
                onOpenChange={setIsConfirmOpen}
                title="¿Estás seguro de que quieres retirar esta solicitud?"
                description="Esta acción no se puede deshacer. Tu solicitud de licencia será eliminada permanentemente."
                onConfirm={handleDeleteRequest}
                confirmText="Sí, retirar"
                variant="destructive"
            />
        </>
    );
}

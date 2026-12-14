'use client';

import { useState, useEffect } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { Newspaper, User, Building, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { useAuth } from '@/hooks/useAuth';
import { useToast } from "@/hooks/use-toast";

import type { SchoolNotice } from '@/lib/school-notices';

export default function StudentNewsPage() {
  const { usuario } = useAuth();
  const { toast } = useToast();
  const [notices, setNotices] = useState<SchoolNotice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const profileId = usuario?.rol === 'estudiante' ? usuario.profileId : null;

  useEffect(() => {
    const controller = new AbortController();
    async function fetchNotices(studentId: number) {
      
      setIsLoading(true);
      try {
        const response = await fetch(`/api/notices/${studentId}`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) {
          throw new Error('No se pudieron cargar los avisos.');
        }
        const data: SchoolNotice[] = await response.json();
        if (!controller.signal.aborted) setNotices(data);
      } catch {
        if (controller.signal.aborted) return;
        toast({
            title: "Error al cargar avisos",
            description: "No se pudieron obtener los avisos desde el servidor.",
            variant: "destructive"
        })
        setNotices([]);
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    if (profileId !== null) {
      void fetchNotices(profileId);
    } else {
      setIsLoading(false);
    }
    return () => controller.abort();
  }, [profileId, toast]);
  
  const statusMap: { [key: string]: { label: string, color: string } } = {
    urgente: { label: 'Urgente', color: 'bg-red-500/20 text-red-600 border-red-500/30' },
    informativo: { label: 'Informativo', color: 'bg-blue-500/20 text-blue-600 border-blue-500/30' },
    normal: { label: 'Normal', color: 'bg-green-500/20 text-green-600 border-green-500/30' },
    warning: { label: 'Advertencia', color: 'bg-yellow-500/20 text-yellow-600 border-yellow-500/30' },
  };

  const getSenderIcon = (sender: string) => {
    // A simple logic: if sender is 'Administración' or includes common school terms.
    if (sender.toLowerCase().includes('administración') || sender.toLowerCase().includes('dirección')) {
      return <Building className="h-4 w-4" />;
    }
    // Otherwise, assume it's a teacher or a specific course announcement
    return <User className="h-4 w-4" />;
  };
  
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageTitle title="Tablón de Anuncios" subtitle="Las últimas noticias y avisos de la institución." icon={Newspaper} />
      
      {notices.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
          {notices.map((notice) => (
            <Card key={notice.id} className="flex flex-col shadow-lg hover:shadow-xl transition-shadow duration-300">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg">{notice.title}</CardTitle>
                  {statusMap[notice.status] && (
                    <Badge variant="secondary" className={statusMap[notice.status].color}>
                      {statusMap[notice.status].label}
                    </Badge>
                  )}
                </div>
                <CardDescription className="flex items-center gap-2 pt-1 text-xs">
                  {getSenderIcon(notice.sender)}
                  <span>{notice.sender}</span>
                  <span className="mx-1">&bull;</span>
                  <span>{format(new Date(notice.date), "dd 'de' MMMM, yyyy", { locale: es })}</span>
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-grow">
                {notice.body ? (
                  <p className="text-sm text-muted-foreground">{notice.body}</p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No hay más detalles.</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="text-center py-12 shadow-lg">
          <CardHeader>
            <Newspaper className="mx-auto h-12 w-12 text-muted-foreground" />
            <CardTitle className="mt-4">No hay avisos</CardTitle>
            <CardDescription>No hay avisos recientes publicados.</CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}

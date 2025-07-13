
'use client';

import { PageTitle } from "@/components/common/PageTitle";
import { Award, Construction } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function TeacherQualificationsPage() {
  return (
    <div className="space-y-6">
      <PageTitle title="Calificaciones" icon={Award} />
      
      <Card className="shadow-lg animate-fade-in text-center py-12">
        <CardHeader>
            <Construction className="h-16 w-16 mx-auto text-primary" />
            <CardTitle className="mt-4 text-2xl">Página en Reconstrucción</CardTitle>
            <CardDescription className="max-w-md mx-auto">
                Hemos integrado la gestión de tareas y la calificación en una sola página para una mejor experiencia.
            </CardDescription>
        </CardHeader>
        <CardContent>
            <p className="text-muted-foreground mb-6">
                Ahora puedes crear tareas y calificar las entregas desde la misma sección.
            </p>
            <Button asChild>
                <Link href="/teacher/grades">
                    Ir a Tareas y Calificaciones
                </Link>
            </Button>
        </CardContent>
      </Card>
    </div>
  );
}

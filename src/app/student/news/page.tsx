import { PageTitle } from "@/components/common/PageTitle";
import { Newspaper, User, Building, Download, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getConnection } from "@/lib/db";
import { unstable_noStore as noStore } from 'next/cache';

// NOTE: This page currently uses a mocked student ID. 
// In a real app, you would get this from the user's session.
const MOCKED_STUDENT_ID = 'S001';

interface Notice {
  id: string;
  title: string;
  date: string; 
  sender: string;
  status: "urgente" | "informativo" | "normal" | "warning";
  body?: string;
  fileName?: string | null;
}

async function getNoticesForStudent(studentId: string): Promise<Notice[]> {
  noStore();
  const conn = await getConnection();
  try {
    // 1. Get general announcements
    const [generalNoticesResult] = await conn.query(
      `SELECT id, titulo, fecha, remitente, estado, contenido, nombre_archivo FROM comunicados ORDER BY fecha DESC`
    );
    const generalNotices = (generalNoticesResult as any[]).map(n => ({
        id: n.id,
        title: n.titulo,
        date: n.fecha,
        sender: n.remitente,
        status: n.estado,
        body: n.contenido,
        fileName: n.nombre_archivo,
    }));

    // 2. Get student's courses
    const [studentCoursesResult] = await conn.query(
        `SELECT id_curso FROM estudiantes_cursos WHERE id_estudiante = ?`,
        [studentId]
    );
    const courseIds = (studentCoursesResult as any[]).map(c => c.id_curso);

    let courseNotices: Notice[] = [];
    if (courseIds.length > 0) {
        // 3. Get announcements for those courses
        const [courseNoticesResult] = await conn.query(
        `SELECT a.id, a.titulo, a.fecha, a.contenido, c.nombre AS remitente 
         FROM anuncios_cursos a
         JOIN cursos c ON a.id_curso = c.id
         WHERE a.id_curso IN (?)
         ORDER BY a.fecha DESC`,
        [courseIds]
      );
      courseNotices = (courseNoticesResult as any[]).map(n => ({
        id: n.id,
        title: n.titulo,
        date: n.fecha,
        sender: n.remitente,
        status: "informativo", // Course announcements are informational by default
        body: n.contenido,
        fileName: null,
      }));
    }

    // 4. Combine and sort
    const allNotices = [...generalNotices, ...courseNotices];
    allNotices.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    return allNotices;
  } finally {
    conn.release();
  }
}

export default async function StudentNewsPage() {
  const notices = await getNoticesForStudent(MOCKED_STUDENT_ID);

  const statusMap: { [key: string]: { label: string, color: string } } = {
    urgente: { label: 'Urgente', color: 'bg-red-500/20 text-red-600 border-red-500/30' },
    informativo: { label: 'Informativo', color: 'bg-blue-500/20 text-blue-600 border-blue-500/30' },
    normal: { label: 'Normal', color: 'bg-green-500/20 text-green-600 border-green-500/30' },
    warning: { label: 'Advertencia', color: 'bg-yellow-500/20 text-yellow-600 border-yellow-500/30' },
  };

  const getSenderIcon = (sender: string) => {
    if (sender.toLowerCase() === 'administración') {
      return <Building className="h-4 w-4" />;
    }
    return <User className="h-4 w-4" />;
  };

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
              {notice.fileName && (
                <CardFooter className="pt-4 border-t">
                  <Button variant="outline" size="sm" className="w-full">
                    <Download className="mr-2 h-4 w-4" />
                    Descargar Archivo ({notice.fileName})
                  </Button>
                </CardFooter>
              )}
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

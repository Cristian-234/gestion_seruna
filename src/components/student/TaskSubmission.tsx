'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { maxTaskFileSize, type CourseTask } from '@/lib/course-work';

function fileBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result.split(',')[1] ?? '');
      else reject(new Error('No se pudo leer el archivo.'));
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

export function TaskSubmission({ course, task }: { course: number; task: CourseTask }) {
  const router = useRouter();
  const url = `/api/curso-tareas?curso=${course}&tarea=${task.id}`;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const comentario = String(data.get('comentario') ?? '').trim();
    const field = data.get('archivo');
    const file = field instanceof File && field.name ? field : null;
    if (!comentario && !file) { setError('Escribe una respuesta o adjunta un archivo.'); return; }
    if (file && (file.size === 0 || file.size > maxTaskFileSize)) { setError('Selecciona un archivo válido de hasta 4 MB.'); return; }
    setBusy(true);
    setError('');
    try {
      const archivo = file ? await fileBase64(file) : undefined;
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comentario, archivo }) });
      if (res.status === 413) throw new Error('El archivo excede el tamaño permitido.');
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'No se pudo registrar la entrega.');
      setSubmitted(true);
      setOpen(false);
      router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo registrar la entrega.'); }
    finally { setBusy(false); }
  }

  if (task.estado !== 'pendiente' || submitted || !task.activo) return <div className="flex flex-wrap items-center gap-2 pt-1">
    {submitted && <p role="status" className="text-xs">Entrega registrada.</p>}
    {task.estado !== 'pendiente' && !!task.tiene_archivo && <Button asChild size="sm" variant="outline">
      <a href={url + '&archivo=1'}><Download className="mr-2 h-4 w-4" /> Descargar mi adjunto</a>
    </Button>}
  </div>;

  return <Dialog open={open} onOpenChange={(value) => { if (!busy) { setOpen(value); if (value) setError(''); } }}>
    <DialogTrigger asChild><Button variant="outline" size="sm" aria-label={`Entregar ${task.titulo}`}><Send className="mr-2 h-4 w-4" /> Entregar tarea</Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader><DialogTitle>Entregar tarea</DialogTitle><DialogDescription className="break-words">{task.titulo} · Entrega única</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          <div className="space-y-1"><Label htmlFor="submission-comment">Respuesta</Label><Textarea id="submission-comment" name="comentario" maxLength={3000} /></div>
          <div className="space-y-1"><Label htmlFor="submission-file">Adjunto (PDF, JPG o PNG, hasta 4 MB)</Label>
            <Input id="submission-file" name="archivo" type="file" accept=".pdf,.jpg,.jpeg,.png" /></div>
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter><Button variant="outline" type="button" disabled={busy} onClick={() => setOpen(false)}>Cancelar</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar entrega'}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Plus, StickyNote, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Reminder = { id: string; text: string; color?: string };
const colors = [
  { value: 'hsl(var(--primary))', name: 'Principal' }, { value: 'hsl(var(--accent))', name: 'Acento' },
  { value: 'hsl(var(--destructive))', name: 'Urgente' }, { value: 'hsl(var(--chart-3))', name: 'Alternativo' },
];

export function TeacherReminders({ profileId }: { profileId: number }) {
  const key = `teacherPendientes_${profileId}`;
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [color, setColor] = useState(colors[0].value);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      if (Array.isArray(stored)) setReminders(stored.filter((item): item is Reminder =>
        !!item && typeof item.id === 'string' && typeof item.text === 'string'));
    } catch { setError('No se pudieron cargar los pendientes de este navegador.'); }
  }, [key]);

  function save(next: Reminder[]) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setReminders(next);
      setError('');
      return true;
    } catch { setError('No se pudieron guardar los pendientes en este navegador.'); return false; }
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (text.trim() && save([{ id: `R${Date.now()}`, text: text.trim(), color }, ...reminders])) {
      setText('');
      setOpen(false);
    }
  }

  return <section aria-labelledby="teacher-reminders" className="min-w-0 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="teacher-reminders" className="flex items-center gap-2 text-lg font-semibold"><StickyNote className="h-4 w-4" /> Pendientes</h2>
      <Button variant="outline" size="sm" onClick={() => { setError(''); setOpen(true); }}><Plus className="mr-2 h-4 w-4" /> Agregar</Button>
    </div>
    {error && !open && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {reminders.length ? <ul className="space-y-2">{reminders.map((item) =>
      <li key={item.id} className="flex items-start gap-2 rounded-md border border-l-4 p-2"
        style={{ borderLeftColor: colors.some(({ value }) => value === item.color) ? item.color : colors[0].value }}>
        <span className="min-w-0 flex-1 whitespace-pre-wrap break-words p-1 text-sm">{item.text}</span>
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Eliminar pendiente: ${item.text}`}
          onClick={() => save(reminders.filter(({ id }) => id !== item.id))}><Trash2 className="h-4 w-4" /></Button>
      </li>)}</ul> : <p className="border-y py-4 text-sm text-muted-foreground">No hay pendientes.</p>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader><DialogTitle>Nuevo pendiente</DialogTitle><DialogDescription>Se guarda en este navegador.</DialogDescription></DialogHeader>
        <form onSubmit={add} className="space-y-4">
          <div className="space-y-1"><Label htmlFor="teacher-reminder-text">Pendiente</Label>
            <Textarea id="teacher-reminder-text" value={text} onChange={(event) => setText(event.target.value)} required maxLength={500} /></div>
          <div className="flex gap-2" role="group" aria-label="Color de etiqueta">{colors.map(({ name, value }) => <button key={name} type="button"
            className={`h-7 w-7 rounded-full border ${color === value ? 'ring-2 ring-primary ring-offset-2' : ''}`}
            style={{ backgroundColor: value }} onClick={() => setColor(value)} aria-label={name} aria-pressed={value === color} />)}</div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button type="submit" disabled={!text.trim()}>Guardar pendiente</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </section>;
}

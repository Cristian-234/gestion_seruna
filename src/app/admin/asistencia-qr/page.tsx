'use client';

import { useConfirmation } from '@/components/common/ConfirmationProvider';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Download, QrCode, ScanLine, VideoOff } from 'lucide-react';
import type { IScannerControls } from '@zxing/browser';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { qrPattern, type AttendanceMark, type CardGroup, type CardRow, type IssuedCard, type MarkType } from '@/lib/asistencia-qr';

const api = '/api/asistencia-qr';
const groupLabels = { estudiante: 'Estudiante', docente: 'Docente' };

async function request<T>(query = '', body?: object): Promise<T> {
  const res = await fetch(api + query, { cache: 'no-store', ...(body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : {}) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'No se pudo completar la operación.');
  return data;
}

function section(row: { nivel: string | null; grado: number | null; seccion: string | null }) {
  return row.nivel && row.grado && row.seccion ? `${row.grado}° ${row.seccion} · ${row.nivel}` : 'Sin sección';
}

export default function AttendanceQrPage() {
  const [tab, setTab] = useState('lector');
  return <div className="space-y-5">
    <PageTitle title="Asistencia QR" icon={QrCode} />
    <Tabs value={tab} onValueChange={setTab}><TabsList>
      <TabsTrigger value="lector">Lector</TabsTrigger><TabsTrigger value="carnets">Carnets</TabsTrigger>
    </TabsList></Tabs>
    {tab === 'lector' ? <Reader /> : <Cards />}
  </div>;
}

function Reader() {
  const [mode, setMode] = useState<MarkType>('entrada');
  const [code, setCode] = useState('');
  const [camera, setCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [last, setLast] = useState<AttendanceMark>();
  const [date, setDate] = useState('');
  const [history, setHistory] = useState<{ marks: AttendanceMark[]; fecha: string }>();
  const [historyError, setHistoryError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const inFlight = useRef(false);
  const cooldown = useRef<{ code: string; mode: MarkType; until: number }>();
  const video = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setHistoryError('');
    request<{ marks: AttendanceMark[]; fecha: string }>(date ? '?fecha=' + date : '')
      .then((result) => { if (active) setHistory(result); })
      .catch((err: Error) => { if (active) setHistoryError(err.message); });
    return () => { active = false; };
  }, [date, refresh]);

  const scan = useCallback(async (value: string, source: 'camera' | 'input' | 'image') => {
    const text = value.trim();
    if (inFlight.current) return;
    if (!qrPattern.test(text)) {
      if (source !== 'camera') { setLast(undefined); setError('Escanee un carnet QR de Seruna.'); }
      return;
    }
    if (source === 'camera' && cooldown.current?.code === text && cooldown.current.mode === mode && Date.now() < cooldown.current.until) return;
    cooldown.current = { code: text, mode, until: Date.now() + 6000 };
    inFlight.current = true;
    setBusy(true);
    setError('');
    setLast(undefined);
    try {
      const result = await request<{ attendance: AttendanceMark }>('', { action: 'marcar', codigo: text, tipo: mode });
      setLast(result.attendance);
      setDate('');
      setRefresh((n) => n + 1);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo registrar.'); }
    finally {
      inFlight.current = false;
      setBusy(false);
      if (source === 'input') input.current?.focus();
    }
  }, [mode]);

  useEffect(() => {
    if (!camera || !video.current) return;
    let active = true;
    let controls: IScannerControls | undefined;
    const element = video.current;
    function stopMedia() {
      const stream = element.srcObject;
      if (stream instanceof MediaStream) stream.getTracks().forEach((track) => track.stop());
      element.srcObject = null;
    }
    setCameraError('');
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera unavailable');
        const { BrowserQRCodeReader } = await import('@zxing/browser');
        if (!active) return;
        controls = await new BrowserQRCodeReader().decodeFromConstraints({ audio: false, video: { facingMode: { ideal: 'environment' } } },
          element, (result) => { if (active && result) void scan(result.getText(), 'camera'); });
        if (!active) { controls.stop(); stopMedia(); }
      } catch {
        if (active) {
          setCameraError('No se pudo abrir la cámara. Revise los permisos o use un lector USB.');
          setCamera(false);
        }
      }
    })();
    return () => { active = false; controls?.stop(); stopMedia(); };
  }, [camera, scan]);

  async function scanImage(file: File) {
    if (file.size > 8 * 1024 * 1024) { setError('Seleccione una imagen de hasta 8 MB.'); return; }
    const url = URL.createObjectURL(file);
    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser');
      const result = await new BrowserQRCodeReader().decodeFromImageUrl(url);
      await scan(result.getText(), 'image');
    } catch {
      setLast(undefined);
      setError('No se encontró un código QR legible en la imagen.');
    } finally { URL.revokeObjectURL(url); }
  }

  return <div className="space-y-5">
    <section className="space-y-3 border-b pb-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1"><Label htmlFor="mark-type">Tipo de marcación</Label>
          <select id="mark-type" className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={mode} disabled={busy || camera}
            onChange={(e) => { setMode(e.target.value as MarkType); setError(''); setLast(undefined); }}>
            <option value="entrada">Entrada</option><option value="salida">Salida</option>
          </select>
        </div>
        <Button type="button" variant="outline" onClick={() => setCamera((active) => !active)}>
          {camera ? <VideoOff className="mr-2 h-4 w-4" /> : <Camera className="mr-2 h-4 w-4" />}
          {camera ? 'Apagar cámara' : 'Encender cámara'}
        </Button>
      </div>
      {cameraError && <p role="alert" className="text-sm text-destructive">{cameraError}</p>}
      {camera && <video ref={video} muted playsInline className="aspect-video w-full max-w-xl rounded-md bg-black object-contain" aria-label="Vista de la cámara" />}
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        const value = code;
        setCode('');
        void scan(value, 'input');
      }}>
        <div className="w-full max-w-sm space-y-1"><Label htmlFor="qr-input">Lector USB o código del carnet</Label>
          <Input ref={input} id="qr-input" type="password" autoComplete="off" spellCheck={false} value={code}
            maxLength={80} onChange={(e) => setCode(e.target.value)} />
        </div>
        <Button type="submit" disabled={busy || !code}><ScanLine className="mr-2 h-4 w-4" /> Registrar</Button>
      </form>
      <div className="max-w-sm space-y-1"><Label htmlFor="qr-image">Imagen con QR (opcional)</Label>
        <Input id="qr-image" type="file" accept="image/*" disabled={busy || camera} onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void scanImage(file);
        }} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {busy && <p role="status" className="text-sm text-muted-foreground">Registrando…</p>}
      {last && <p role="status" className="text-sm font-medium">
        {last.tipo === 'entrada' ? 'Entrada' : 'Salida'} registrada: {last.nombre} · {groupLabels[last.grupo]} · {last.hora} (Lima).
      </p>}
    </section>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h2 className="text-lg font-semibold">Marcaciones QR</h2>
      <div className="space-y-1"><Label htmlFor="qr-day">Fecha</Label><Input id="qr-day" type="date" value={date || history?.fecha || ''}
        onChange={(e) => { setDate(e.target.value); setHistory(undefined); }} /></div>
    </div>
    {historyError && <p role="alert" className="text-sm text-destructive">{historyError}</p>}
    {!history && !historyError && <p role="status" className="text-sm text-muted-foreground">Cargando marcaciones…</p>}
    {history && <Table>
      <TableHeader><TableRow><TableHead>Hora (Lima)</TableHead><TableHead>Nombre</TableHead><TableHead>Perfil</TableHead><TableHead>Sección</TableHead><TableHead>Tipo</TableHead></TableRow></TableHeader>
      <TableBody>{history.marks.map((mark) => <TableRow key={mark.grupo + ':' + mark.id}>
        <TableCell>{mark.hora}</TableCell><TableCell>{mark.nombre}</TableCell><TableCell>{groupLabels[mark.grupo]}</TableCell>
        <TableCell className="capitalize">{mark.grupo === 'docente' ? '—' : section(mark)}</TableCell>
        <TableCell><Badge variant="outline">{mark.tipo === 'entrada' ? 'Entrada' : 'Salida'}</Badge></TableCell>
      </TableRow>)}
      {!history.marks.length && <TableRow><TableCell colSpan={5}>No hay marcaciones QR para esta fecha.</TableCell></TableRow>}</TableBody>
    </Table>}
    {history?.marks.length === 200 && <p className="text-sm text-muted-foreground">Se muestran las 200 marcaciones más recientes de la fecha.</p>}
  </div>;
}

async function downloadCard(card: IssuedCard) {
  const [{ default: QRCode }, { jsPDF }] = await Promise.all([import('qrcode'), import('jspdf')]);
  const qr = await QRCode.toDataURL(card.codigo, { errorCorrectionLevel: 'M', width: 450, margin: 4 });
  const pdf = new jsPDF({ unit: 'mm', format: [85.6, 54], orientation: 'landscape' });
  pdf.setFillColor(94, 22, 46);
  pdf.rect(0, 0, 85.6, 11, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(8);
  pdf.text(pdf.splitTextToSize(card.colegio, 76).slice(0, 2), 4.8, 4.8);
  pdf.setTextColor(20, 20, 20);
  pdf.addImage(qr, 'PNG', 53, 14, 30, 30);
  pdf.setFontSize(8);
  pdf.text((card.grupo === 'docente' ? 'Carnet docente' : 'Carnet estudiantil') + ' · ' + card.anio, 5, 18);
  pdf.setFontSize(10);
  const name = pdf.splitTextToSize(card.nombre, 45) as string[];
  if (name.length > 3) pdf.setFontSize(8);
  const lines = pdf.splitTextToSize(card.nombre, 45) as string[];
  pdf.text(lines.slice(0, 4).map((line, i) => i === 3 && lines.length > 4 ? line.trimEnd() + '…' : line), 5, 25);
  pdf.setFontSize(8);
  if (card.grupo === 'estudiante') pdf.text(section(card), 5, 44);
  pdf.text('Vigente hasta ' + card.vence, 5, 49);
  pdf.save('carnet-' + card.grupo + '-' + card.id + '-' + card.anio + '.pdf');
}

function Cards() {
  const confirmAction = useConfirmation();
  const [group, setGroup] = useState<CardGroup>('estudiante');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<CardRow[]>();
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [card, setCard] = useState<IssuedCard>();
  useEffect(() => {
    let active = true;
    request<{ students: CardRow[] } | { teachers: CardRow[] }>('?' + new URLSearchParams({ vista: 'carnets', grupo: group, q: query }))
      .then((data) => { if (active) setRows('teachers' in data ? data.teachers : data.students); })
      .catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [group, query, refresh]);

  async function action(row: CardRow, op: 'emitir' | 'revocar') {
    if (busy) return;
    if ((op === 'revocar' || row.emitido) && !await confirmAction(op === 'revocar'
      ? { title: 'Revocar carnet', description: `El carnet de ${row.nombre} dejará de ser válido.`, confirmText: 'Revocar carnet', variant: 'destructive' }
      : { title: 'Reponer carnet', description: `El carnet anterior de ${row.nombre} dejará de ser válido.`, confirmText: 'Emitir nuevo carnet' })) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const payload = { action: op, [group]: row.id };
      if (op === 'emitir') setCard(await request<IssuedCard>('', payload));
      else {
        await request('', payload);
        setMessage('Carnet revocado.');
      }
      setRefresh((n) => n + 1);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo completar la operación.'); }
    finally { setBusy(false); }
  }

  const isTeacher = group === 'docente';
  const columnCount = isTeacher ? 3 : 4;
  return <div className="space-y-4">
    <Tabs value={group} onValueChange={(value) => {
      setGroup(value as CardGroup);
      setRows(undefined);
      setQuery('');
      setSearch('');
      setMessage('');
      setError('');
    }}><TabsList aria-label="Perfil del carnet">
      <TabsTrigger value="estudiante" disabled={busy}>Estudiantes</TabsTrigger>
      <TabsTrigger value="docente" disabled={busy}>Docentes</TabsTrigger>
    </TabsList></Tabs>
    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
      e.preventDefault();
      setError('');
      setQuery(search.trim());
      setRefresh((n) => n + 1);
    }}>
      <div className="w-full max-w-sm space-y-1"><Label htmlFor="card-search">{groupLabels[group]}</Label>
        <Input id="card-search" maxLength={100} placeholder="Nombre o DNI" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <Button type="submit" variant="outline">Buscar</Button>
    </form>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {message && <p role="status" className="text-sm">{message}</p>}
    {!rows && !error && <p role="status" className="text-sm text-muted-foreground">Cargando…</p>}
    {rows && <Table>
      <TableHeader><TableRow><TableHead>{groupLabels[group]}</TableHead>{!isTeacher && <TableHead>Sección</TableHead>}<TableHead>Carnet</TableHead><TableHead>Acciones</TableHead></TableRow></TableHeader>
      <TableBody>{rows.map((row) => <TableRow key={row.id + ':' + row.anio}>
        <TableCell className="font-medium">{row.nombre}<span className="block text-xs text-muted-foreground">{row.dni}</span></TableCell>
        {!isTeacher && <TableCell className="capitalize">{section(row)}</TableCell>}
        <TableCell><Badge variant={row.emitido ? 'default' : 'outline'}>{row.emitido ? 'Vigente' : 'Sin carnet vigente'}</Badge></TableCell>
        <TableCell><div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void action(row, 'emitir')}>{row.emitido ? 'Reponer carnet' : 'Emitir carnet'}</Button>
          {!!row.emitido && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void action(row, 'revocar')}>Revocar</Button>}
        </div></TableCell>
      </TableRow>)}
      {!rows.length && <TableRow><TableCell colSpan={columnCount}>{isTeacher ? 'No se encontraron docentes activos.' : 'No se encontraron estudiantes con matrícula vigente.'}</TableCell></TableRow>}</TableBody>
    </Table>}
    {rows?.length === 50 && <p className="text-sm text-muted-foreground">Se muestran 50 resultados. Busca por nombre o DNI para acotar la lista.</p>}
    {card && <Dialog open onOpenChange={(open) => { if (!open) setCard(undefined); }}>
      <DialogContent><DialogHeader><DialogTitle>Carnet emitido</DialogTitle>
        <DialogDescription>{card.nombre} · {card.grupo === 'docente' ? 'Docente' : section(card)} · {card.anio}</DialogDescription></DialogHeader>
        <p className="text-sm">Vence el {card.vence}. Descargue el PDF antes de cerrar.</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button onClick={() => void downloadCard(card).catch(() => setError('No se pudo generar el PDF. Vuelva a intentar.'))}>
          <Download className="mr-2 h-4 w-4" /> Descargar carnet PDF
        </Button>
      </DialogContent>
    </Dialog>}
  </div>;
}

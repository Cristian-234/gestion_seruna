'use client';

import { useConfirmation } from '@/components/common/ConfirmationProvider';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { Camera, Download, Eye, EyeOff, ImagePlus, QrCode, ScanLine, UserSearch, VideoOff } from 'lucide-react';
import type { IScannerControls } from '@zxing/browser';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { attendanceDni, normalizeAttendanceCode, type AttendanceCardDetails, type AttendanceMark, type AttendancePerson, type CardGroup, type CardRow, type IssuedCard, type MarkType } from '@/lib/asistencia-qr';
import { cardWidth, cardHeight, renderAttendanceCard } from '@/lib/attendance-card-art';
import { initialConfig } from '@/lib/config';
import { attendanceStates } from '@/lib/attendance-review';
import { PortalLoading } from '@/components/layout/PortalLoading';

const AttendanceOperations = dynamic(() => import('./AttendanceOperations').then(module => module.AttendanceOperations), {
  loading: PortalLoading,
});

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
    <Tabs value={tab} onValueChange={setTab}><TabsList className="h-auto flex-wrap">
      <TabsTrigger value="lector">Lector</TabsTrigger><TabsTrigger value="carnets">Carnets</TabsTrigger>
      <TabsTrigger value="revision">Revisión diaria</TabsTrigger><TabsTrigger value="jornadas">Jornadas</TabsTrigger>
    </TabsList></Tabs>
    {tab === 'lector' ? <Reader /> : tab === 'carnets' ? <Cards /> :
      <AttendanceOperations key={tab} view={tab === 'jornadas' ? 'jornadas' : 'revision'} />}
  </div>;
}

function Reader() {
  const [mode, setMode] = useState<MarkType>('entrada');
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [camera, setCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [last, setLast] = useState<AttendanceMark>();
  const [dniSearch, setDniSearch] = useState(false);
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
    const text = normalizeAttendanceCode(value);
    if (inFlight.current) return;
    if (!text) {
      if (source !== 'camera') { setLast(undefined); setError('Escanee un QR válido o use la búsqueda por DNI.'); }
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
        <Button type="button" variant="outline" disabled={busy} onClick={() => {
          setCamera(false);
          setDniSearch(true);
        }}><UserSearch className="mr-2 h-4 w-4" /> Buscar por DNI</Button>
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
        <div className="w-full max-w-sm space-y-1"><Label htmlFor="qr-input">Código QR del carné o lector USB</Label>
          <div className="flex gap-1">
            <Input ref={input} id="qr-input" type={showCode ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={code}
              maxLength={80} onChange={(e) => setCode(e.target.value)} />
            <Button type="button" variant="outline" size="icon" className="shrink-0" aria-label={showCode ? 'Ocultar código' : 'Mostrar código'}
              onClick={() => { setShowCode((visible) => !visible); input.current?.focus(); }}>
              {showCode ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </Button>
          </div>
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
        {last.tipo === 'entrada' ? 'Entrada' : 'Salida'} registrada: {last.nombre} · {groupLabels[last.grupo]} · {last.hora} (Lima)
        {last.tipo === 'entrada' && ` · ${attendanceStates[last.estado]}`}.
      </p>}
    </section>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h2 className="text-lg font-semibold">Marcaciones de asistencia</h2>
      <div className="space-y-1"><Label htmlFor="qr-day">Fecha</Label><Input id="qr-day" type="date" value={date || history?.fecha || ''}
        onChange={(e) => { setDate(e.target.value); setHistory(undefined); }} /></div>
    </div>
    {historyError && <p role="alert" className="text-sm text-destructive">{historyError}</p>}
    {!history && !historyError && <p role="status" className="text-sm text-muted-foreground">Cargando marcaciones…</p>}
    {history && <Table>
      <TableHeader><TableRow><TableHead>Hora (Lima)</TableHead><TableHead>Nombre</TableHead><TableHead>Perfil</TableHead><TableHead>Sección</TableHead><TableHead>Tipo</TableHead><TableHead>Origen</TableHead></TableRow></TableHeader>
      <TableBody>{history.marks.map((mark) => <TableRow key={mark.grupo + ':' + mark.id}>
        <TableCell>{mark.hora}</TableCell><TableCell>{mark.nombre}</TableCell><TableCell>{groupLabels[mark.grupo]}</TableCell>
        <TableCell className="capitalize">{mark.grupo === 'docente' ? '—' : section(mark)}</TableCell>
        <TableCell><Badge variant="outline">{mark.tipo === 'entrada' ? `Entrada · ${attendanceStates[mark.estado]}` : 'Salida'}</Badge></TableCell>
        <TableCell>{mark.origen === 'qr' ? 'QR' : 'Manual'}</TableCell>
      </TableRow>)}
      {!history.marks.length && <TableRow><TableCell colSpan={6}>No hay marcaciones para esta fecha.</TableCell></TableRow>}</TableBody>
    </Table>}
    {history?.marks.length === 200 && <p className="text-sm text-muted-foreground">Se muestran las 200 marcaciones más recientes de la fecha.</p>}
    {dniSearch && <DniAttendance mode={mode} onClose={() => setDniSearch(false)} onMarked={(attendance) => {
      setLast(attendance);
      setError('');
      setDate('');
      setRefresh((n) => n + 1);
      setDniSearch(false);
    }} />}
  </div>;
}

function DniAttendance({ mode, onClose, onMarked }: {
  mode: MarkType; onClose: () => void; onMarked: (attendance: AttendanceMark) => void;
}) {
  const [dni, setDni] = useState('');
  const [people, setPeople] = useState<AttendancePerson[]>();
  const [selected, setSelected] = useState<AttendancePerson>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function find() {
    setError('');
    setPeople(undefined);
    setSelected(undefined);
    const parsed = attendanceDni.safeParse(dni);
    if (!parsed.success) { setError('El DNI debe tener 8 dígitos.'); return; }
    setBusy(true);
    try {
      const { personas } = await request<{ personas: AttendancePerson[] }>('', { action: 'buscar_dni', dni: parsed.data });
      setPeople(personas);
      if (personas.length === 1) setSelected(personas[0]);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo buscar el DNI.'); }
    finally { setBusy(false); }
  }

  async function confirm() {
    if (!selected || busy) return;
    setError('');
    setBusy(true);
    try {
      const { attendance } = await request<{ attendance: AttendanceMark }>('', {
        action: 'marcar_dni', dni, id: selected.id, grupo: selected.grupo, tipo: mode,
      });
      onMarked(attendance);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo registrar la asistencia.'); }
    finally { setBusy(false); }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg">
      <DialogHeader><DialogTitle>Buscar por DNI</DialogTitle>
        <DialogDescription>Marcación manual de {mode}</DialogDescription>
      </DialogHeader>
      <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); if (!busy) void find(); }}>
        <div className="min-w-0 flex-1 space-y-1"><Label htmlFor="attendance-dni">DNI</Label>
          <Input id="attendance-dni" inputMode="numeric" autoComplete="off" maxLength={8} value={dni} disabled={busy}
            onChange={(event) => { setDni(event.target.value.replace(/\D/g, '')); setPeople(undefined); setSelected(undefined); setError(''); }} />
        </div>
        <Button type="submit" variant="outline" disabled={busy || dni.length !== 8}>Buscar</Button>
      </form>
      {people?.length === 0 && <p role="status" className="text-sm text-muted-foreground">No hay un estudiante o docente vigente con ese DNI.</p>}
      {!!people?.length && <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">Persona identificada</legend>
        {people.map((person) => <label key={person.grupo + ':' + person.id} className="flex items-center gap-2 rounded-md border p-3">
          <input type="radio" name="attendance-person" className="shrink-0 accent-primary" disabled={busy}
            checked={selected?.id === person.id && selected?.grupo === person.grupo} onChange={() => setSelected(person)} />
          <span className="min-w-0 break-words text-sm">
            <span className="block font-medium">{person.nombre}</span>
            <span className="text-muted-foreground">{groupLabels[person.grupo]}{person.grupo === 'estudiante' ? ' · ' + section(person) : ''}</span>
          </span>
        </label>)}
      </fieldset>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {busy && <p role="status" className="text-sm text-muted-foreground">Procesando…</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
        <Button disabled={busy || !selected} onClick={() => void confirm()}>Confirmar {mode}</Button>
      </div>
    </DialogContent>
  </Dialog>;
}

type CardDraft = AttendanceCardDetails & { replacing: boolean };

function CardDialog({ draft, onClose, onIssued }: { draft: CardDraft; onClose: () => void; onIssued: () => void }) {
  const photoInput = useRef<HTMLInputElement>(null);
  const [issued, setIssued] = useState<IssuedCard>();
  const [photo, setPhoto] = useState<File>();
  const [photoError, setPhotoError] = useState('');
  const [art, setArt] = useState<Awaited<ReturnType<typeof renderAttendanceCard>>>();
  const [failure, setFailure] = useState('');
  const [previewFailed, setPreviewFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState<'issuing' | 'downloading'>();
  const card = issued ?? draft;
  const roleLabel = card.grupo === 'docente' ? 'Carné docente' : 'Carné de estudiante';

  useEffect(() => {
    let active = true;
    renderAttendanceCard(card, photo)
      .then((preview) => { if (active) setArt(preview); })
      .catch(() => { if (active) setPreviewFailed(true); });
    return () => { active = false; };
  }, [card, photo, attempt]);

  function choosePhoto(file?: File) {
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)) {
      setPhotoError('Seleccione una foto JPG, PNG o WebP de hasta 10 MB.');
      return;
    }
    if (photo === file) return;
    setPhotoError('');
    setFailure('');
    setArt(undefined);
    setPreviewFailed(false);
    setPhoto(file);
  }

  async function issue() {
    if (!art || pending || (photo && !art.hasPhoto)) return;
    setPending('issuing');
    setFailure('');
    try {
      const result = await request<IssuedCard>('', { action: 'emitir', [draft.grupo]: draft.id });
      setArt(undefined);
      setIssued(result);
      onIssued();
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'No se pudo emitir el carné.');
    } finally { setPending(undefined); }
  }

  async function download() {
    if (!issued || !art || pending) return;
    setPending('downloading');
    setFailure('');
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ unit: 'mm', format: [cardWidth, cardHeight], orientation: 'landscape', compress: true });
      pdf.setProperties({ title: roleLabel, author: card.colegio });
      pdf.addImage(art.image, 'PNG', 0, 0, cardWidth, cardHeight);
      pdf.save(`carnet-${card.grupo}-${card.anio}.pdf`);
    } catch {
      setFailure('No se pudo generar el PDF. Vuelva a intentar.');
    } finally {
      setPending(undefined);
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-lg">
      <DialogHeader><DialogTitle>{issued ? roleLabel + ' emitido' : 'Vista previa del carné'}</DialogTitle>
        <DialogDescription>{card.nombre} · {card.grupo === 'docente' ? 'Docente' : section(card)} · Vigente hasta el {card.vence.split('-').reverse().join('/')}</DialogDescription>
      </DialogHeader>
      {art && <Image unoptimized src={art.image} width={1027} height={648} className="h-auto w-full rounded-lg border"
        alt={`${roleLabel} de ${card.nombre}${issued ? ' con QR de asistencia' : ' (vista previa)'}`} />}
      {!art && !previewFailed && <p role="status" className="text-sm text-muted-foreground">Preparando carné…</p>}
      {previewFailed && <div className="space-y-2">
        <p role="alert" className="text-sm text-destructive">No se pudo preparar la vista previa.</p>
        <Button variant="outline" onClick={() => { setPreviewFailed(false); setAttempt((n) => n + 1); }}>Reintentar vista previa</Button>
      </div>}
      <div className="space-y-2">
        <p className="text-sm font-medium">Foto para este carné</p>
        <Input ref={photoInput} id="card-photo" type="file" className="hidden" accept="image/jpeg,image/png,image/webp" disabled={!!pending} onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) choosePhoto(file);
        }} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={!!pending} onClick={() => photoInput.current?.click()}>
            <ImagePlus aria-hidden="true" />{photo ? 'Cambiar foto' : 'Elegir foto'}
          </Button>
          {photo && <Button variant="ghost" size="sm" disabled={!!pending} onClick={() => choosePhoto()}>Quitar foto</Button>}
        </div>
        {photo && <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="min-w-0 truncate">{photo.name}</span>
        </div>}
        {photoError && <p role="alert" className="text-sm text-destructive">{photoError}</p>}
        {art && !art.hasPhoto && (photo || card.foto_url) &&
          <p role="status" className="text-sm text-muted-foreground">
            {photo ? 'No se pudo abrir la foto seleccionada. Elija otro archivo o quite la foto.'
              : 'No se pudo usar la foto de la ficha. Puede elegir un archivo de su dispositivo.'}
          </p>}
      </div>
      {!issued && draft.replacing && <p className="text-sm text-destructive">Al confirmar, el carné anterior dejará de ser válido.</p>}
      {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
      {issued ? <>
        <Button disabled={!!pending || !art || !!(photo && !art.hasPhoto)} onClick={() => void download()}>
          <Download className="mr-2 h-4 w-4" />{pending === 'downloading' ? 'Generando PDF…' : 'Descargar carnet PDF'}
        </Button>
        <p className="text-xs text-muted-foreground">Descargue el PDF antes de cerrar. El carné no se puede volver a descargar sin reponerlo.</p>
      </> : <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" disabled={!!pending} onClick={onClose}>Cancelar</Button>
        <Button disabled={!!pending || !art || !!(photo && !art.hasPhoto)} onClick={() => void issue()}>
          {pending === 'issuing' ? 'Emitiendo…' : draft.replacing ? 'Confirmar reposición' : 'Confirmar emisión'}
        </Button>
      </div>}
    </DialogContent>
  </Dialog>;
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
  const [draft, setDraft] = useState<CardDraft>();
  useEffect(() => {
    let active = true;
    request<{ students: CardRow[] } | { teachers: CardRow[] }>('?' + new URLSearchParams({ vista: 'carnets', grupo: group, q: query }))
      .then((data) => { if (active) setRows('teachers' in data ? data.teachers : data.students); })
      .catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [group, query, refresh]);

  async function revoke(row: CardRow) {
    if (busy) return;
    if (!await confirmAction({ title: 'Revocar carnet', description: `El carnet de ${row.nombre} dejará de ser válido.`,
      confirmText: 'Revocar carnet', variant: 'destructive' })) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await request('', { action: 'revocar', [group]: row.id });
      setMessage('Carnet revocado.');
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
          <Button size="sm" variant="outline" disabled={busy}
            onClick={() => setDraft({ id: row.id, nombre: row.nombre, nivel: row.nivel, grado: row.grado, seccion: row.seccion,
              anio: row.anio, vence: row.vence, foto_url: row.foto_url, grupo: group, colegio: initialConfig.name, replacing: !!row.emitido })}>
            {row.emitido ? 'Reponer carnet' : 'Emitir carnet'}
          </Button>
          {!!row.emitido && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void revoke(row)}>Revocar</Button>}
        </div></TableCell>
      </TableRow>)}
      {!rows.length && <TableRow><TableCell colSpan={columnCount}>{isTeacher ? 'No se encontraron docentes activos.' : 'No se encontraron estudiantes con matrícula vigente.'}</TableCell></TableRow>}</TableBody>
    </Table>}
    {rows?.length === 50 && <p className="text-sm text-muted-foreground">Se muestran 50 resultados. Busca por nombre o DNI para acotar la lista.</p>}
    {draft && <CardDialog draft={draft} onClose={() => setDraft(undefined)} onIssued={() => setRefresh((n) => n + 1)} />}
  </div>;
}

'use client';

/**
 * Asistente virtual de Seruna dentro del aula virtual.
 *
 * Botón flotante con la mascota institucional que abre una ventana de chat.
 * Responde preguntas sobre el colegio, la academia y el uso de la plataforma,
 * adapta sus respuestas al rol del usuario (estudiante, docente o administrador)
 * y ofrece botones para ir directo a la sección correspondiente.
 *
 * El procesamiento se hace en el navegador (ver src/lib/asistente/motor.ts),
 * por lo que no usa la base de datos ni modifica el inicio de sesión.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowRight, MessageCircle, Send, X } from 'lucide-react';

import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { rolDesdeUsuario, type Accion } from '@/lib/asistente/base-aula';
import {
  NOMBRE_ASISTENTE,
  WHATSAPP,
  responder,
  saludo,
  sugerenciasIniciales,
} from '@/lib/asistente/motor';
import estilos from './AsistenteSeruna.module.css';

interface Mensaje {
  id: number;
  autor: 'bot' | 'usuario';
  texto: string;
  accion?: Accion;
}

/** Páginas donde el asistente no se muestra. */
const RUTAS_OCULTAS = ['/logout', '/admin/id-card'];

const urlWhatsApp = (texto: string) =>
  `https://wa.me/${WHATSAPP.numero}?text=${encodeURIComponent(texto)}`;

export function AsistenteSeruna() {
  const { usuario } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const rol = rolDesdeUsuario(usuario?.rol);
  const nombre = usuario?.primer_nombre || usuario?.nombre?.split(' ')[0];

  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [sugerencias, setSugerencias] = useState<string[]>([]);
  const [entrada, setEntrada] = useState('');
  const [escribiendo, setEscribiendo] = useState(false);
  const [mostrarAviso, setMostrarAviso] = useState(true);

  const contador = useRef(0);
  const lista = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const ultimoBot = useRef<HTMLDivElement>(null);

  const nuevoId = () => ++contador.current;

  // Saludo inicial (se renueva si cambia el usuario: inicio o cierre de sesión)
  useEffect(() => {
    setMensajes([{ id: nuevoId(), autor: 'bot', texto: saludo(rol, nombre) }]);
    setSugerencias(sugerenciasIniciales(rol));
  }, [rol, nombre]);

  // Al abrir: foco en el campo de texto
  useEffect(() => {
    if (abierto) {
      setMostrarAviso(false);
      setTimeout(() => campo.current?.focus(), 150);
    }
  }, [abierto]);

  // Cerrar con Escape
  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, []);

  // Mostrar el inicio de la última respuesta del asistente
  useEffect(() => {
    if (!lista.current) return;
    const ultimo = mensajes[mensajes.length - 1];
    if (ultimo?.autor === 'bot' && ultimoBot.current) {
      lista.current.scrollTo({ top: ultimoBot.current.offsetTop - 12, behavior: 'smooth' });
    } else {
      lista.current.scrollTo({ top: lista.current.scrollHeight, behavior: 'smooth' });
    }
  }, [mensajes, escribiendo]);

  const enviar = useCallback(
    (texto: string) => {
      const pregunta = texto.trim();
      if (!pregunta || escribiendo) return;
      setEntrada('');
      setSugerencias([]);
      setMensajes((m) => [...m, { id: nuevoId(), autor: 'usuario', texto: pregunta }]);
      setEscribiendo(true);

      const r = responder(pregunta, rol);
      const espera = Math.min(1100, 380 + r.texto.length * 3);
      setTimeout(() => {
        setEscribiendo(false);
        setMensajes((m) => [...m, { id: nuevoId(), autor: 'bot', texto: r.texto, accion: r.accion }]);
        setSugerencias(r.sugerencias);
      }, espera);
    },
    [escribiendo, rol],
  );

  const irA = (accion: Accion) => {
    router.push(accion.ruta);
    if (window.innerWidth < 640) setAbierto(false);
  };

  const ultimoBotId = useMemo(() => [...mensajes].reverse().find((m) => m.autor === 'bot')?.id, [mensajes]);

  if (RUTAS_OCULTAS.some((r) => pathname?.startsWith(r))) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6 print:hidden">
      {abierto && (
        <section
          role="dialog"
          aria-label={`Asistente virtual ${NOMBRE_ASISTENTE}`}
          className={cn(
            estilos.panel,
            'flex h-[min(600px,calc(100dvh-7rem))] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl sm:w-[380px]',
          )}
        >
          {/* Cabecera */}
          <header className="flex items-center gap-3 bg-primary px-4 py-3 text-primary-foreground">
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-accent bg-secondary">
              <Image src="/asistente/avatar.png" alt="" fill sizes="44px" className="object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-headline text-base font-bold leading-tight">{NOMBRE_ASISTENTE}</p>
              <p className="flex items-center gap-1.5 text-xs opacity-90">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Asistente virtual de Seruna
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              aria-label="Cerrar asistente"
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 transition hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </header>

          {/* Mensajes */}
          <div ref={lista} className="relative flex-1 space-y-3 overflow-y-auto bg-muted/40 px-4 py-4">
            <div className="flex justify-center pb-1">
              <Image
                src="/asistente/saluda.png"
                alt={NOMBRE_ASISTENTE}
                width={96}
                height={160}
                className={cn(estilos.mascota, 'h-28 w-auto drop-shadow-md')}
                priority
              />
            </div>

            {mensajes.map((m) => (
              <div
                key={m.id}
                ref={m.id === ultimoBotId ? ultimoBot : undefined}
                className={cn(estilos.mensaje, 'flex', m.autor === 'usuario' ? 'justify-end' : 'justify-start')}
              >
                <div
                  className={cn(
                    'max-w-[86%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm',
                    m.autor === 'usuario'
                      ? 'rounded-br-md bg-primary text-primary-foreground'
                      : 'rounded-bl-md border-l-[3px] border-accent bg-card',
                  )}
                >
                  {m.texto}
                  {m.accion && (
                    <button
                      type="button"
                      onClick={() => irA(m.accion as Accion)}
                      className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
                    >
                      {m.accion.texto}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {escribiendo && (
              <div className={cn(estilos.mensaje, 'flex justify-start')} aria-live="polite">
                <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border-l-[3px] border-accent bg-card px-4 py-3 shadow-sm">
                  <span className="sr-only">{NOMBRE_ASISTENTE} está escribiendo</span>
                  <span className={cn(estilos.punto, 'h-1.5 w-1.5 rounded-full bg-primary')} />
                  <span className={cn(estilos.punto, 'h-1.5 w-1.5 rounded-full bg-primary')} />
                  <span className={cn(estilos.punto, 'h-1.5 w-1.5 rounded-full bg-primary')} />
                </div>
              </div>
            )}
          </div>

          {/* Sugerencias */}
          {sugerencias.length > 0 && !escribiendo && (
            <div className="flex flex-wrap gap-1.5 border-t border-border px-3 py-2.5">
              {sugerencias.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => enviar(s)}
                  className="rounded-full border border-primary/25 bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground transition hover:border-primary hover:bg-primary hover:text-primary-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Entrada */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              enviar(entrada);
            }}
            className="flex items-center gap-2 border-t border-border px-3 py-2.5"
          >
            <input
              ref={campo}
              value={entrada}
              onChange={(e) => setEntrada(e.target.value)}
              placeholder="Escribe tu pregunta…"
              maxLength={300}
              aria-label="Tu pregunta"
              className="h-10 flex-1 rounded-full border border-input bg-background px-4 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-ring/30"
            />
            <button
              type="submit"
              aria-label="Enviar"
              disabled={!entrada.trim() || escribiendo}
              className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary/90 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
          <a
            href={urlWhatsApp('Hola, tengo una consulta.')}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 pb-2.5 text-xs text-muted-foreground transition hover:text-primary"
          >
            <MessageCircle className="h-3.5 w-3.5" /> ¿Prefieres hablar con una persona? WhatsApp {WHATSAPP.texto}
          </a>
        </section>
      )}

      {!abierto && (
        <div className="flex items-center gap-3">
          {mostrarAviso && (
            <button
              type="button"
              onClick={() => setAbierto(true)}
              className={cn(
                estilos.aviso,
                'hidden rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-primary shadow-lg sm:block',
              )}
            >
              ¿Dudas? ¡Pregúntame!
            </button>
          )}
          <button
            type="button"
            onClick={() => setAbierto(true)}
            aria-label={`Abrir asistente virtual ${NOMBRE_ASISTENTE}`}
            className={cn(
              estilos.burbuja,
              'relative h-16 w-16 overflow-hidden rounded-full border-[3px] border-card bg-secondary shadow-xl ring-2 ring-primary/70 transition hover:scale-105',
            )}
          >
            <Image src="/asistente/avatar.png" alt="" fill sizes="64px" className="object-cover" />
          </button>
        </div>
      )}
    </div>
  );
}

export default AsistenteSeruna;

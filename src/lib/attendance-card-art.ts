import type { AttendanceCardDetails } from '@/lib/asistencia-qr';
import crest from '@/recursos/insignia_excelencia.png';

export const cardWidth = 85.6;
export const cardHeight = 54;
const scale = 12;
const wine = '#551429';
const ink = '#261820';
const muted = '#654e57';

function loadImage(src?: string) {
  if (!src) return Promise.resolve(null);
  return new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    function finish(result: HTMLImageElement | null) {
      window.clearTimeout(timeout);
      image.onload = image.onerror = null;
      resolve(result);
    }
    const timeout = window.setTimeout(() => finish(null), 3000);
    image.crossOrigin = 'anonymous';
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = src;
  });
}

function photoSource(value?: string | null) {
  if (!value) return;
  try {
    const url = new URL(value, window.location.origin);
    if (url.protocol === 'https:' || url.origin === window.location.origin) return url.href;
  } catch {
    return;
  }
}

function contained(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const ratio = Math.min(w / image.naturalWidth, h / image.naturalHeight);
  const width = image.naturalWidth * ratio;
  const height = image.naturalHeight * ratio;
  ctx.drawImage(image, x + (w - width) / 2, y + (h - height) / 2, width, height);
}

function wrap(ctx: CanvasRenderingContext2D, value: string, width: number) {
  // Split overlong words too, so an exceptional surname cannot run into the QR.
  const lines: string[] = [];
  let line = '';
  for (const word of value.trim().split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const char of word) {
      if (line && ctx.measureText(line + char).width > width) { lines.push(line); line = ''; }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function makeQr(code: string) {
  const { default: QRCode } = await import('qrcode');
  const image = await loadImage(await QRCode.toDataURL(code, { errorCorrectionLevel: 'M', scale: 10, margin: 4 }));
  if (!image) throw new Error('QR unavailable');
  return image;
}

export async function renderAttendanceCard(card: AttendanceCardDetails & { codigo?: string }, localPhoto?: Blob) {
  const logoTask = loadImage(crest.src);
  const objectUrl = localPhoto ? URL.createObjectURL(localPhoto) : undefined;
  const [logo, portrait, qr] = await Promise.all([
    logoTask, loadImage(objectUrl ?? photoSource(card.foto_url)).finally(() => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }),
    card.codigo ? makeQr(card.codigo) : null,
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cardWidth * scale);
  canvas.height = cardHeight * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.scale(canvas.width / cardWidth, scale);
  ctx.textBaseline = 'middle';
  function text(value: string, x: number, y: number, size: number, color = ink, bold = false, maxWidth?: number) {
    ctx!.font = `${bold ? '700' : '400'} ${size}px Arial, sans-serif`;
    ctx!.fillStyle = color;
    ctx!.fillText(value, x, y, maxWidth);
  }
  function rect(x: number, y: number, w: number, h: number, fill: string, radius = 0) {
    ctx!.beginPath();
    ctx!.roundRect(x, y, w, h, radius);
    ctx!.fillStyle = fill;
    ctx!.fill();
  }

  rect(0, 0, cardWidth, cardHeight, '#faf8f8');
  rect(0, 0, cardWidth, 13, wine);
  rect(0, 13, cardWidth, 0.65, '#d2a84f');
  if (logo) contained(ctx, logo, 4, 2, 7, 9);
  const label = card.grupo === 'docente' ? 'CARNÉ DOCENTE' : 'CARNÉ DE ESTUDIANTE';
  text(label, 14, 4.8, 3.9, '#ffffff', true, 55);
  text(card.colegio, 14, 9.6, 2.55, '#f7e5b7', false, 55);
  ctx.textAlign = 'right';
  text(String(card.anio), 81.4, 6.6, 3.25, '#ffffff', true);
  ctx.textAlign = 'left';

  rect(4, 17, 18, 26, '#eee4e8', 1.3);
  if (portrait) {
    const ratio = Math.max(18 / portrait.naturalWidth, 26 / portrait.naturalHeight);
    const w = portrait.naturalWidth * ratio;
    const h = portrait.naturalHeight * ratio;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(4, 17, 18, 26, 1.3);
    ctx.clip();
    ctx.drawImage(portrait, 4 + (18 - w) / 2, 17 + (26 - h) / 2, w, h);
    ctx.restore();
  } else {
    ctx.textAlign = 'center';
    const initials = card.nombre.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join('').toUpperCase();
    text(initials, 13, 30, 5.2, wine, true);
    ctx.textAlign = 'left';
  }

  text('Nombres y apellidos', 25, 18, 2.25, muted);
  let size = 3.35;
  let lines: string[];
  do {
    ctx.font = `700 ${size}px Arial, sans-serif`;
    lines = wrap(ctx, card.nombre, 30);
    if (lines.length * size * 1.16 <= 13) break;
    size -= 0.15;
  } while (size > 0.5);
  lines.forEach((line, i) => text(line, 25, 21.6 + i * size * 1.16, size, ink, true, 30));
  rect(25, 34, 30, 0.25, '#d8c5cd');
  if (card.grupo === 'estudiante') {
    const level = card.nivel === 'primaria' ? 'Primaria' : card.nivel === 'secundaria' ? 'Secundaria' : '';
    text('Nivel y sección', 25, 36.8, 2.25, muted);
    text([level, card.grado && card.seccion ? `${card.grado}° ${card.seccion}` : ''].filter(Boolean).join(' · '), 25, 40.6, 2.9, ink, true, 30);
  } else {
    text('Personal docente', 25, 39, 2.9, ink, true);
  }
  ctx.imageSmoothingEnabled = false;
  if (qr) ctx.drawImage(qr, 57, 17, 25, 25);
  else rect(57, 17, 25, 25, '#eee4e8', 1.2);
  ctx.textAlign = 'center';
  if (!qr) text('Sin emitir', 69.5, 29.5, 2.7, muted, true);
  ctx.textAlign = 'left';

  rect(0, 47.4, cardWidth, 6.6, '#eee4e8');
  text(`Vigente hasta: ${card.vence.split('-').reverse().join('/')}`, 4, 50.7, 2.45, wine, true, 35);
  return { image: canvas.toDataURL('image/png'), hasPhoto: Boolean(portrait) };
}

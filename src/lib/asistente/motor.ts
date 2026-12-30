/**
 * Motor del asistente virtual de Seruna.
 *
 * Clasifica la consulta del usuario con TF-IDF y similitud de coseno
 * (misma lógica que el asistente del portal informativo):
 *   1. Normaliza el texto (minúsculas, sin tildes, sin signos ni palabras vacías).
 *   2. Vectoriza con TF-IDF a nivel de palabras (1-2 palabras) y de fragmentos
 *      de 3 a 5 letras, que toleran errores de escritura.
 *   3. Compara con todos los patrones (45 % palabras + 55 % fragmentos)
 *      y suma un bono si aparece una palabra clave del tema.
 *   4. Si el mejor puntaje supera el umbral responde; si no, deriva a WhatsApp.
 *
 * Todo corre en el navegador: no necesita servidor ni base de datos.
 */
import datos from './datos-colegio.json';
import baseConocimiento from './base-conocimiento.json';
import {
  ACCIONES_EXTRA,
  AJUSTES_BASE,
  INTENCIONES_AULA,
  SUGERENCIAS_POR_ROL,
  type Accion,
  type Rol,
} from './base-aula';

const UMBRAL = 0.3;
const BONO_CLAVE = 0.25;

/* ------------------------------------------------------------------ */
/* Tipos                                                               */
/* ------------------------------------------------------------------ */

type Datos = typeof datos;

interface Intencion {
  id: string;
  tema: string;
  patrones: string[];
  claves?: string[];
  respuesta: string | Partial<Record<Rol, string>>;
  accion?: Partial<Record<Rol, Accion>>;
}

export interface Respuesta {
  texto: string;
  intencion: string | null;
  confianza: number;
  respondida: boolean;
  sugerencias: string[];
  accion?: Accion;
}

type Vector = Map<string, number>;

/* ------------------------------------------------------------------ */
/* Variables para completar las respuestas ({placeholders})            */
/* ------------------------------------------------------------------ */

function construirVariables(d: Datos): Record<string, string> {
  const col = d.colegio;
  const con = d.contacto;
  const mat = d.matricula;
  const hor = d.horarios;
  const aca = d.academia;
  const ciclo = aca.ciclos[0];
  const U = aca.universidades;
  const lista = (xs: string[]) => xs.map((x) => '• ' + x).join('\n');
  const sede = (s: Datos['sedes'][number]) => `${s.nombre}: ${s.direccion} (${s.referencia}), ${s.ciudad}.`;
  const equipo = (grupo: string) =>
    lista((d.equipo || []).filter((e) => e.grupo === grupo).map((e) => `${e.titulo} ${e.nombre} – ${e.cargo}`));

  let costos: string;
  if (mat.publicarCostos) {
    const filas = mat.costos.map((c) => {
      const partes: string[] = [];
      if (!['', '—', '-'].includes(c.cuotaIngreso)) partes.push(`cuota de ingreso ${c.cuotaIngreso}`);
      partes.push(`matrícula ${c.matricula}`, `pensión ${c.pension}`);
      return `${c.nivel}: ${partes.join(', ')}`;
    });
    costos = `Costos referenciales ${mat.costosAnio}:\n${lista(filas)}\n${mat.pensiones} Confirma los montos ${mat.anio} en secretaría.`;
  } else {
    costos = `Los costos de matrícula y pensiones ${mat.anio} los brinda directamente secretaría. Escríbenos al WhatsApp ${con.whatsappTexto} y te enviamos la información completa según el nivel y grado.`;
  }

  const vac = d.niveles.map((n) => `${n.vacantesPorAula} estudiantes en ${n.nombre}`);
  const quintos = aca.ciclos.find((c) => /quinto/i.test(c.nombre));

  const v: Record<string, string> = {
    nombre_bot: d.chatbot.nombre,
    nombre_colegio: col.nombre,
    nombre_completo: col.nombreCompleto,
    lema: col.lema,
    ruc: col.ruc,
    promotor: col.promotor,
    director_academico: col.directorAcademico || '',
    equipo_colegio: equipo('colegio'),
    equipo_academia: equipo('academia'),
    ugel: col.ugel,
    dre: col.dre,
    niveles_texto: d.niveles.map((n) => n.nombre).join(', '),
    niveles_lista: lista(d.niveles.map((n) => `${n.nombre}: ${n.grados}`)),
    horario_general: hor.clases.map((h) => `en ${h.temporada.toLowerCase()}, de ${h.entrada} a ${h.salida}`).join('; '),
    horarios_clases: lista(hor.clases.map((h) => `${h.temporada}: ${h.entrada} a ${h.salida}`)),
    horario_atencion: lista(hor.atencion.map((a) => `${a.dias}: ${a.horas}`)),
    tolerancia: hor.tolerancia,
    sedes: lista(d.sedes.map(sede)),
    sede_juliaca: sede(d.sedes[0]),
    sede_puno: sede(d.sedes[1]),
    telefonos: con.telefonos.join(' / '),
    whatsapp: con.whatsappTexto,
    correo: con.correo,
    anio_matricula: mat.anio,
    estado_matricula: mat.estado,
    cronograma:
      mat.cronograma.pendiente || !mat.cronograma.texto
        ? 'Las fechas exactas se anuncian en nuestras redes sociales.'
        : mat.cronograma.texto,
    requisitos: lista(mat.requisitos),
    costos,
    pensiones: mat.pensiones,
    mora: mat.mora,
    medios_pago: mat.mediosPago.join(', '),
    areas: d.areas.join(', '),
    evaluacion: d.evaluacion,
    vacantes: vac.slice(0, -1).join(', ') + ' y ' + vac[vac.length - 1],
    valores: d.nosotros.valores.join(', '),
    inicio_clases: mat.inicioClases || 'marzo',
    uniforme: d.uniforme || '',
    aca_nombre: aca.nombre,
    aca_presentacion: aca.presentacion,
    aca_lema: aca.lema,
    aca_universidades: lista(U.map((u) => `${u.sigla} – ${u.nombre}`)),
    aca_siglas: U.slice(0, -1).map((u) => u.sigla).join(', ') + ' y ' + U[U.length - 1].sigla,
    aca_ciclos: lista(aca.ciclos.map((c) => `${c.nombre} (${c.estado}): inicia el ${c.inicio}`)),
    aca_quintos: quintos
      ? `${quintos.nombre} (${quintos.estado}): ${quintos.duracion.toLowerCase()}. Inició el ${quintos.inicio}. ${quintos.detalle}`
      : 'Consulta por WhatsApp.',
    aca_ciclo: ciclo.nombre,
    aca_estado: ciclo.estado,
    aca_inicio: ciclo.inicio,
    aca_duracion: ciclo.duracion,
    aca_horario: ciclo.horario,
    aca_detalle: ciclo.detalle,
    aca_modalidad: aca.modalidad,
    aca_areas: lista(aca.areas.map((a) => `${a.nombre}: ${a.texto}`)),
    aca_cursos: aca.cursos.join(', '),
    aca_incluye: lista(aca.incluye),
    aca_descuentos: lista(aca.descuentos),
    aca_requisitos: lista(aca.requisitos),
    aca_costos: aca.costos,
  };
  for (const n of d.niveles) {
    v[`${n.id}_grados`] = n.grados;
    v[`${n.id}_desc`] = n.descripcion;
  }
  return v;
}

/* ------------------------------------------------------------------ */
/* Procesamiento de texto                                              */
/* ------------------------------------------------------------------ */

const PALABRAS_VACIAS = new Set(
  (
    'el la los las un una unos unas de del al a en y o que por para con mi mis su sus se me le lo es son hay ' +
    'tienen tiene ustedes usted quisiera quiero saber favor porfa porfavor seria puede podria pueden informacion info ' +
    'colegio seruna buen dia consulta pregunta hola cual como cuanto cuanta donde cuando esta estan hacer hago'
  ).split(' '),
);

export const normalizar = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const sinVacias = (t: string) => {
  const p = t.split(' ').filter((w) => w && !PALABRAS_VACIAS.has(w));
  return p.length ? p.join(' ') : t;
};

const tokPalabras = (t: string) => {
  const w = sinVacias(t).match(/\w\w+/g) || [];
  const out = [...w];
  for (let i = 0; i + 1 < w.length; i++) out.push(w[i] + ' ' + w[i + 1]);
  return out;
};

const tokLetras = (t: string) => {
  const out: string[] = [];
  for (const palabra of sinVacias(t).split(' ')) {
    const w = ` ${palabra} `;
    for (let n = 3; n <= 5; n++) {
      let off = 0;
      out.push(w.slice(off, off + n));
      while (off + n < w.length) {
        off++;
        out.push(w.slice(off, off + n));
      }
      if (off === 0) break;
    }
  }
  return out;
};

function tfidf(docs: string[], tok: (t: string) => string[]) {
  const toks = docs.map(tok);
  const df = new Map<string, number>();
  toks.forEach((ts) => new Set(ts).forEach((t) => df.set(t, (df.get(t) || 0) + 1)));
  const N = docs.length;
  const idf = new Map<string, number>();
  df.forEach((c, t) => idf.set(t, Math.log((1 + N) / (1 + c)) + 1));

  const vec = (ts: string[]): Vector => {
    const tf: Vector = new Map();
    ts.forEach((t) => {
      if (idf.has(t)) tf.set(t, (tf.get(t) || 0) + 1);
    });
    let norma = 0;
    tf.forEach((c, t) => {
      const x = (1 + Math.log(c)) * (idf.get(t) as number);
      tf.set(t, x);
      norma += x * x;
    });
    norma = Math.sqrt(norma) || 1;
    tf.forEach((x, t) => tf.set(t, x / norma));
    return tf;
  };
  return { vecs: toks.map(vec), vec: (q: string) => vec(tok(q)) };
}

const coseno = (a: Vector, b: Vector) => {
  let s = 0;
  const [m, n] = a.size < b.size ? [a, b] : [b, a];
  m.forEach((x, t) => {
    const y = n.get(t);
    if (y !== undefined) s += x * y;
  });
  return s;
};

/* ------------------------------------------------------------------ */
/* Modelo (se construye una sola vez)                                  */
/* ------------------------------------------------------------------ */

const VARIABLES = construirVariables(datos);
const rellenar = (t: string) => t.replace(/\{(\w+)\}/g, (m, k) => (k in VARIABLES ? VARIABLES[k] : m));

const ajustar = (i: Intencion): Intencion => {
  const a = AJUSTES_BASE[i.id];
  if (!a) return i;
  return {
    ...i,
    patrones: i.patrones.filter((p) => !a.quitarPatrones?.includes(p)),
    claves: i.claves?.filter((c) => !a.quitarClaves?.includes(c)),
  };
};

const INTENCIONES: Intencion[] = [
  ...(baseConocimiento.intenciones as Intencion[]).map(ajustar),
  ...(INTENCIONES_AULA as unknown as Intencion[]),
];

const porId = new Map<string, Intencion>();
const ids: string[] = [];
const textos: string[] = [];
const claves = new Map<string, string[]>();

for (const i of INTENCIONES) {
  porId.set(i.id, i);
  if (i.claves) claves.set(i.id, i.claves.map(normalizar));
  for (const p of i.patrones) {
    ids.push(i.id);
    textos.push(normalizar(p));
  }
}

const modeloPalabras = tfidf(textos, tokPalabras);
const modeloLetras = tfidf(textos, tokLetras);

/* ------------------------------------------------------------------ */
/* API pública                                                          */
/* ------------------------------------------------------------------ */

export const NOMBRE_ASISTENTE: string = datos.chatbot.nombre;
export const WHATSAPP = { numero: datos.contacto.whatsapp, texto: datos.contacto.whatsappTexto };

export function saludo(rol: Rol, nombre?: string): string {
  const quien = nombre ? `¡Hola, ${nombre}! ` : '¡Hola! ';
  const base = `${quien}Soy ${NOMBRE_ASISTENTE} 🦊, el asistente virtual de Seruna.`;
  switch (rol) {
    case 'estudiante':
      return `${base} Te ayudo a encontrar tus notas, tareas, asistencia y horario, y respondo tus dudas sobre el colegio y la academia.`;
    case 'profesor':
      return `${base} Te ayudo a ubicar asistencia, calificaciones, avisos y horarios, y respondo dudas sobre el colegio y la academia.`;
    case 'admin':
      return `${base} Te ayudo a ubicar las secciones del panel y respondo dudas sobre el colegio y la academia.`;
    default:
      return `${base} Te ayudo a ingresar al aula virtual y respondo tus dudas sobre el colegio, la academia, la matrícula y los horarios.`;
  }
}

export function sugerenciasIniciales(rol: Rol): string[] {
  return SUGERENCIAS_POR_ROL[rol];
}

function textoDe(i: Intencion, rol: Rol): string {
  if (typeof i.respuesta === 'string') return rellenar(i.respuesta);
  return rellenar(i.respuesta[rol] ?? i.respuesta.invitado ?? '');
}

function accionDe(i: Intencion, rol: Rol): Accion | undefined {
  return i.accion?.[rol] ?? ACCIONES_EXTRA[i.id]?.[rol];
}

/** Responde una consulta según el rol del usuario. */
export function responder(pregunta: string, rol: Rol = 'invitado'): Respuesta {
  const q = normalizar(pregunta);
  const sinRespuesta: Respuesta = {
    texto: rellenar(baseConocimiento.sinRespuesta),
    intencion: null,
    confianza: 0,
    respondida: false,
    sugerencias: SUGERENCIAS_POR_ROL[rol].slice(0, 3),
  };
  if (!q) return sinRespuesta;

  const vp = modeloPalabras.vec(q);
  const vl = modeloLetras.vec(q);
  const texto = ` ${q} `;
  const bono = new Map<string, number>();
  claves.forEach((cs, iid) => {
    if (cs.some((c) => texto.includes(` ${c} `))) bono.set(iid, BONO_CLAVE);
  });

  const mejor = new Map<string, number>();
  ids.forEach((iid, k) => {
    const s = 0.45 * coseno(vp, modeloPalabras.vecs[k]) + 0.55 * coseno(vl, modeloLetras.vecs[k]) + (bono.get(iid) || 0);
    if (!mejor.has(iid) || s > (mejor.get(iid) as number)) mejor.set(iid, s);
  });

  const ranking = [...mejor.entries()].sort((a, b) => b[1] - a[1]);
  if (!ranking.length || ranking[0][1] < UMBRAL) return sinRespuesta;

  const [iid, conf] = ranking[0];
  const intencion = porId.get(iid) as Intencion;
  const sugerencias = ranking
    .slice(1, 6)
    .filter(([i, s]) => s >= UMBRAL * 0.8 && porId.get(i)?.tema !== 'Conversación')
    .slice(0, 2)
    .map(([i]) => {
      const p = (porId.get(i) as Intencion).patrones[0];
      return '¿' + p.charAt(0).toUpperCase() + p.slice(1).replace(/[¿?]/g, '') + '?';
    });

  return {
    texto: textoDe(intencion, rol),
    intencion: iid,
    confianza: Math.min(conf, 1),
    respondida: true,
    sugerencias,
    accion: accionDe(intencion, rol),
  };
}

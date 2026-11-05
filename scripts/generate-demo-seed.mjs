import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const outFile = join(process.cwd(), 'src', 'sofia_demo_seed.sql');
const passwordHash = '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe';

const sql = (value) => {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return String(value);
  return `'${String(value).replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
};

const insert = (table, columns, rows) => {
  if (!rows.length) return '';
  const values = rows
    .map((row) => `(${columns.map((column) => sql(row[column])).join(', ')})`)
    .join(',\n');
  return `INSERT IGNORE INTO \`${table}\` (${columns.map((column) => `\`${column}\``).join(', ')}) VALUES\n${values};\n`;
};

const profesores = [
  ['T2607000001', 'Mariela', 'Quispe Rojas', 'mariela.quispe@sofia.edu.pe', '987410001', 'Av. Los Incas 120, Puno', '1984-02-12', 'femenino', '1-sec', 'A', 'Comunicacion', '912340001', 'Hermana', 'Activo'],
  ['T2607000002', 'Javier', 'Mamani Flores', 'javier.mamani@sofia.edu.pe', '987410002', 'Jr. Arequipa 455, Puno', '1979-09-18', 'masculino', '2-sec', 'A', 'Ciencia y Tecnologia', '912340002', 'Esposa', 'Activo'],
  ['T2607000003', 'Rosa', 'Huaman Condori', 'rosa.huaman@sofia.edu.pe', '987410003', 'Av. Circunvalacion 901, Juliaca', '1988-12-06', 'femenino', '3-sec', 'B', 'Ingles', '912340003', 'Madre', 'Activo'],
  ['T2607000004', 'Miguel', 'Apaza Tito', 'miguel.apaza@sofia.edu.pe', '987410004', 'Jr. Lima 330, Puno', '1981-07-25', 'masculino', '4-sec', 'A', 'Educacion Fisica', '912340004', 'Padre', 'Activo'],
  ['T2607000005', 'Patricia', 'Salas Vega', 'patricia.salas@sofia.edu.pe', '987410005', 'Av. Floral 620, Puno', '1991-03-14', 'femenino', '5-sec', 'B', 'Desarrollo Personal', '912340005', 'Esposo', 'Activo'],
  ['T2607000006', 'Alonso', 'Caceres Nina', 'alonso.caceres@sofia.edu.pe', '987410006', 'Jr. Tacna 215, Puno', '1986-10-29', 'masculino', '2-sec', 'B', 'Arte y Cultura', '912340006', 'Hermano', 'Activo'],
].map(([id, primer_nombre, apellido, correo, numero_telefono, direccion, fecha_nacimiento, genero, clase, seccion, materia_relacionada, contacto_referencia, relacion_referencia, estado]) => ({
  id,
  primer_nombre,
  apellido,
  url_avatar: 'https://placehold.co/40x40.png',
  correo,
  numero_telefono,
  direccion,
  fecha_nacimiento,
  genero,
  clase,
  seccion,
  materia_relacionada,
  contacto_referencia,
  relacion_referencia,
  estado,
}));

const cursos = [
  ['C005', 'COM101', 'Comunicacion Integral', 'Lectura critica, produccion de textos y expresion oral.', 'Lun, Mie 08:00-09:30', 'Prof. Mariela Quispe', 'T2607000001', 0, 35, 'Comunicacion', '/syllabi/COM101.pdf', '1-sec', 'Secundaria', 1, 'A'],
  ['C006', 'CTA201', 'Ciencia y Tecnologia', 'Indagacion cientifica, ecosistemas y proyectos experimentales.', 'Mar, Jue 09:45-11:15', 'Prof. Javier Mamani', 'T2607000002', 0, 35, 'Ciencias Naturales', '/syllabi/CTA201.pdf', '2-sec', 'Secundaria', 2, 'A'],
  ['C007', 'ING302', 'Ingles Intermedio', 'Comprension oral, lectura y conversacion para secundaria.', 'Lun, Vie 11:30-13:00', 'Prof. Rosa Huaman', 'T2607000003', 0, 30, 'Idiomas', '/syllabi/ING302.pdf', '3-sec', 'Secundaria', 3, 'B'],
  ['C008', 'EDF401', 'Educacion Fisica', 'Habitos saludables, atletismo y deportes colectivos.', 'Mie 14:00-15:30', 'Prof. Miguel Apaza', 'T2607000004', 0, 40, 'Educacion Fisica', '/syllabi/EDF401.pdf', '4-sec', 'Secundaria', 4, 'A'],
  ['C009', 'DPCC501', 'Desarrollo Personal y Ciudadania', 'Convivencia, derechos, ciudadania y proyecto de vida.', 'Mar, Jue 14:00-15:30', 'Prof. Patricia Salas', 'T2607000005', 0, 35, 'Tutoría', '/syllabi/DPCC501.pdf', '5-sec', 'Secundaria', 5, 'B'],
  ['C010', 'ART202', 'Arte y Cultura', 'Apreciacion artistica, musica andina y proyectos creativos.', 'Vie 08:00-09:30', 'Prof. Alonso Caceres', 'T2607000006', 0, 30, 'Arte', '/syllabi/ART202.pdf', '2-sec', 'Secundaria', 2, 'B'],
  ['C011', 'MAT201', 'Razonamiento Matematico', 'Resolucion de problemas, patrones y pensamiento logico.', 'Lun, Mie 09:45-11:15', 'Dr. Eduardo Lopez', 'T1749005331', 0, 35, 'Matematicas', '/syllabi/MAT201.pdf', '2-sec', 'Secundaria', 2, 'A'],
  ['C012', 'HIS501', 'Historia Universal', 'Procesos historicos mundiales y su relacion con el Peru.', 'Mar, Vie 09:45-11:15', 'Prof. Isabel Vargas', 'T1749005332', 0, 35, 'Humanidades', '/syllabi/HIS501.pdf', '5-sec', 'Secundaria', 5, 'B'],
].map(([id, codigo, nombre, descripcion, horario, instructor, id_instructor, cantidad_estudiantes_matriculados, capacidad, departamento, url_plan_estudios, id_clase, nivel, grado, seccion]) => ({
  id,
  codigo,
  nombre,
  descripcion,
  horario,
  instructor,
  id_instructor,
  avatar_instructor: 'https://placehold.co/40x40.png',
  cantidad_estudiantes_matriculados,
  capacidad,
  departamento,
  url_plan_estudios,
  id_clase,
  nivel,
  grado,
  seccion,
}));

const cursosBase = [
  { id: 'C001', codigo: 'MAT501', nombre: 'Algebra y Geometria' },
  { id: 'C002', codigo: 'HIS301', nombre: 'Historia del Peru' },
  { id: 'C003', codigo: 'CS401', nombre: 'Computacion Basica' },
  { id: 'C004', codigo: 'QUM401', nombre: 'Quimica General' },
];
const todosLosCursos = [...cursosBase, ...cursos];

const nombres = [
  ['Valeria', 'Arias', 'femenino'], ['Diego', 'Benavides', 'masculino'], ['Camila', 'Castillo', 'femenino'],
  ['Mateo', 'Delgado', 'masculino'], ['Luciana', 'Espinoza', 'femenino'], ['Sebastian', 'Fuentes', 'masculino'],
  ['Renata', 'Galvez', 'femenino'], ['Andre', 'Huanca', 'masculino'], ['Fernanda', 'Ibarra', 'femenino'],
  ['Nicolas', 'Jara', 'masculino'], ['Alessandra', 'Loayza', 'femenino'], ['Bruno', 'Mendoza', 'masculino'],
  ['Daniela', 'Nina', 'femenino'], ['Thiago', 'Ortega', 'masculino'], ['Ximena', 'Paredes', 'femenino'],
  ['Gabriel', 'Quenta', 'masculino'], ['Mariana', 'Ramos', 'femenino'], ['Rodrigo', 'Sucari', 'masculino'],
  ['Catalina', 'Torres', 'femenino'], ['Emilio', 'Ugarte', 'masculino'], ['Paula', 'Valdez', 'femenino'],
  ['Santiago', 'Yucra', 'masculino'], ['Ariana', 'Zevallos', 'femenino'], ['Fabian', 'Aguilar', 'masculino'],
  ['Micaela', 'Borda', 'femenino'], ['Ian', 'Calderon', 'masculino'], ['Natalia', 'Diaz', 'femenino'],
  ['Leonardo', 'Escobar', 'masculino'], ['Isabella', 'Flores', 'femenino'], ['Adrian', 'Gomez', 'masculino'],
  ['Kiara', 'Herrera', 'femenino'], ['Piero', 'Lazo', 'masculino'],
];

const clases = [
  { nivel_grado: '1ro de Secundaria', id_clase: '1-sec', grado: 1, seccion: 'A', cursos: ['C005'] },
  { nivel_grado: '2do de Secundaria', id_clase: '2-sec', grado: 2, seccion: 'A', cursos: ['C006', 'C010', 'C011'] },
  { nivel_grado: '3ro de Secundaria', id_clase: '3-sec', grado: 3, seccion: 'B', cursos: ['C002', 'C007'] },
  { nivel_grado: '4to de Secundaria', id_clase: '4-sec', grado: 4, seccion: 'A', cursos: ['C003', 'C004', 'C008'] },
  { nivel_grado: '5to de Secundaria', id_clase: '5-sec', grado: 5, seccion: 'B', cursos: ['C001', 'C009', 'C012'] },
];

const estudiantes = nombres.map(([primer_nombre, apellido, genero], index) => {
  const n = index + 4;
  const clase = clases[index % clases.length];
  const id = `S${String(n).padStart(3, '0')}`;
  const correoBase = `${primer_nombre}.${apellido}`.toLowerCase();
  const tutorNombre = `${genero === 'femenino' ? 'Sra.' : 'Sr.'} ${apellido} ${['Mamani', 'Quispe', 'Condori', 'Rojas'][index % 4]}`;
  return {
    id,
    nombre: `${primer_nombre} ${apellido}`,
    primer_nombre,
    apellido,
    url_avatar: 'https://placehold.co/100x100.png',
    correo: `${correoBase}@estudiantes.sofia.edu.pe`,
    telefono: `98765${String(4300 + index).slice(-4)}`,
    fecha_matricula: `2026-03-${String((index % 20) + 1).padStart(2, '0')}`,
    direccion: `${['Jr. Lima', 'Av. El Sol', 'Jr. Puno', 'Av. Floral', 'Jr. Arequipa'][index % 5]} ${120 + index}, Puno`,
    nivel_grado: clase.nivel_grado,
    nombre_tutor: tutorNombre,
    contacto_tutor: `91234${String(5600 + index).slice(-4)}`,
    fecha_nacimiento: `${2011 - clase.grado}-${String((index % 12) + 1).padStart(2, '0')}-${String((index % 25) + 1).padStart(2, '0')}`,
    genero,
    id_clase: clase.id_clase,
    seccion: clase.seccion,
    departamento: 'Puno',
    ciudad: index % 3 === 0 ? 'Juliaca' : 'Puno',
    correo_tutor: `tutor.${correoBase}@familia.pe`,
    direccion_tutor: `${['Jr. Lima', 'Av. El Sol', 'Jr. Puno', 'Av. Floral', 'Jr. Arequipa'][index % 5]} ${120 + index}, Puno`,
    fecha_nacimiento_tutor: `${1976 + (index % 16)}-${String(((index + 4) % 12) + 1).padStart(2, '0')}-${String(((index + 8) % 25) + 1).padStart(2, '0')}`,
  };
});

const estudiantesCursos = estudiantes.flatMap((student, index) => {
  const clase = clases.find((item) => item.id_clase === student.id_clase);
  return clase.cursos.map((id_curso, courseIndex) => ({
    id_estudiante: student.id,
    id_curso,
    progreso: 48 + ((index * 7 + courseIndex * 11) % 49),
  }));
});

cursos.forEach((course) => {
  course.cantidad_estudiantes_matriculados = estudiantesCursos.filter((item) => item.id_curso === course.id).length;
});

const fechasAsistencia = ['2026-07-01', '2026-07-02', '2026-07-03', '2026-07-06', '2026-07-07', '2026-07-08'];
const estadosAsistencia = ['Presente', 'Presente', 'Presente', 'Tarde', 'Ausente', 'Justificado'];
let asistenciaId = 6;
const registrosAsistencia = [];
for (const matricula of estudiantesCursos) {
  const student = estudiantes.find((item) => item.id === matricula.id_estudiante);
  const course = todosLosCursos.find((item) => item.id === matricula.id_curso);
  for (const fecha of fechasAsistencia.slice(0, 3)) {
    registrosAsistencia.push({
      id: `A${String(asistenciaId++).padStart(3, '0')}`,
      id_estudiante: student.id,
      nombre_estudiante: student.nombre,
      id_curso: course.id,
      nombre_curso: course.nombre,
      fecha,
      estado: estadosAsistencia[(asistenciaId + student.id.charCodeAt(2)) % estadosAsistencia.length],
    });
  }
}

let notaBimestreId = 3;
let entradaNotaId = 8;
const notasBimestre = [];
const entradasNotas = [];
for (const student of estudiantes) {
  const clase = clases.find((item) => item.id_clase === student.id_clase);
  for (const bimestre of [1, 2]) {
    const notas = clase.cursos.map((id_curso, idx) => {
      const course = todosLosCursos.find((item) => item.id === id_curso);
      return {
        course,
        nota: 11 + ((student.id.charCodeAt(2) + bimestre * 3 + idx * 2) % 9),
      };
    });
    const promedio = notas.reduce((sum, item) => sum + item.nota, 0) / notas.length;
    const currentId = notaBimestreId++;
    notasBimestre.push({
      id: currentId,
      id_estudiante: student.id,
      bimestre,
      promedio: promedio.toFixed(2),
    });
    for (const nota of notas) {
      entradasNotas.push({
        id: entradaNotaId++,
        id_nota_bimestre: currentId,
        nombre_curso: nota.course.nombre,
        codigo_curso: nota.course.codigo,
        nota_final: nota.nota,
      });
    }
  }
}

const reportesNotas = [
  { id: 4, nombre_clase: '1ro de Secundaria A' },
  { id: 5, nombre_clase: '2do de Secundaria A/B' },
  { id: 6, nombre_clase: '3ro de Secundaria B' },
  { id: 7, nombre_clase: '4to de Secundaria A' },
  { id: 8, nombre_clase: '5to de Secundaria B' },
];

const materiasReportes = [
  [10, 4, 'Comunicacion Integral'],
  [11, 4, 'Razonamiento Verbal'],
  [12, 5, 'Ciencia y Tecnologia'],
  [13, 5, 'Arte y Cultura'],
  [14, 5, 'Razonamiento Matematico'],
  [15, 6, 'Historia del Peru'],
  [16, 6, 'Ingles Intermedio'],
  [17, 7, 'Computacion Basica'],
  [18, 7, 'Quimica General'],
  [19, 7, 'Educacion Fisica'],
  [20, 8, 'Algebra y Geometria'],
  [21, 8, 'Desarrollo Personal y Ciudadania'],
  [22, 8, 'Historia Universal'],
].map(([id, id_reporte_notas, materia]) => ({ id, id_reporte_notas, materia }));

let puntuacionId = 10;
let valorPuntuacionId = 28;
const puntuaciones = [];
const valoresPuntuaciones = [];
for (const student of estudiantes.slice(0, 20)) {
  const grado = Number(student.id_clase[0]);
  const reporte = reportesNotas.find((item) => item.nombre_clase.startsWith(`${grado}`)) ?? reportesNotas[0];
  puntuaciones.push({
    id: puntuacionId,
    id_reporte_notas: reporte.id,
    id_estudiante: student.id,
    nombre_estudiante: student.nombre,
  });
  for (const materia of materiasReportes.filter((item) => item.id_reporte_notas === reporte.id)) {
    valoresPuntuaciones.push({
      id: valorPuntuacionId++,
      id_puntuacion_nota: puntuacionId,
      id_materia: materia.id,
      puntuacion: 12 + ((valorPuntuacionId + student.id.charCodeAt(2)) % 8),
    });
  }
  puntuacionId++;
}

const tareas = [
  ['AS004', 'C005', 'Ficha de lectura: cuento regional', 'Leer el texto asignado y responder preguntas de comprension.', '2026-07-18', 'Pendiente', null, null, null],
  ['AS005', 'C006', 'Informe de experimento sobre densidad', 'Presentar procedimiento, resultados y conclusiones.', '2026-07-20', 'Entregado', null, 'informe_densidad.pdf', null],
  ['AS006', 'C007', 'Speaking practice: daily routines', 'Grabar un audio de dos minutos describiendo rutinas diarias.', '2026-07-19', 'Calificado', 17, 'daily_routines.mp3', 'Buena pronunciacion; reforzar conectores.'],
  ['AS007', 'C008', 'Registro de actividad fisica semanal', 'Completar tabla de calentamiento, resistencia y estiramiento.', '2026-07-22', 'Pendiente', null, null, null],
  ['AS008', 'C009', 'Proyecto de vida personal', 'Elaborar una linea de tiempo con metas academicas y familiares.', '2026-07-25', 'Entregado', null, 'proyecto_vida.docx', null],
  ['AS009', 'C010', 'Muestra de arte local', 'Crear una pieza inspirada en manifestaciones artisticas puneñas.', '2026-07-24', 'Pendiente', null, null, null],
  ['AS010', 'C011', 'Problemas de proporcionalidad', 'Resolver ejercicios 1 al 20 de la separata.', '2026-07-21', 'Calificado', 16, 'proporcionalidad.pdf', 'Buen proceso; revisar unidades.'],
  ['AS011', 'C012', 'Linea de tiempo: Edad Moderna', 'Construir una linea de tiempo con cinco procesos clave.', '2026-07-26', 'Pendiente', null, null, null],
  ['AS012', 'C003', 'Presentacion sobre seguridad digital', 'Preparar 8 diapositivas con recomendaciones para estudiantes.', '2026-07-28', 'Entregado', null, 'seguridad_digital.pptx', null],
  ['AS013', 'C004', 'Practica de nomenclatura quimica', 'Resolver la hoja de aplicacion de oxidos y sales.', '2026-07-27', 'Calificado', 15, 'nomenclatura.pdf', 'Mejorar balanceo en ejercicios finales.'],
].map(([id, id_curso, titulo, descripcion, fecha_entrega, estado, nota, archivo_entregado, retroalimentacion]) => ({
  id,
  id_curso,
  titulo,
  descripcion,
  fecha_entrega,
  estado,
  nota,
  archivo_entregado,
  retroalimentacion,
}));

const anunciosCursos = [
  ['CA004', 'C005', 'Debate evaluado', 'El viernes se realizara un debate por equipos sobre el texto trabajado en clase.', '2026-07-15'],
  ['CA005', 'C006', 'Traer materiales de laboratorio', 'Para la practica se requiere vaso medidor, guantes y cuaderno de campo.', '2026-07-14'],
  ['CA006', 'C007', 'Practica oral grupal', 'Los equipos deben preparar dialogos de atencion al cliente para la siguiente sesion.', '2026-07-16'],
  ['CA007', 'C009', 'Entrega de avance', 'Subir el primer avance del proyecto de vida hasta el domingo.', '2026-07-17'],
  ['CA008', 'C012', 'Material complementario', 'Ya esta disponible la lectura sobre Revolucion Industrial para la clase.', '2026-07-18'],
].map(([id, id_curso, titulo, contenido, fecha]) => ({ id, id_curso, titulo, contenido, fecha }));

const eventos = [
  ['E006', 'Expo Ciencia Escolar', '2026-07-23', 'Actividad', 'Presentacion de proyectos por grados.', 'Patio central', 'hsl(var(--chart-1))'],
  ['E007', 'Evaluacion Bimestral de Comunicacion', '2026-07-24', 'Examen', 'Prueba escrita del segundo bimestre.', 'Aulas de secundaria', 'hsl(var(--destructive))'],
  ['E008', 'Reunion de Tutores', '2026-07-25', 'Reunion', 'Coordinacion de seguimiento academico y asistencia.', 'Sala de profesores', 'hsl(var(--accent))'],
  ['E009', 'Entrega de Boletas', '2026-07-31', 'Entrega', 'Publicacion y entrega de reportes de notas.', 'Direccion academica', 'hsl(var(--primary))'],
  ['E010', 'Dia de la Identidad Peruana', '2026-07-28', 'Feriado', 'Actividad civica por fiestas patrias.', 'Auditorio', 'hsl(var(--muted-foreground))'],
].map(([id, titulo, fecha, tipo, descripcion, ubicacion, color]) => ({ id, titulo, fecha, tipo, descripcion, ubicacion, color }));

const comunicados = [
  ['N006', 'CRONOGRAMA DE EVALUACIONES BIMESTRALES', '2026-07-16', 'Coordinacion Academica', 'informativo', 'Se comparte el cronograma de evaluaciones del segundo bimestre para secundaria.', 'cronograma_evaluaciones.pdf', '210 KB', 'pdf'],
  ['N007', 'REUNION CON PADRES DE FAMILIA', '2026-07-18', 'Direccion', 'normal', 'La reunion general se realizara el sabado a las 9:00 a.m. en el auditorio.', null, null, null],
  ['N008', 'USO OBLIGATORIO DE CARNET ESCOLAR', '2026-07-15', 'Administracion', 'advertencia', 'Desde el lunes se verificara el ingreso con carnet escolar actualizado.', null, null, null],
  ['N009', 'CAMPAÑA SOLIDARIA', '2026-07-20', 'Tutoria', 'informativo', 'Invitamos a donar utiles escolares en buen estado para estudiantes beneficiarios.', 'campana_solidaria.docx', '80 KB', 'docx'],
  ['N010', 'SUSPENSION DE ACTIVIDADES EXTRACURRICULARES', '2026-07-21', 'Direccion', 'urgente', 'Por mantenimiento preventivo, se suspenden talleres de la tarde del dia indicado.', null, null, null],
].map(([id, titulo, fecha, remitente, estado, contenido, nombre_archivo, tamano_archivo, tipo_archivo]) => ({
  id, titulo, fecha, remitente, estado, contenido, nombre_archivo, tamano_archivo, tipo_archivo,
}));

const recordatorios = [
  ['R004', 'Revisar asistencia de 5to B antes de la reunion de tutoria.', 'hsl(var(--chart-1))'],
  ['R005', 'Publicar materiales de refuerzo para estudiantes con promedio menor a 13.', 'hsl(var(--chart-2))'],
  ['R006', 'Confirmar equipos para Expo Ciencia Escolar.', 'hsl(var(--chart-3))'],
  ['R007', 'Enviar comunicado de carnet escolar a padres de familia.', 'hsl(var(--chart-4))'],
].map(([id, texto, color]) => ({ id, texto, color }));

const actividades = [
  ['RA006', 'UsuarioNuevo', "Nuevo estudiante 'Valeria Arias' registrado.", 'Hace 10 minutos'],
  ['RA007', 'EditarPortapapeles', "Calificaciones cargadas para 'Ciencia y Tecnologia'.", 'Hace 25 minutos'],
  ['RA008', 'AgregarCalendario', "Evento 'Expo Ciencia Escolar' añadido al calendario.", 'Hace 45 minutos'],
  ['RA009', 'Megafono', "Publicado comunicado 'Cronograma de evaluaciones bimestrales'.", 'Hace 1 hora'],
  ['RA010', 'ArchivoTexto', "Se subio material de refuerzo para 5to B.", 'Hace 3 horas'],
].map(([id, icono, descripcion, marca_tiempo]) => ({ id, icono, descripcion, marca_tiempo }));

const solicitudesLicencia = [
  [4, 'Cita medica', '12 de Julio, 2026', 'pendiente', 'Control odontologico programado.', '18 de Julio, 2026 - 18 de Julio, 2026'],
  [5, 'Viaje familiar', '10 de Julio, 2026', 'aprobado', 'Traslado familiar fuera de la ciudad.', '21 de Julio, 2026 - 23 de Julio, 2026'],
  [6, 'Reposo medico', '08 de Julio, 2026', 'rechazado', 'Solicitud sin constancia adjunta.', '09 de Julio, 2026 - 10 de Julio, 2026'],
  [7, 'Competencia deportiva', '14 de Julio, 2026', 'pendiente', 'Participacion en campeonato regional escolar.', '26 de Julio, 2026 - 27 de Julio, 2026'],
].map(([id, tipo, fecha_solicitud, estado, descripcion, rango_fechas]) => ({
  id, tipo, fecha_solicitud, estado, descripcion, rango_fechas,
}));

const permisos = [
  [4, 'T2607000001', 'Permiso por capacitacion', 'Participacion en taller pedagogico regional.', '2026-07-18', '2026-07-18', '2026-07-15 09:20:00', 'pendiente'],
  [5, 'T2607000002', 'Licencia por salud', 'Control medico especializado.', '2026-07-22', '2026-07-22', '2026-07-14 11:30:00', 'Aprobado'],
  [6, 'T2607000004', 'Permiso personal', 'Tramite documentario urgente.', '2026-07-19', '2026-07-19', '2026-07-13 16:05:00', 'Rechazado'],
].map(([id, identificador_emisor, tipo_permiso, descripcion, fecha_inicio, fecha_fin, fecha_envio, estado]) => ({
  id, identificador_emisor, tipo_permiso, descripcion, fecha_inicio, fecha_fin, fecha_envio, estado,
}));

const usuarios = [
  ...profesores.map((teacher, index) => ({
    id: 30 + index,
    identificador: teacher.id,
    correo: teacher.correo,
    contrasena: passwordHash,
    rol: 'profesor',
    tema: index % 2 === 0 ? 'claro' : 'oscuro',
  })),
  ...estudiantes.slice(0, 16).map((student, index) => ({
    id: 40 + index,
    identificador: student.id,
    correo: student.correo,
    contrasena: passwordHash,
    rol: 'estudiante',
    tema: index % 3 === 0 ? 'oscuro' : 'claro',
  })),
];

const sections = [
  ['profesores', ['id', 'primer_nombre', 'apellido', 'url_avatar', 'correo', 'numero_telefono', 'direccion', 'fecha_nacimiento', 'genero', 'clase', 'seccion', 'materia_relacionada', 'contacto_referencia', 'relacion_referencia', 'estado'], profesores],
  ['cursos', ['id', 'codigo', 'nombre', 'descripcion', 'horario', 'instructor', 'id_instructor', 'avatar_instructor', 'cantidad_estudiantes_matriculados', 'capacidad', 'departamento', 'url_plan_estudios', 'id_clase', 'nivel', 'grado', 'seccion'], cursos],
  ['estudiantes', ['id', 'nombre', 'primer_nombre', 'apellido', 'url_avatar', 'correo', 'telefono', 'fecha_matricula', 'direccion', 'nivel_grado', 'nombre_tutor', 'contacto_tutor', 'fecha_nacimiento', 'genero', 'id_clase', 'seccion', 'departamento', 'ciudad', 'correo_tutor', 'direccion_tutor', 'fecha_nacimiento_tutor'], estudiantes],
  ['estudiantes_cursos', ['id_estudiante', 'id_curso', 'progreso'], estudiantesCursos],
  ['registros_asistencia', ['id', 'id_estudiante', 'nombre_estudiante', 'id_curso', 'nombre_curso', 'fecha', 'estado'], registrosAsistencia],
  ['notas_bimestre', ['id', 'id_estudiante', 'bimestre', 'promedio'], notasBimestre],
  ['entradas_notas', ['id', 'id_nota_bimestre', 'nombre_curso', 'codigo_curso', 'nota_final'], entradasNotas],
  ['reportes_notas', ['id', 'nombre_clase'], reportesNotas],
  ['materias_reportes_notas', ['id', 'id_reporte_notas', 'materia'], materiasReportes],
  ['puntuaciones_notas', ['id', 'id_reporte_notas', 'id_estudiante', 'nombre_estudiante'], puntuaciones],
  ['valores_puntuaciones_notas', ['id', 'id_puntuacion_nota', 'id_materia', 'puntuacion'], valoresPuntuaciones],
  ['tareas', ['id', 'id_curso', 'titulo', 'descripcion', 'fecha_entrega', 'estado', 'nota', 'archivo_entregado', 'retroalimentacion'], tareas],
  ['anuncios_cursos', ['id', 'id_curso', 'titulo', 'contenido', 'fecha'], anunciosCursos],
  ['eventos_escolares', ['id', 'titulo', 'fecha', 'tipo', 'descripcion', 'ubicacion', 'color'], eventos],
  ['comunicados', ['id', 'titulo', 'fecha', 'remitente', 'estado', 'contenido', 'nombre_archivo', 'tamano_archivo', 'tipo_archivo'], comunicados],
  ['recordatorios', ['id', 'texto', 'color'], recordatorios],
  ['actividades_recientes', ['id', 'icono', 'descripcion', 'marca_tiempo'], actividades],
  ['solicitudes_licencia_estudiantes', ['id', 'tipo', 'fecha_solicitud', 'estado', 'descripcion', 'rango_fechas'], solicitudesLicencia],
  ['permisos', ['id', 'identificador_emisor', 'tipo_permiso', 'descripcion', 'fecha_inicio', 'fecha_fin', 'fecha_envio', 'estado'], permisos],
  ['usuarios', ['id', 'identificador', 'correo', 'contrasena', 'rol', 'tema'], usuarios],
];

const content = [
  '-- Datos de demostracion para sofia_local',
  '-- Generado para poblar el sistema antes de una presentacion.',
  '-- Ejecutable despues de importar sofia_local.sql. Usa INSERT IGNORE para evitar duplicados.',
  '',
  'SET NAMES utf8mb4;',
  'SET FOREIGN_KEY_CHECKS = 1;',
  'START TRANSACTION;',
  '',
  ...sections.map(([table, columns, rows]) => `-- ${table}\n${insert(table, columns, rows)}`),
  "UPDATE `estadisticas_asistencia` SET `estudiantes` = 205 WHERE `estado` = 'presente';",
  "UPDATE `estadisticas_asistencia` SET `estudiantes` = 18 WHERE `estado` = 'ausente';",
  "UPDATE `estadisticas_asistencia` SET `estudiantes` = 11 WHERE `estado` = 'tarde';",
  "UPDATE `estadisticas_asistencia` SET `estudiantes` = 7 WHERE `estado` = 'justificado';",
  '',
  'COMMIT;',
  '',
].join('\n');

writeFileSync(outFile, content, 'utf8');

console.log(`Seed generado: ${outFile}`);
console.log(`Estudiantes nuevos: ${estudiantes.length}`);
console.log(`Docentes nuevos: ${profesores.length}`);
console.log(`Cursos nuevos: ${cursos.length}`);
console.log(`Matriculas nuevas: ${estudiantesCursos.length}`);
console.log(`Registros de asistencia nuevos: ${registrosAsistencia.length}`);
console.log(`Notas bimestrales nuevas: ${notasBimestre.length}`);

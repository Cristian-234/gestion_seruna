/**
 * Conocimiento propio del aula virtual.
 *
 * Complementa la base de conocimiento institucional (base-conocimiento.json)
 * con preguntas sobre cómo usar la plataforma. Las respuestas y los botones
 * cambian según el rol del usuario que inició sesión.
 */

export type Rol = 'estudiante' | 'profesor' | 'admin' | 'invitado';

export interface Accion {
  texto: string;
  ruta: string;
}

/** Respuesta y botón para cada rol; "invitado" = usuario sin sesión. */
export type PorRol<T> = Partial<Record<Rol, T>> & { invitado: T };

export interface IntencionAula {
  id: string;
  tema: string;
  patrones: string[];
  claves?: string[];
  respuesta: PorRol<string>;
  accion?: Partial<Record<Rol, Accion>>;
}

const INICIAR_SESION: Accion = { texto: 'Iniciar sesión', ruta: '/login' };

/** Convierte el rol de la base de datos al rol del asistente. */
export function rolDesdeUsuario(rol?: string | null): Rol {
  if (rol === 'estudiante') return 'estudiante';
  if (rol === 'profesor') return 'profesor';
  if (rol === 'admin' || rol === 'propietario') return 'admin';
  return 'invitado';
}

export const INTENCIONES_AULA: IntencionAula[] = [
  {
    id: 'aula_notas',
    tema: 'Aula virtual',
    patrones: [
      'dónde veo mis notas', 'cómo veo mis calificaciones', 'mis notas', 'ver calificaciones',
      'libreta de notas', 'boleta de notas', 'promedio del bimestre', 'dónde registro las notas',
      'cómo subo las notas', 'registrar calificaciones',
    ],
    claves: ['notas', 'nota', 'calificaciones', 'calificacion', 'libreta', 'boleta', 'promedio'],
    respuesta: {
      estudiante: 'Tus notas están en la sección Calificaciones del menú. Ahí verás el detalle por curso y tu promedio de cada bimestre.',
      profesor: 'Las notas se registran en Tareas y Calificaciones: elige el curso, la evaluación y completa las notas de tus estudiantes.',
      admin: 'Puedes revisar y consolidar las notas de todos los cursos en la sección Calificaciones del panel de administración.',
      invitado: 'Para ver las notas necesitas iniciar sesión en el aula virtual con tu correo y contraseña. Después entra a Calificaciones.',
    },
    accion: {
      estudiante: { texto: 'Ver mis calificaciones', ruta: '/student/grades' },
      profesor: { texto: 'Ir a Tareas y Calificaciones', ruta: '/teacher/grades' },
      admin: { texto: 'Ir a Calificaciones', ruta: '/admin/qualifications' },
      invitado: INICIAR_SESION,
    },
  },
  {
    id: 'aula_asistencia',
    tema: 'Aula virtual',
    patrones: [
      'dónde veo mi asistencia', 'cuántas faltas tengo', 'ver mis faltas', 'registrar asistencia',
      'tomar asistencia', 'pasar lista', 'reporte de asistencia', 'mis tardanzas',
    ],
    claves: ['asistencia', 'faltas', 'tardanzas'],
    respuesta: {
      estudiante: 'Tu registro de asistencia, faltas y tardanzas está en la sección Asistencia del menú.',
      profesor: 'La asistencia se registra en la sección Asistencia: elige el curso y la fecha, y marca a cada estudiante.',
      admin: 'En Asistencias puedes ver el reporte general por curso y por fecha.',
      invitado: 'La asistencia se registra con el carné QR y se consulta en el aula virtual. Inicia sesión para ver tu registro.',
    },
    accion: {
      estudiante: { texto: 'Ver mi asistencia', ruta: '/student/attendance' },
      profesor: { texto: 'Registrar asistencia', ruta: '/teacher/attendance' },
      admin: { texto: 'Ver asistencias', ruta: '/admin/attendance' },
      invitado: INICIAR_SESION,
    },
  },
  {
    id: 'aula_tareas',
    tema: 'Aula virtual',
    patrones: [
      'dónde están mis tareas', 'cómo entrego una tarea', 'subir una tarea', 'mis cursos',
      'material de clase', 'dejar una tarea', 'publicar tarea', 'sílabo del curso',
    ],
    claves: ['tarea', 'tareas', 'entrega', 'entregar', 'silabo'],
    respuesta: {
      estudiante: 'Tus tareas y materiales están en Mis Cursos: entra al curso, revisa las tareas pendientes y sube tu entrega antes de la fecha límite.',
      profesor: 'Puedes publicar tareas y revisar las entregas en Tareas y Calificaciones. El sílabo de tus cursos se sube desde Programa de estudios.',
      admin: 'Los cursos y su asignación a docentes se gestionan en Cursos y Asignación de Cursos.',
      invitado: 'Las tareas se ven dentro del aula virtual, en la sección de cursos. Inicia sesión para revisarlas.',
    },
    accion: {
      estudiante: { texto: 'Ir a Mis Cursos', ruta: '/student/courses' },
      profesor: { texto: 'Ir a Tareas y Calificaciones', ruta: '/teacher/grades' },
      admin: { texto: 'Ir a Cursos', ruta: '/admin/courses' },
      invitado: INICIAR_SESION,
    },
  },
  {
    id: 'aula_avisos',
    tema: 'Aula virtual',
    patrones: [
      'dónde veo los avisos', 'comunicados del colegio', 'hay algún aviso', 'publicar un aviso',
      'enviar un comunicado', 'noticias del colegio',
    ],
    claves: ['avisos', 'aviso', 'comunicado', 'comunicados', 'noticias'],
    respuesta: {
      estudiante: 'Los comunicados del colegio y de tus docentes aparecen en la sección Avisos.',
      profesor: 'Puedes leer y publicar avisos para tus estudiantes en la sección Avisos.',
      admin: 'Los avisos institucionales se publican desde la sección Avisos del panel de administración.',
      invitado: 'Los avisos se publican dentro del aula virtual y en nuestras redes sociales oficiales.',
    },
    accion: {
      estudiante: { texto: 'Ver avisos', ruta: '/student/news' },
      profesor: { texto: 'Ir a Avisos', ruta: '/teacher/news' },
      admin: { texto: 'Ir a Avisos', ruta: '/admin/news' },
      invitado: INICIAR_SESION,
    },
  },
  {
    id: 'aula_permisos',
    tema: 'Aula virtual',
    patrones: [
      'cómo pido un permiso', 'solicitar permiso', 'necesito pedir permiso', 'pedir permiso', 'justificar una falta en el aula', 'pedir licencia',
      'solicitud de licencia', 'permiso por salud',
    ],
    claves: ['permiso', 'permisos', 'licencia', 'justificar'],
    respuesta: {
      estudiante: 'Puedes enviar tu solicitud de permiso o justificación en la sección Permisos. Secretaría la revisará y verás la respuesta ahí mismo.',
      profesor: 'Las solicitudes de licencia se registran en la sección Licencia de tu panel.',
      admin: 'Las solicitudes de permiso y licencia se revisan desde el panel de administración.',
      invitado: 'Los permisos se solicitan dentro del aula virtual. Si aún no tienes acceso, comunícate con secretaría.',
    },
    accion: {
      estudiante: { texto: 'Solicitar permiso', ruta: '/student/leave' },
      profesor: { texto: 'Ir a Licencia', ruta: '/teacher/leave' },
      invitado: INICIAR_SESION,
    },
  },
  {
    id: 'aula_contrasena',
    tema: 'Aula virtual',
    patrones: [
      'olvidé mi contraseña', 'no puedo entrar al aula virtual', 'recuperar contraseña',
      'cambiar mi contraseña', 'no recuerdo mi clave', 'mi usuario no funciona',
    ],
    claves: ['contrasena', 'clave', 'password', 'olvide', 'recuperar'],
    respuesta: {
      estudiante: 'Puedes cambiar tu contraseña en Configuraciones. Si la olvidaste, usa la opción "¿Olvidaste tu contraseña?" en la pantalla de inicio de sesión.',
      profesor: 'Puedes cambiar tu contraseña en Configuraciones. Si la olvidaste, usa la opción "¿Olvidaste tu contraseña?" en la pantalla de inicio de sesión.',
      admin: 'Puedes cambiar tu contraseña en Configuraciones.',
      invitado: 'Usa la opción "¿Olvidaste tu contraseña?": te enviaremos un código a tu correo para crear una nueva. Si tu correo no está registrado, comunícate con secretaría.',
    },
    accion: {
      estudiante: { texto: 'Ir a Configuraciones', ruta: '/student/settings' },
      profesor: { texto: 'Ir a Configuraciones', ruta: '/teacher/settings' },
      admin: { texto: 'Ir a Configuraciones', ruta: '/admin/settings' },
      invitado: { texto: 'Recuperar contraseña', ruta: '/forgot-password' },
    },
  },
  {
    id: 'aula_cerrar_sesion',
    tema: 'Aula virtual',
    patrones: ['cómo cierro sesión', 'cerrar sesión', 'salir del aula virtual', 'desconectarme'],
    claves: ['cerrar', 'salir', 'desconectarme'],
    respuesta: {
      estudiante: 'Para salir de forma segura usa "Cerrar sesión", sobre todo si estás en una computadora compartida.',
      profesor: 'Para salir de forma segura usa "Cerrar sesión", sobre todo si estás en una computadora compartida.',
      admin: 'Para salir de forma segura usa "Cerrar sesión".',
      invitado: 'Ahora mismo no tienes una sesión iniciada.',
    },
    accion: {
      estudiante: { texto: 'Cerrar sesión', ruta: '/logout' },
      profesor: { texto: 'Cerrar sesión', ruta: '/logout' },
      admin: { texto: 'Cerrar sesión', ruta: '/logout' },
    },
  },
  {
    id: 'aula_ayuda',
    tema: 'Aula virtual',
    patrones: [
      'cómo uso el aula virtual', 'qué puedo hacer en el aula virtual', 'ayuda con la plataforma',
      'para qué sirve el aula virtual', 'cómo funciona la plataforma',
    ],
    claves: ['plataforma'],
    respuesta: {
      estudiante: 'En el aula virtual puedes:\n• Ver tus cursos, tareas y materiales\n• Revisar tus calificaciones y asistencia\n• Consultar tu horario\n• Leer los avisos\n• Solicitar permisos\nUsa el menú de la izquierda o pregúntame lo que necesites.',
      profesor: 'Desde tu panel puedes:\n• Registrar asistencia\n• Publicar tareas y registrar calificaciones\n• Consultar tu horario y tus estudiantes\n• Publicar avisos y subir el programa de estudios\nUsa el menú de la izquierda o pregúntame lo que necesites.',
      admin: 'Desde el panel de administración gestionas docentes, estudiantes, matrículas, cursos, horarios, asistencias, calificaciones y avisos.',
      invitado: 'El aula virtual es la plataforma académica de Seruna: ahí los estudiantes y padres revisan notas, asistencia, tareas, horario y avisos. Ingresa con el correo y la contraseña que te entrega secretaría al matricularte.',
    },
    accion: {
      estudiante: { texto: 'Ir a mi panel', ruta: '/student/dashboard' },
      profesor: { texto: 'Ir a mi panel', ruta: '/teacher/dashboard' },
      admin: { texto: 'Ir al panel', ruta: '/admin/dashboard' },
      invitado: INICIAR_SESION,
    },
  },
];

/**
 * Botones que se agregan a respuestas de la base institucional
 * cuando el asistente se usa dentro del aula virtual.
 */
export const ACCIONES_EXTRA: Record<string, Partial<Record<Rol, Accion>>> = {
  horario_clases: {
    estudiante: { texto: 'Ver mi horario', ruta: '/student/schedule' },
    profesor: { texto: 'Ver mi horario', ruta: '/teacher/schedule' },
    admin: { texto: 'Ir a Horarios', ruta: '/admin/calendar' },
  },
  inasistencia: {
    estudiante: { texto: 'Solicitar permiso', ruta: '/student/leave' },
  },
  asistencia_qr: {
    estudiante: { texto: 'Ver mi asistencia', ruta: '/student/attendance' },
    profesor: { texto: 'Registrar asistencia', ruta: '/teacher/attendance' },
    admin: { texto: 'Ver asistencias', ruta: '/admin/attendance' },
  },
  aula_virtual: {
    estudiante: { texto: 'Ir a mi panel', ruta: '/student/dashboard' },
    profesor: { texto: 'Ir a mi panel', ruta: '/teacher/dashboard' },
    admin: { texto: 'Ir al panel', ruta: '/admin/dashboard' },
    invitado: INICIAR_SESION,
  },
};

/**
 * Ajustes a la base institucional cuando se usa dentro del aula virtual:
 * se quitan patrones y palabras clave genéricos que aquí cubren
 * intenciones más específicas (notas, contraseña, tareas, etc.).
 */
export const AJUSTES_BASE: Record<string, { quitarPatrones?: string[]; quitarClaves?: string[] }> = {
  aula_virtual: {
    quitarPatrones: ['plataforma', 'cómo veo las notas de mi hijo', 'usuario y contraseña', 'olvidé mi contraseña', 'ver tareas en línea'],
    quitarClaves: ['plataforma', 'contraseña', 'contrasena'],
  },
};

/** Sugerencias iniciales según el rol. */
export const SUGERENCIAS_POR_ROL: Record<Rol, string[]> = {
  estudiante: ['¿Dónde veo mis notas?', '¿Dónde están mis tareas?', 'Horario de clases', '¿Cómo pido un permiso?'],
  profesor: ['¿Dónde registro la asistencia?', '¿Cómo subo las notas?', 'Publicar un aviso', 'Horario de clases'],
  admin: ['¿Dónde veo las asistencias?', 'Calificaciones', 'Publicar un aviso', 'Requisitos de matrícula'],
  invitado: ['¿Cómo ingreso al aula virtual?', 'Olvidé mi contraseña', 'Ciclo de verano de la academia', 'Requisitos de matrícula'],
};

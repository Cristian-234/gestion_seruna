-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Servidor: localhost
-- Tiempo de generación: 16-07-2026 a las 02:35:00
-- Versión del servidor: 8.0.46-0ubuntu0.24.04.3
-- Versión de PHP: 7.4.33

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `sofia_local`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `actividades_recientes`
--

CREATE TABLE `actividades_recientes` (
  `id` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `icono` enum('UsuarioNuevo','EditarPortapapeles','AgregarCalendario','Megafono','ArchivoTexto') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `descripcion` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `marca_tiempo` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `actividades_recientes`
--

INSERT INTO `actividades_recientes` (`id`, `icono`, `descripcion`, `marca_tiempo`) VALUES
('RA001', 'UsuarioNuevo', 'Nuevo estudiante \'Carlos Luna\' registrado.', 'Hace 5 minutos'),
('RA002', 'EditarPortapapeles', 'Notas actualizadas para \'Álgebra y Geometría\'.', 'Hace 30 minutos'),
('RA003', 'AgregarCalendario', 'Nuevo evento \'Feria de Ciencias\' añadido al calendario.', 'Hace 1 hora'),
('RA004', 'Megafono', 'Publicado nuevo aviso: \'Reunión General de Docentes\'.', 'Hace 2 horas'),
('RA005', 'ArchivoTexto', 'Se subió el reporte de \'Asistencia Mensual\'.', 'Hace 4 horas');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `anuncios_cursos`
--

CREATE TABLE `anuncios_cursos` (
  `id` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `id_curso` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `titulo` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `contenido` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `fecha` date NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `anuncios_cursos`
--

INSERT INTO `anuncios_cursos` (`id`, `id_curso`, `titulo`, `contenido`, `fecha`) VALUES
('CA001', 'C001', 'Cambio de fecha para el Examen Parcial', 'Hola a todos, la fecha del examen parcial se ha movido del 15 de Agosto al 22 de Agosto. Por favor, tomen nota.', '2024-07-20'),
('CA002', 'C001', 'Clase de repaso adicional', 'Tendremos una sesión de repaso opcional este viernes a las 4 PM en el aula 305.', '2024-07-18'),
('CA003', 'C002', 'Visita al Museo de Arte', 'Recuerden que nuestra visita al museo es este sábado. Punto de encuentro en la entrada principal a las 10 AM.', '2024-07-22');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `comunicados`
--

CREATE TABLE `comunicados` (
  `id` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `titulo` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `fecha` date NOT NULL,
  `remitente` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `estado` enum('urgente','informativo','normal','advertencia') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `contenido` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci,
  `nombre_archivo` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `tamano_archivo` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `tipo_archivo` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `comunicados`
--

INSERT INTO `comunicados` (`id`, `titulo`, `fecha`, `remitente`, `estado`, `contenido`, `nombre_archivo`, `tamano_archivo`, `tipo_archivo`) VALUES
('N001', 'AVISO DE VACACIONES', '2025-06-10', 'Administración', 'urgente', 'Las vacaciones de medio año comenzarán el 15 de julio. Disfruten su descanso.', 'calendario_vacaciones.pdf', '120 KB', 'pdf'),
('N002', 'SUSPENSIÓN DE CLASES', '2025-05-31', 'Administración', 'informativo', 'Debido a fumigación, las clases se suspenderán el día 5 de junio.', NULL, NULL, NULL),
('N003', 'EXAMEN DE PRIMERA UNIDAD', '2025-05-31', 'Dr. Eduardo López', 'normal', 'El examen de la primera unidad de Matemáticas Avanzadas será el 12 de junio. ¡A estudiar!', 'temario.docx', '45 KB', 'docx'),
('N004', 'Aviso de Simulacro', '2024-06-19', 'Administración', 'advertencia', 'Habrá un simulacro de sismo el día 25 de junio a las 10:00 AM.', NULL, NULL, NULL),
('N005', 'Campaña de reciclaje', '2024-06-19', 'Prof. Isabel Vargas', 'normal', 'Participen en la campaña de reciclaje de esta semana. Habrá contenedores en el patio.', NULL, NULL, NULL);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cursos`
--

CREATE TABLE `cursos` (
  `id` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `codigo` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `nombre` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `descripcion` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci,
  `horario` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `instructor` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `id_instructor` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `avatar_instructor` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `cantidad_estudiantes_matriculados` int NOT NULL,
  `capacidad` int NOT NULL,
  `departamento` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `url_plan_estudios` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `id_clase` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `nivel` enum('Primaria','Secundaria') COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `grado` tinyint DEFAULT NULL,
  `seccion` varchar(10) COLLATE utf8mb3_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `cursos`
--

INSERT INTO `cursos` (`id`, `codigo`, `nombre`, `descripcion`, `horario`, `instructor`, `id_instructor`, `avatar_instructor`, `cantidad_estudiantes_matriculados`, `capacidad`, `departamento`, `url_plan_estudios`, `id_clase`, `nivel`, `grado`, `seccion`) VALUES
('C001', 'MAT501', 'Álgebra y Geometría', 'Curso avanzado sobre cálculo y álgebra lineal para el último año.', 'Lun, Mié, Vie 10:00-11:30', 'Dr. Eduardo López', 'T1749005331', 'https://placehold.co/40x40.png', 25, 30, 'Matemáticas', '/syllabi/MAT501.pdf', '5-sec', 'Secundaria', 5, 'A'),
('C002', 'HIS301', 'Historia del Perú', 'Exploración de los hitos históricos de la nación peruana.', 'Mar, Jue 08:00-09:30', 'Prof. Isabel Vargas', 'T1749005332', 'https://placehold.co/40x40.png', 18, 25, 'Humanidades', '/syllabi/HIS301.pdf', '3-sec', 'Secundaria', 3, 'A'),
('C003', 'CS401', 'Computación Básica', 'Introducción a los conceptos fundamentales de la computación y ofimática.', 'Lun, Vie 14:00-15:30', 'Ing. Ricardo Montes', 'T1749005333', 'https://placehold.co/40x40.png', 30, 30, 'Tecnología', '/syllabi/CS401.pdf', '4-sec', 'Secundaria', 4, 'A'),
('C004', 'QUM401', 'Química General', 'Estudio de la materia, sus propiedades y transformaciones.', 'Mar, Jue 11:00-12:30', 'Dra. Isabel Vargas', 'T1749005332', 'https://placehold.co/40x40.png', 22, 25, 'Ciencias Naturales', '/syllabi/QUM401.pdf', '4-sec', 'Secundaria', 4, 'A');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `entradas_notas`
--

CREATE TABLE `entradas_notas` (
  `id` int NOT NULL,
  `id_nota_bimestre` int DEFAULT NULL,
  `nombre_curso` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `codigo_curso` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `nota_final` int NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `entradas_notas`
--

INSERT INTO `entradas_notas` (`id`, `id_nota_bimestre`, `nombre_curso`, `codigo_curso`, `nota_final`) VALUES
(1, 1, 'Álgebra y Geometría', 'MAT501', 15),
(2, 1, 'Historia del Perú', 'HIS301', 18),
(3, 1, 'Computación Básica', 'CS401', 16),
(4, 2, 'Álgebra y Geometría', 'MAT501', 14),
(5, 2, 'Historia del Perú', 'HIS301', 16),
(6, 2, 'Computación Básica', 'CS401', 13),
(7, 2, 'Química General', 'QUM401', 10);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `estadisticas_asistencia`
--

CREATE TABLE `estadisticas_asistencia` (
  `id` int NOT NULL,
  `estado` enum('presente','ausente','tarde','justificado') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `estudiantes` int NOT NULL,
  `color_relleno` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `estadisticas_asistencia`
--

INSERT INTO `estadisticas_asistencia` (`id`, `estado`, `estudiantes`, `color_relleno`) VALUES
(1, 'presente', 180, 'hsl(var(--chart-1))'),
(2, 'ausente', 15, 'hsl(var(--chart-2))'),
(3, 'tarde', 5, 'hsl(var(--chart-3))'),
(4, 'justificado', 2, 'hsl(var(--chart-4))');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `estudiantes`
--

CREATE TABLE `estudiantes` (
  `id` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `nombre` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `primer_nombre` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `apellido` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `url_avatar` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `correo` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `telefono` varchar(20) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `fecha_matricula` date NOT NULL,
  `direccion` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `nivel_grado` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `nombre_tutor` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `contacto_tutor` varchar(20) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `fecha_nacimiento` date DEFAULT NULL,
  `genero` enum('masculino','femenino','otro') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `id_clase` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `seccion` varchar(10) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `departamento` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `ciudad` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `correo_tutor` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `direccion_tutor` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `fecha_nacimiento_tutor` date DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `estudiantes`
--

INSERT INTO `estudiantes` (`id`, `nombre`, `primer_nombre`, `apellido`, `url_avatar`, `correo`, `telefono`, `fecha_matricula`, `direccion`, `nivel_grado`, `nombre_tutor`, `contacto_tutor`, `fecha_nacimiento`, `genero`, `id_clase`, `seccion`, `departamento`, `ciudad`, `correo_tutor`, `direccion_tutor`, `fecha_nacimiento_tutor`) VALUES
('S001', 'Ana Pérez', 'Ana', 'Pérez', 'https://placehold.co/100x100.png', 'ana.perez@example.com', '987654321', '2023-03-01', 'Calle Falsa 123, Miraflores', '3º de Secundaria', 'Carlos Pérez', '912345678', '2008-04-10', 'femenino', '3-sec', 'A', 'Lima', 'Lima', 'carlos.perez@example.com', 'Calle Falsa 123, Miraflores', '1980-05-15'),
('S002', 'Luis García', 'Luis', 'García', 'https://placehold.co/100x100.png', 'luis.garcia@example.com', '987654322', '2023-03-01', 'Avenida Siempreviva 742, San Isidro', '4º de Secundaria', 'María García', '912345677', '2007-08-22', 'masculino', '4-sec', 'B', 'Lima', 'Lima', 'maria.garcia@example.com', 'Avenida Siempreviva 742, San Isidro', '1982-10-20'),
('S003', 'Sofía Rodríguez', 'Sofía', 'Rodríguez', 'https://placehold.co/100x100.png', 'sofia.rodriguez@example.com', '987654323', '2022-03-01', 'Boulevard de los Sueños Rotos 45, Barranco', '5º de Secundaria', 'Elena Rodríguez', '912345676', '2006-11-05', 'femenino', '5-sec', 'A', 'Lima', 'Lima', 'elena.rodriguez@example.com', 'Boulevard de los Sueños Rotos 45, Barranco', '1985-01-30');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `estudiantes_cursos`
--

CREATE TABLE `estudiantes_cursos` (
  `id_estudiante` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `id_curso` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `progreso` int DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `estudiantes_cursos`
--

INSERT INTO `estudiantes_cursos` (`id_estudiante`, `id_curso`, `progreso`) VALUES
('S001', 'C001', 75),
('S001', 'C002', 60),
('S001', 'C003', 88),
('S001', 'C004', 55),
('S002', 'C001', 85),
('S002', 'C003', 90),
('S003', 'C002', 70),
('S003', 'C004', 50);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `eventos_escolares`
--

CREATE TABLE `eventos_escolares` (
  `id` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `titulo` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `fecha` date NOT NULL,
  `tipo` enum('Feriado','Examen','Reunión','Actividad','Entrega') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `descripcion` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci,
  `ubicacion` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `color` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `eventos_escolares`
--

INSERT INTO `eventos_escolares` (`id`, `titulo`, `fecha`, `tipo`, `descripcion`, `ubicacion`, `color`) VALUES
('E001', 'Examen Final de Matemáticas', '2025-07-13', 'Examen', 'Evaluación de fin de trimestre', 'Aula 101', 'hsl(var(--destructive))'),
('E002', 'Entrega Proyecto de Arte', '2025-07-16', 'Entrega', 'Última entrega del semestre', 'Online', 'hsl(var(--primary))'),
('E003', 'Reunión de Padres', '2025-07-21', 'Reunión', 'Primera reunión anual con apoderados', 'Auditorio', 'hsl(var(--accent))'),
('E004', 'Feriado: Día del Trabajo', '2025-05-01', 'Feriado', 'Día no laborable', NULL, 'hsl(var(--muted-foreground))'),
('E005', 'Actividad Deportiva', '2025-07-11', 'Actividad', 'Competencias interclases', 'Cancha Principal', 'hsl(120, 70%, 50%)');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `materias_reportes_notas`
--

CREATE TABLE `materias_reportes_notas` (
  `id` int NOT NULL,
  `id_reporte_notas` int DEFAULT NULL,
  `materia` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `materias_reportes_notas`
--

INSERT INTO `materias_reportes_notas` (`id`, `id_reporte_notas`, `materia`) VALUES
(1, 1, 'Historia del Perú'),
(2, 1, 'Música'),
(3, 1, 'Dibujo'),
(4, 2, 'Computación'),
(5, 2, 'Química'),
(6, 2, 'Física'),
(7, 3, 'Álgebra'),
(8, 3, 'Contabilidad'),
(9, 3, 'Economía');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `notas_bimestre`
--

CREATE TABLE `notas_bimestre` (
  `id` int NOT NULL,
  `id_estudiante` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `bimestre` int NOT NULL,
  `promedio` decimal(5,2) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `notas_bimestre`
--

INSERT INTO `notas_bimestre` (`id`, `id_estudiante`, `bimestre`, `promedio`) VALUES
(1, 'S001', 1, 16.33),
(2, 'S001', 2, 13.25);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `permisos`
--

CREATE TABLE `permisos` (
  `id` int NOT NULL,
  `identificador_emisor` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tipo_permiso` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `fecha_inicio` date NOT NULL,
  `fecha_fin` date NOT NULL,
  `fecha_envio` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `estado` enum('pendiente','Aprobado','Rechazado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pendiente'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `permisos`
--

INSERT INTO `permisos` (`id`, `identificador_emisor`, `tipo_permiso`, `descripcion`, `fecha_inicio`, `fecha_fin`, `fecha_envio`, `estado`) VALUES
(1, 'T1749005331', 'Licencia por enfermedad', 'Cita médica para chequeo general.', '2026-07-25', '2026-07-25', '2026-07-12 22:48:40', 'Aprobado'),
(2, 'T1749005332', 'Licencia por viaje familiar', 'Viaje familiar programado con antelación.', '2026-08-01', '2026-08-07', '2026-07-12 22:48:40', 'pendiente'),
(3, 'T1749005333', 'Licencia por enfermedad', 'Reposo por gripe.', '2026-06-11', '2026-06-12', '2026-07-12 22:48:40', 'Rechazado');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `profesores`
--

CREATE TABLE `profesores` (
  `id` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `primer_nombre` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `apellido` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `url_avatar` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `correo` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `numero_telefono` varchar(20) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `direccion` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `fecha_nacimiento` date DEFAULT NULL,
  `genero` varchar(20) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `clase` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `seccion` varchar(10) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `materia_relacionada` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `contacto_referencia` varchar(20) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `relacion_referencia` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `estado` enum('Activo','Inactivo') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `profesores`
--

INSERT INTO `profesores` (`id`, `primer_nombre`, `apellido`, `url_avatar`, `correo`, `numero_telefono`, `direccion`, `fecha_nacimiento`, `genero`, `clase`, `seccion`, `materia_relacionada`, `contacto_referencia`, `relacion_referencia`, `estado`) VALUES
('T1749005331', 'Eduardo', 'López', 'https://placehold.co/40x40.png', 'eduardo.lopez@example.com', '987654321', 'Calle Falsa 123, Ciudad', '1985-05-20', 'masculino', '5-sec', 'A', 'Matemáticas', '912345678', 'Esposa', 'Activo'),
('T1749005332', 'Isabel', 'Vargas', 'https://placehold.co/40x40.png', 'isabel.vargas@example.com', '987654322', 'Avenida Siempreviva 742, Ciudad', '1990-11-15', 'femenino', '4-sec', 'B', 'Humanidades', '912345677', 'Hermano', 'Activo'),
('T1749005333', 'Ricardo', 'Montes', 'https://placehold.co/40x40.png', 'ricardo.montes@example.com', '987654323', 'Boulevard de los Sueños Rotos 45, Ciudad', '1982-03-30', 'masculino', '3-sec', 'C', 'Ciencias de la Computación', '912345676', 'Padre', 'Inactivo'),
('T5321221033', 'Pedro', 'Flores', 'default_user.png', 'docente1@gmail.com', '987654322', 'Av. Mártirez Moquegua', '1982-12-11', 'masculino', '3-sec', 'B', 'Comunicación', '932323421', 'Padre', 'Activo');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `puntuaciones_notas`
--

CREATE TABLE `puntuaciones_notas` (
  `id` int NOT NULL,
  `id_reporte_notas` int DEFAULT NULL,
  `id_estudiante` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `nombre_estudiante` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `puntuaciones_notas`
--

INSERT INTO `puntuaciones_notas` (`id`, `id_reporte_notas`, `id_estudiante`, `nombre_estudiante`) VALUES
(7, 1, 'S001', 'Ana Pérez'),
(8, 2, 'S002', 'Luis García'),
(9, 3, 'S003', 'Sofía Rodríguez');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `recordatorios`
--

CREATE TABLE `recordatorios` (
  `id` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `texto` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `color` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `recordatorios`
--

INSERT INTO `recordatorios` (`id`, `texto`, `color`) VALUES
('R001', 'Reunión con padres de familia hoy a las 3 de la tarde', 'hsl(var(--accent))'),
('R002', 'Preparar material para la clase de mañana.', 'hsl(var(--primary))'),
('R003', 'Calificar exámenes pendientes de Química.', 'hsl(var(--destructive))');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `registros_asistencia`
--

CREATE TABLE `registros_asistencia` (
  `id` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `id_estudiante` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `nombre_estudiante` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `id_curso` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `nombre_curso` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `fecha` date NOT NULL,
  `estado` enum('Presente','Ausente','Tarde','Justificado') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `registros_asistencia`
--

INSERT INTO `registros_asistencia` (`id`, `id_estudiante`, `nombre_estudiante`, `id_curso`, `nombre_curso`, `fecha`, `estado`) VALUES
('A001', 'S001', 'Ana Pérez', 'C001', 'Álgebra y Geometría', '2024-05-01', 'Presente'),
('A002', 'S002', 'Luis García', 'C001', 'Álgebra y Geometría', '2024-05-01', 'Presente'),
('A003', 'S001', 'Ana Pérez', 'C001', 'Álgebra y Geometría', '2024-05-03', 'Ausente'),
('A004', 'S003', 'Sofía Rodríguez', 'C002', 'Historia del Perú', '2024-05-02', 'Tarde'),
('A005', 'S002', 'Luis García', 'C003', 'Computación Básica', '2024-05-03', 'Presente');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `reportes_notas`
--

CREATE TABLE `reportes_notas` (
  `id` int NOT NULL,
  `nombre_clase` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `reportes_notas`
--

INSERT INTO `reportes_notas` (`id`, `nombre_clase`) VALUES
(1, '3º de Secundaria'),
(2, '4º de Secundaria'),
(3, '5º de Secundaria');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `solicitudes_licencia_estudiantes`
--

CREATE TABLE `solicitudes_licencia_estudiantes` (
  `id` int NOT NULL,
  `tipo` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `fecha_solicitud` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `estado` enum('aprobado','rechazado','pendiente') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `descripcion` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `rango_fechas` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `solicitudes_licencia_estudiantes`
--

INSERT INTO `solicitudes_licencia_estudiantes` (`id`, `tipo`, `fecha_solicitud`, `estado`, `descripcion`, `rango_fechas`) VALUES
(1, 'Licencia por enfermedad', '20 de Julio, 2024', 'aprobado', 'Cita médica para chequeo general.', '25 de Julio, 2024 - 25 de Julio, 2024'),
(2, 'Licencia por viaje familiar', '15 de Julio, 2024', 'pendiente', 'Viaje familiar programado con antelación.', '1 de Agosto, 2024 - 7 de Agosto, 2024'),
(3, 'Licencia por enfermedad', '10 de Junio, 2024', 'rechazado', 'Reposo por gripe.', '11 de Junio, 2024 - 12 de Junio, 2024');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tareas`
--

CREATE TABLE `tareas` (
  `id` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `id_curso` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `titulo` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `descripcion` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci,
  `fecha_entrega` date NOT NULL,
  `estado` enum('Pendiente','Entregado','Calificado') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `nota` int DEFAULT NULL,
  `archivo_entregado` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci DEFAULT NULL,
  `retroalimentacion` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `tareas`
--

INSERT INTO `tareas` (`id`, `id_curso`, `titulo`, `descripcion`, `fecha_entrega`, `estado`, `nota`, `archivo_entregado`, `retroalimentacion`) VALUES
('AS001', 'C001', 'Ensayo sobre el Teorema Fundamental del Cálculo', 'Escribir un ensayo de 5 páginas sobre la importancia y aplicaciones del Teorema Fundamental del Cálculo.', '2024-08-15', 'Pendiente', NULL, NULL, NULL),
('AS002', 'C001', 'Resolución de Problemas de Integrales', 'Resolver la lista de problemas adjunta.', '2024-07-30', 'Calificado', 18, 'integrales_resueltas.pdf', 'Excelente trabajo. Presta más atención al problema 7.'),
('AS003', 'C002', 'Análisis del Arte Barroco', 'Analizar 3 obras del periodo barroco y comparar sus características.', '2024-08-10', 'Entregado', NULL, 'analisis_barroco.docx', NULL);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `usuarios`
--

CREATE TABLE `usuarios` (
  `id` int UNSIGNED NOT NULL,
  `identificador` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `correo` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `contrasena` varchar(700) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `rol` enum('admin','profesor','estudiante','propietario') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `tema` enum('claro','oscuro') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'claro'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `usuarios`
--

INSERT INTO `usuarios` (`id`, `identificador`, `correo`, `contrasena`, `rol`, `tema`) VALUES
(1, 'A9876543210', 'admin@gmail.com', '$2b$10$/EkLheNPikRZjIK7ZkT13OwKuHC3f9ZF99GOGiT.LqT6Pr3PSaSBm', 'admin', 'claro'),
(2, 'T1718791191', 'profesor1@gmail.com', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'profesor', 'claro'),
(3, 'T1718791192', 'profesor2@gmail.com', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'profesor', 'oscuro'),
(4, 'S1718791292', 'estudiante1@gmail.com', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(5, 'S1718791293', 'estudiante2@gmail.com', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(6, 'O7898987845', 'propietario@gmail.com', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'propietario', 'claro'),
(14, 'T5321221033', 'docente1@gmail.com', '$2b$10$vA8yGSGK3GM0VSQ4rW.u5.4L65fy.2n7NBjDT2YIipM/j6YsIvmMK', 'profesor', 'claro');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `valores_puntuaciones_notas`
--

CREATE TABLE `valores_puntuaciones_notas` (
  `id` int NOT NULL,
  `id_puntuacion_nota` int DEFAULT NULL,
  `id_materia` int DEFAULT NULL,
  `puntuacion` int DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Volcado de datos para la tabla `valores_puntuaciones_notas`
--

INSERT INTO `valores_puntuaciones_notas` (`id`, `id_puntuacion_nota`, `id_materia`, `puntuacion`) VALUES
(19, 7, 1, 18),
(20, 7, 2, 15),
(21, 7, 3, 17),
(22, 8, 1, 16),
(23, 8, 2, 17),
(24, 8, 3, 16),
(25, 9, 4, 17),
(26, 9, 5, 14),
(27, 9, 6, 16);

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `actividades_recientes`
--
ALTER TABLE `actividades_recientes`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `anuncios_cursos`
--
ALTER TABLE `anuncios_cursos`
  ADD PRIMARY KEY (`id`),
  ADD KEY `anuncios_cursos_ibfk_1` (`id_curso`);

--
-- Indices de la tabla `comunicados`
--
ALTER TABLE `comunicados`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `cursos`
--
ALTER TABLE `cursos`
  ADD PRIMARY KEY (`id`),
  ADD KEY `cursos_ibfk_1` (`id_instructor`);

--
-- Indices de la tabla `entradas_notas`
--
ALTER TABLE `entradas_notas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id_nota_bimestre` (`id_nota_bimestre`);

--
-- Indices de la tabla `estadisticas_asistencia`
--
ALTER TABLE `estadisticas_asistencia`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `estudiantes`
--
ALTER TABLE `estudiantes`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `correo` (`correo`);

--
-- Indices de la tabla `estudiantes_cursos`
--
ALTER TABLE `estudiantes_cursos`
  ADD PRIMARY KEY (`id_estudiante`,`id_curso`),
  ADD KEY `estudiantes_cursos_ibfk_2` (`id_curso`);

--
-- Indices de la tabla `eventos_escolares`
--
ALTER TABLE `eventos_escolares`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `materias_reportes_notas`
--
ALTER TABLE `materias_reportes_notas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id_reporte_notas` (`id_reporte_notas`);

--
-- Indices de la tabla `notas_bimestre`
--
ALTER TABLE `notas_bimestre`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id_estudiante` (`id_estudiante`);

--
-- Indices de la tabla `permisos`
--
ALTER TABLE `permisos`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `profesores`
--
ALTER TABLE `profesores`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `correo` (`correo`);

--
-- Indices de la tabla `puntuaciones_notas`
--
ALTER TABLE `puntuaciones_notas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id_reporte_notas` (`id_reporte_notas`),
  ADD KEY `id_estudiante` (`id_estudiante`);

--
-- Indices de la tabla `recordatorios`
--
ALTER TABLE `recordatorios`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `registros_asistencia`
--
ALTER TABLE `registros_asistencia`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id_estudiante` (`id_estudiante`),
  ADD KEY `registros_asistencia_ibfk_2` (`id_curso`);

--
-- Indices de la tabla `reportes_notas`
--
ALTER TABLE `reportes_notas`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `solicitudes_licencia_estudiantes`
--
ALTER TABLE `solicitudes_licencia_estudiantes`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `tareas`
--
ALTER TABLE `tareas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `tareas_ibfk_1` (`id_curso`);

--
-- Indices de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `valores_puntuaciones_notas`
--
ALTER TABLE `valores_puntuaciones_notas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id_puntuacion_nota` (`id_puntuacion_nota`),
  ADD KEY `id_materia` (`id_materia`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `entradas_notas`
--
ALTER TABLE `entradas_notas`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT de la tabla `estadisticas_asistencia`
--
ALTER TABLE `estadisticas_asistencia`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT de la tabla `materias_reportes_notas`
--
ALTER TABLE `materias_reportes_notas`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT de la tabla `notas_bimestre`
--
ALTER TABLE `notas_bimestre`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT de la tabla `permisos`
--
ALTER TABLE `permisos`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `puntuaciones_notas`
--
ALTER TABLE `puntuaciones_notas`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT de la tabla `reportes_notas`
--
ALTER TABLE `reportes_notas`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  MODIFY `id` int UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;

--
-- AUTO_INCREMENT de la tabla `valores_puntuaciones_notas`
--
ALTER TABLE `valores_puntuaciones_notas`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=28;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `anuncios_cursos`
--
ALTER TABLE `anuncios_cursos`
  ADD CONSTRAINT `anuncios_cursos_ibfk_1` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id`) ON DELETE CASCADE;

--
-- Filtros para la tabla `cursos`
--
ALTER TABLE `cursos`
  ADD CONSTRAINT `cursos_ibfk_1` FOREIGN KEY (`id_instructor`) REFERENCES `profesores` (`id`) ON DELETE CASCADE;

--
-- Filtros para la tabla `entradas_notas`
--
ALTER TABLE `entradas_notas`
  ADD CONSTRAINT `entradas_notas_ibfk_1` FOREIGN KEY (`id_nota_bimestre`) REFERENCES `notas_bimestre` (`id`);

--
-- Filtros para la tabla `estudiantes_cursos`
--
ALTER TABLE `estudiantes_cursos`
  ADD CONSTRAINT `estudiantes_cursos_ibfk_1` FOREIGN KEY (`id_estudiante`) REFERENCES `estudiantes` (`id`),
  ADD CONSTRAINT `estudiantes_cursos_ibfk_2` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id`) ON DELETE CASCADE;

--
-- Filtros para la tabla `materias_reportes_notas`
--
ALTER TABLE `materias_reportes_notas`
  ADD CONSTRAINT `materias_reportes_notas_ibfk_1` FOREIGN KEY (`id_reporte_notas`) REFERENCES `reportes_notas` (`id`);

--
-- Filtros para la tabla `notas_bimestre`
--
ALTER TABLE `notas_bimestre`
  ADD CONSTRAINT `notas_bimestre_ibfk_1` FOREIGN KEY (`id_estudiante`) REFERENCES `estudiantes` (`id`);

--
-- Filtros para la tabla `puntuaciones_notas`
--
ALTER TABLE `puntuaciones_notas`
  ADD CONSTRAINT `puntuaciones_notas_ibfk_1` FOREIGN KEY (`id_reporte_notas`) REFERENCES `reportes_notas` (`id`),
  ADD CONSTRAINT `puntuaciones_notas_ibfk_2` FOREIGN KEY (`id_estudiante`) REFERENCES `estudiantes` (`id`);

--
-- Filtros para la tabla `registros_asistencia`
--
ALTER TABLE `registros_asistencia`
  ADD CONSTRAINT `registros_asistencia_ibfk_1` FOREIGN KEY (`id_estudiante`) REFERENCES `estudiantes` (`id`),
  ADD CONSTRAINT `registros_asistencia_ibfk_2` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id`) ON DELETE CASCADE;

--
-- Filtros para la tabla `tareas`
--
ALTER TABLE `tareas`
  ADD CONSTRAINT `tareas_ibfk_1` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id`) ON DELETE CASCADE;

--
-- Filtros para la tabla `valores_puntuaciones_notas`
--
ALTER TABLE `valores_puntuaciones_notas`
  ADD CONSTRAINT `valores_puntuaciones_notas_ibfk_1` FOREIGN KEY (`id_puntuacion_nota`) REFERENCES `puntuaciones_notas` (`id`),
  ADD CONSTRAINT `valores_puntuaciones_notas_ibfk_2` FOREIGN KEY (`id_materia`) REFERENCES `materias_reportes_notas` (`id`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

-- --------------------------------------------------------
-- Datos demo adicionales
-- --------------------------------------------------------

-- Datos de demostracion para sofia_local
-- Generado para poblar el sistema antes de una presentacion.
-- Ejecutable despues de importar sofia_local.sql. Usa INSERT IGNORE para evitar duplicados.

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 1;
START TRANSACTION;

-- profesores
INSERT IGNORE INTO `profesores` (`id`, `primer_nombre`, `apellido`, `url_avatar`, `correo`, `numero_telefono`, `direccion`, `fecha_nacimiento`, `genero`, `clase`, `seccion`, `materia_relacionada`, `contacto_referencia`, `relacion_referencia`, `estado`) VALUES
('T2607000001', 'Mariela', 'Quispe Rojas', 'https://placehold.co/40x40.png', 'mariela.quispe@sofia.edu.pe', '987410001', 'Av. Los Incas 120, Puno', '1984-02-12', 'femenino', '1-sec', 'A', 'Comunicacion', '912340001', 'Hermana', 'Activo'),
('T2607000002', 'Javier', 'Mamani Flores', 'https://placehold.co/40x40.png', 'javier.mamani@sofia.edu.pe', '987410002', 'Jr. Arequipa 455, Puno', '1979-09-18', 'masculino', '2-sec', 'A', 'Ciencia y Tecnologia', '912340002', 'Esposa', 'Activo'),
('T2607000003', 'Rosa', 'Huaman Condori', 'https://placehold.co/40x40.png', 'rosa.huaman@sofia.edu.pe', '987410003', 'Av. Circunvalacion 901, Juliaca', '1988-12-06', 'femenino', '3-sec', 'B', 'Ingles', '912340003', 'Madre', 'Activo'),
('T2607000004', 'Miguel', 'Apaza Tito', 'https://placehold.co/40x40.png', 'miguel.apaza@sofia.edu.pe', '987410004', 'Jr. Lima 330, Puno', '1981-07-25', 'masculino', '4-sec', 'A', 'Educacion Fisica', '912340004', 'Padre', 'Activo'),
('T2607000005', 'Patricia', 'Salas Vega', 'https://placehold.co/40x40.png', 'patricia.salas@sofia.edu.pe', '987410005', 'Av. Floral 620, Puno', '1991-03-14', 'femenino', '5-sec', 'B', 'Desarrollo Personal', '912340005', 'Esposo', 'Activo'),
('T2607000006', 'Alonso', 'Caceres Nina', 'https://placehold.co/40x40.png', 'alonso.caceres@sofia.edu.pe', '987410006', 'Jr. Tacna 215, Puno', '1986-10-29', 'masculino', '2-sec', 'B', 'Arte y Cultura', '912340006', 'Hermano', 'Activo');

-- cursos
INSERT IGNORE INTO `cursos` (`id`, `codigo`, `nombre`, `descripcion`, `horario`, `instructor`, `id_instructor`, `avatar_instructor`, `cantidad_estudiantes_matriculados`, `capacidad`, `departamento`, `url_plan_estudios`, `id_clase`, `nivel`, `grado`, `seccion`) VALUES
('C005', 'COM101', 'Comunicacion Integral', 'Lectura critica, produccion de textos y expresion oral.', 'Lun, Mie 08:00-09:30', 'Prof. Mariela Quispe', 'T2607000001', 'https://placehold.co/40x40.png', 7, 35, 'Comunicacion', '/syllabi/COM101.pdf', '1-sec', 'Secundaria', 1, 'A'),
('C006', 'CTA201', 'Ciencia y Tecnologia', 'Indagacion cientifica, ecosistemas y proyectos experimentales.', 'Mar, Jue 09:45-11:15', 'Prof. Javier Mamani', 'T2607000002', 'https://placehold.co/40x40.png', 7, 35, 'Ciencias Naturales', '/syllabi/CTA201.pdf', '2-sec', 'Secundaria', 2, 'A'),
('C007', 'ING302', 'Ingles Intermedio', 'Comprension oral, lectura y conversacion para secundaria.', 'Lun, Vie 11:30-13:00', 'Prof. Rosa Huaman', 'T2607000003', 'https://placehold.co/40x40.png', 6, 30, 'Idiomas', '/syllabi/ING302.pdf', '3-sec', 'Secundaria', 3, 'B'),
('C008', 'EDF401', 'Educacion Fisica', 'Habitos saludables, atletismo y deportes colectivos.', 'Mie 14:00-15:30', 'Prof. Miguel Apaza', 'T2607000004', 'https://placehold.co/40x40.png', 6, 40, 'Educacion Fisica', '/syllabi/EDF401.pdf', '4-sec', 'Secundaria', 4, 'A'),
('C009', 'DPCC501', 'Desarrollo Personal y Ciudadania', 'Convivencia, derechos, ciudadania y proyecto de vida.', 'Mar, Jue 14:00-15:30', 'Prof. Patricia Salas', 'T2607000005', 'https://placehold.co/40x40.png', 6, 35, 'Tutoría', '/syllabi/DPCC501.pdf', '5-sec', 'Secundaria', 5, 'B'),
('C010', 'ART202', 'Arte y Cultura', 'Apreciacion artistica, musica andina y proyectos creativos.', 'Vie 08:00-09:30', 'Prof. Alonso Caceres', 'T2607000006', 'https://placehold.co/40x40.png', 7, 30, 'Arte', '/syllabi/ART202.pdf', '2-sec', 'Secundaria', 2, 'B'),
('C011', 'MAT201', 'Razonamiento Matematico', 'Resolucion de problemas, patrones y pensamiento logico.', 'Lun, Mie 09:45-11:15', 'Dr. Eduardo Lopez', 'T1749005331', 'https://placehold.co/40x40.png', 7, 35, 'Matematicas', '/syllabi/MAT201.pdf', '2-sec', 'Secundaria', 2, 'A'),
('C012', 'HIS501', 'Historia Universal', 'Procesos historicos mundiales y su relacion con el Peru.', 'Mar, Vie 09:45-11:15', 'Prof. Isabel Vargas', 'T1749005332', 'https://placehold.co/40x40.png', 6, 35, 'Humanidades', '/syllabi/HIS501.pdf', '5-sec', 'Secundaria', 5, 'B');

-- estudiantes
INSERT IGNORE INTO `estudiantes` (`id`, `nombre`, `primer_nombre`, `apellido`, `url_avatar`, `correo`, `telefono`, `fecha_matricula`, `direccion`, `nivel_grado`, `nombre_tutor`, `contacto_tutor`, `fecha_nacimiento`, `genero`, `id_clase`, `seccion`, `departamento`, `ciudad`, `correo_tutor`, `direccion_tutor`, `fecha_nacimiento_tutor`) VALUES
('S004', 'Valeria Arias', 'Valeria', 'Arias', 'https://placehold.co/100x100.png', 'valeria.arias@estudiantes.sofia.edu.pe', '987654300', '2026-03-01', 'Jr. Lima 120, Puno', '1ro de Secundaria', 'Sra. Arias Mamani', '912345600', '2010-01-01', 'femenino', '1-sec', 'A', 'Puno', 'Juliaca', 'tutor.valeria.arias@familia.pe', 'Jr. Lima 120, Puno', '1976-05-09'),
('S005', 'Diego Benavides', 'Diego', 'Benavides', 'https://placehold.co/100x100.png', 'diego.benavides@estudiantes.sofia.edu.pe', '987654301', '2026-03-02', 'Av. El Sol 121, Puno', '2do de Secundaria', 'Sr. Benavides Quispe', '912345601', '2009-02-02', 'masculino', '2-sec', 'A', 'Puno', 'Puno', 'tutor.diego.benavides@familia.pe', 'Av. El Sol 121, Puno', '1977-06-10'),
('S006', 'Camila Castillo', 'Camila', 'Castillo', 'https://placehold.co/100x100.png', 'camila.castillo@estudiantes.sofia.edu.pe', '987654302', '2026-03-03', 'Jr. Puno 122, Puno', '3ro de Secundaria', 'Sra. Castillo Condori', '912345602', '2008-03-03', 'femenino', '3-sec', 'B', 'Puno', 'Puno', 'tutor.camila.castillo@familia.pe', 'Jr. Puno 122, Puno', '1978-07-11'),
('S007', 'Mateo Delgado', 'Mateo', 'Delgado', 'https://placehold.co/100x100.png', 'mateo.delgado@estudiantes.sofia.edu.pe', '987654303', '2026-03-04', 'Av. Floral 123, Puno', '4to de Secundaria', 'Sr. Delgado Rojas', '912345603', '2007-04-04', 'masculino', '4-sec', 'A', 'Puno', 'Juliaca', 'tutor.mateo.delgado@familia.pe', 'Av. Floral 123, Puno', '1979-08-12'),
('S008', 'Luciana Espinoza', 'Luciana', 'Espinoza', 'https://placehold.co/100x100.png', 'luciana.espinoza@estudiantes.sofia.edu.pe', '987654304', '2026-03-05', 'Jr. Arequipa 124, Puno', '5to de Secundaria', 'Sra. Espinoza Mamani', '912345604', '2006-05-05', 'femenino', '5-sec', 'B', 'Puno', 'Puno', 'tutor.luciana.espinoza@familia.pe', 'Jr. Arequipa 124, Puno', '1980-09-13'),
('S009', 'Sebastian Fuentes', 'Sebastian', 'Fuentes', 'https://placehold.co/100x100.png', 'sebastian.fuentes@estudiantes.sofia.edu.pe', '987654305', '2026-03-06', 'Jr. Lima 125, Puno', '1ro de Secundaria', 'Sr. Fuentes Quispe', '912345605', '2010-06-06', 'masculino', '1-sec', 'A', 'Puno', 'Puno', 'tutor.sebastian.fuentes@familia.pe', 'Jr. Lima 125, Puno', '1981-10-14'),
('S010', 'Renata Galvez', 'Renata', 'Galvez', 'https://placehold.co/100x100.png', 'renata.galvez@estudiantes.sofia.edu.pe', '987654306', '2026-03-07', 'Av. El Sol 126, Puno', '2do de Secundaria', 'Sra. Galvez Condori', '912345606', '2009-07-07', 'femenino', '2-sec', 'A', 'Puno', 'Juliaca', 'tutor.renata.galvez@familia.pe', 'Av. El Sol 126, Puno', '1982-11-15'),
('S011', 'Andre Huanca', 'Andre', 'Huanca', 'https://placehold.co/100x100.png', 'andre.huanca@estudiantes.sofia.edu.pe', '987654307', '2026-03-08', 'Jr. Puno 127, Puno', '3ro de Secundaria', 'Sr. Huanca Rojas', '912345607', '2008-08-08', 'masculino', '3-sec', 'B', 'Puno', 'Puno', 'tutor.andre.huanca@familia.pe', 'Jr. Puno 127, Puno', '1983-12-16'),
('S012', 'Fernanda Ibarra', 'Fernanda', 'Ibarra', 'https://placehold.co/100x100.png', 'fernanda.ibarra@estudiantes.sofia.edu.pe', '987654308', '2026-03-09', 'Av. Floral 128, Puno', '4to de Secundaria', 'Sra. Ibarra Mamani', '912345608', '2007-09-09', 'femenino', '4-sec', 'A', 'Puno', 'Puno', 'tutor.fernanda.ibarra@familia.pe', 'Av. Floral 128, Puno', '1984-01-17'),
('S013', 'Nicolas Jara', 'Nicolas', 'Jara', 'https://placehold.co/100x100.png', 'nicolas.jara@estudiantes.sofia.edu.pe', '987654309', '2026-03-10', 'Jr. Arequipa 129, Puno', '5to de Secundaria', 'Sr. Jara Quispe', '912345609', '2006-10-10', 'masculino', '5-sec', 'B', 'Puno', 'Juliaca', 'tutor.nicolas.jara@familia.pe', 'Jr. Arequipa 129, Puno', '1985-02-18'),
('S014', 'Alessandra Loayza', 'Alessandra', 'Loayza', 'https://placehold.co/100x100.png', 'alessandra.loayza@estudiantes.sofia.edu.pe', '987654310', '2026-03-11', 'Jr. Lima 130, Puno', '1ro de Secundaria', 'Sra. Loayza Condori', '912345610', '2010-11-11', 'femenino', '1-sec', 'A', 'Puno', 'Puno', 'tutor.alessandra.loayza@familia.pe', 'Jr. Lima 130, Puno', '1986-03-19'),
('S015', 'Bruno Mendoza', 'Bruno', 'Mendoza', 'https://placehold.co/100x100.png', 'bruno.mendoza@estudiantes.sofia.edu.pe', '987654311', '2026-03-12', 'Av. El Sol 131, Puno', '2do de Secundaria', 'Sr. Mendoza Rojas', '912345611', '2009-12-12', 'masculino', '2-sec', 'A', 'Puno', 'Puno', 'tutor.bruno.mendoza@familia.pe', 'Av. El Sol 131, Puno', '1987-04-20'),
('S016', 'Daniela Nina', 'Daniela', 'Nina', 'https://placehold.co/100x100.png', 'daniela.nina@estudiantes.sofia.edu.pe', '987654312', '2026-03-13', 'Jr. Puno 132, Puno', '3ro de Secundaria', 'Sra. Nina Mamani', '912345612', '2008-01-13', 'femenino', '3-sec', 'B', 'Puno', 'Juliaca', 'tutor.daniela.nina@familia.pe', 'Jr. Puno 132, Puno', '1988-05-21'),
('S017', 'Thiago Ortega', 'Thiago', 'Ortega', 'https://placehold.co/100x100.png', 'thiago.ortega@estudiantes.sofia.edu.pe', '987654313', '2026-03-14', 'Av. Floral 133, Puno', '4to de Secundaria', 'Sr. Ortega Quispe', '912345613', '2007-02-14', 'masculino', '4-sec', 'A', 'Puno', 'Puno', 'tutor.thiago.ortega@familia.pe', 'Av. Floral 133, Puno', '1989-06-22'),
('S018', 'Ximena Paredes', 'Ximena', 'Paredes', 'https://placehold.co/100x100.png', 'ximena.paredes@estudiantes.sofia.edu.pe', '987654314', '2026-03-15', 'Jr. Arequipa 134, Puno', '5to de Secundaria', 'Sra. Paredes Condori', '912345614', '2006-03-15', 'femenino', '5-sec', 'B', 'Puno', 'Puno', 'tutor.ximena.paredes@familia.pe', 'Jr. Arequipa 134, Puno', '1990-07-23'),
('S019', 'Gabriel Quenta', 'Gabriel', 'Quenta', 'https://placehold.co/100x100.png', 'gabriel.quenta@estudiantes.sofia.edu.pe', '987654315', '2026-03-16', 'Jr. Lima 135, Puno', '1ro de Secundaria', 'Sr. Quenta Rojas', '912345615', '2010-04-16', 'masculino', '1-sec', 'A', 'Puno', 'Juliaca', 'tutor.gabriel.quenta@familia.pe', 'Jr. Lima 135, Puno', '1991-08-24'),
('S020', 'Mariana Ramos', 'Mariana', 'Ramos', 'https://placehold.co/100x100.png', 'mariana.ramos@estudiantes.sofia.edu.pe', '987654316', '2026-03-17', 'Av. El Sol 136, Puno', '2do de Secundaria', 'Sra. Ramos Mamani', '912345616', '2009-05-17', 'femenino', '2-sec', 'A', 'Puno', 'Puno', 'tutor.mariana.ramos@familia.pe', 'Av. El Sol 136, Puno', '1976-09-25'),
('S021', 'Rodrigo Sucari', 'Rodrigo', 'Sucari', 'https://placehold.co/100x100.png', 'rodrigo.sucari@estudiantes.sofia.edu.pe', '987654317', '2026-03-18', 'Jr. Puno 137, Puno', '3ro de Secundaria', 'Sr. Sucari Quispe', '912345617', '2008-06-18', 'masculino', '3-sec', 'B', 'Puno', 'Puno', 'tutor.rodrigo.sucari@familia.pe', 'Jr. Puno 137, Puno', '1977-10-01'),
('S022', 'Catalina Torres', 'Catalina', 'Torres', 'https://placehold.co/100x100.png', 'catalina.torres@estudiantes.sofia.edu.pe', '987654318', '2026-03-19', 'Av. Floral 138, Puno', '4to de Secundaria', 'Sra. Torres Condori', '912345618', '2007-07-19', 'femenino', '4-sec', 'A', 'Puno', 'Juliaca', 'tutor.catalina.torres@familia.pe', 'Av. Floral 138, Puno', '1978-11-02'),
('S023', 'Emilio Ugarte', 'Emilio', 'Ugarte', 'https://placehold.co/100x100.png', 'emilio.ugarte@estudiantes.sofia.edu.pe', '987654319', '2026-03-20', 'Jr. Arequipa 139, Puno', '5to de Secundaria', 'Sr. Ugarte Rojas', '912345619', '2006-08-20', 'masculino', '5-sec', 'B', 'Puno', 'Puno', 'tutor.emilio.ugarte@familia.pe', 'Jr. Arequipa 139, Puno', '1979-12-03'),
('S024', 'Paula Valdez', 'Paula', 'Valdez', 'https://placehold.co/100x100.png', 'paula.valdez@estudiantes.sofia.edu.pe', '987654320', '2026-03-01', 'Jr. Lima 140, Puno', '1ro de Secundaria', 'Sra. Valdez Mamani', '912345620', '2010-09-21', 'femenino', '1-sec', 'A', 'Puno', 'Puno', 'tutor.paula.valdez@familia.pe', 'Jr. Lima 140, Puno', '1980-01-04'),
('S025', 'Santiago Yucra', 'Santiago', 'Yucra', 'https://placehold.co/100x100.png', 'santiago.yucra@estudiantes.sofia.edu.pe', '987654321', '2026-03-02', 'Av. El Sol 141, Puno', '2do de Secundaria', 'Sr. Yucra Quispe', '912345621', '2009-10-22', 'masculino', '2-sec', 'A', 'Puno', 'Juliaca', 'tutor.santiago.yucra@familia.pe', 'Av. El Sol 141, Puno', '1981-02-05'),
('S026', 'Ariana Zevallos', 'Ariana', 'Zevallos', 'https://placehold.co/100x100.png', 'ariana.zevallos@estudiantes.sofia.edu.pe', '987654322', '2026-03-03', 'Jr. Puno 142, Puno', '3ro de Secundaria', 'Sra. Zevallos Condori', '912345622', '2008-11-23', 'femenino', '3-sec', 'B', 'Puno', 'Puno', 'tutor.ariana.zevallos@familia.pe', 'Jr. Puno 142, Puno', '1982-03-06'),
('S027', 'Fabian Aguilar', 'Fabian', 'Aguilar', 'https://placehold.co/100x100.png', 'fabian.aguilar@estudiantes.sofia.edu.pe', '987654323', '2026-03-04', 'Av. Floral 143, Puno', '4to de Secundaria', 'Sr. Aguilar Rojas', '912345623', '2007-12-24', 'masculino', '4-sec', 'A', 'Puno', 'Puno', 'tutor.fabian.aguilar@familia.pe', 'Av. Floral 143, Puno', '1983-04-07'),
('S028', 'Micaela Borda', 'Micaela', 'Borda', 'https://placehold.co/100x100.png', 'micaela.borda@estudiantes.sofia.edu.pe', '987654324', '2026-03-05', 'Jr. Arequipa 144, Puno', '5to de Secundaria', 'Sra. Borda Mamani', '912345624', '2006-01-25', 'femenino', '5-sec', 'B', 'Puno', 'Juliaca', 'tutor.micaela.borda@familia.pe', 'Jr. Arequipa 144, Puno', '1984-05-08'),
('S029', 'Ian Calderon', 'Ian', 'Calderon', 'https://placehold.co/100x100.png', 'ian.calderon@estudiantes.sofia.edu.pe', '987654325', '2026-03-06', 'Jr. Lima 145, Puno', '1ro de Secundaria', 'Sr. Calderon Quispe', '912345625', '2010-02-01', 'masculino', '1-sec', 'A', 'Puno', 'Puno', 'tutor.ian.calderon@familia.pe', 'Jr. Lima 145, Puno', '1985-06-09'),
('S030', 'Natalia Diaz', 'Natalia', 'Diaz', 'https://placehold.co/100x100.png', 'natalia.diaz@estudiantes.sofia.edu.pe', '987654326', '2026-03-07', 'Av. El Sol 146, Puno', '2do de Secundaria', 'Sra. Diaz Condori', '912345626', '2009-03-02', 'femenino', '2-sec', 'A', 'Puno', 'Puno', 'tutor.natalia.diaz@familia.pe', 'Av. El Sol 146, Puno', '1986-07-10'),
('S031', 'Leonardo Escobar', 'Leonardo', 'Escobar', 'https://placehold.co/100x100.png', 'leonardo.escobar@estudiantes.sofia.edu.pe', '987654327', '2026-03-08', 'Jr. Puno 147, Puno', '3ro de Secundaria', 'Sr. Escobar Rojas', '912345627', '2008-04-03', 'masculino', '3-sec', 'B', 'Puno', 'Juliaca', 'tutor.leonardo.escobar@familia.pe', 'Jr. Puno 147, Puno', '1987-08-11'),
('S032', 'Isabella Flores', 'Isabella', 'Flores', 'https://placehold.co/100x100.png', 'isabella.flores@estudiantes.sofia.edu.pe', '987654328', '2026-03-09', 'Av. Floral 148, Puno', '4to de Secundaria', 'Sra. Flores Mamani', '912345628', '2007-05-04', 'femenino', '4-sec', 'A', 'Puno', 'Puno', 'tutor.isabella.flores@familia.pe', 'Av. Floral 148, Puno', '1988-09-12'),
('S033', 'Adrian Gomez', 'Adrian', 'Gomez', 'https://placehold.co/100x100.png', 'adrian.gomez@estudiantes.sofia.edu.pe', '987654329', '2026-03-10', 'Jr. Arequipa 149, Puno', '5to de Secundaria', 'Sr. Gomez Quispe', '912345629', '2006-06-05', 'masculino', '5-sec', 'B', 'Puno', 'Puno', 'tutor.adrian.gomez@familia.pe', 'Jr. Arequipa 149, Puno', '1989-10-13'),
('S034', 'Kiara Herrera', 'Kiara', 'Herrera', 'https://placehold.co/100x100.png', 'kiara.herrera@estudiantes.sofia.edu.pe', '987654330', '2026-03-11', 'Jr. Lima 150, Puno', '1ro de Secundaria', 'Sra. Herrera Condori', '912345630', '2010-07-06', 'femenino', '1-sec', 'A', 'Puno', 'Juliaca', 'tutor.kiara.herrera@familia.pe', 'Jr. Lima 150, Puno', '1990-11-14'),
('S035', 'Piero Lazo', 'Piero', 'Lazo', 'https://placehold.co/100x100.png', 'piero.lazo@estudiantes.sofia.edu.pe', '987654331', '2026-03-12', 'Av. El Sol 151, Puno', '2do de Secundaria', 'Sr. Lazo Rojas', '912345631', '2009-08-07', 'masculino', '2-sec', 'A', 'Puno', 'Puno', 'tutor.piero.lazo@familia.pe', 'Av. El Sol 151, Puno', '1991-12-15');

-- estudiantes_cursos
INSERT IGNORE INTO `estudiantes_cursos` (`id_estudiante`, `id_curso`, `progreso`) VALUES
('S004', 'C005', 48),
('S005', 'C006', 55),
('S005', 'C010', 66),
('S005', 'C011', 77),
('S006', 'C002', 62),
('S006', 'C007', 73),
('S007', 'C003', 69),
('S007', 'C004', 80),
('S007', 'C008', 91),
('S008', 'C001', 76),
('S008', 'C009', 87),
('S008', 'C012', 49),
('S009', 'C005', 83),
('S010', 'C006', 90),
('S010', 'C010', 52),
('S010', 'C011', 63),
('S011', 'C002', 48),
('S011', 'C007', 59),
('S012', 'C003', 55),
('S012', 'C004', 66),
('S012', 'C008', 77),
('S013', 'C001', 62),
('S013', 'C009', 73),
('S013', 'C012', 84),
('S014', 'C005', 69),
('S015', 'C006', 76),
('S015', 'C010', 87),
('S015', 'C011', 49),
('S016', 'C002', 83),
('S016', 'C007', 94),
('S017', 'C003', 90),
('S017', 'C004', 52),
('S017', 'C008', 63),
('S018', 'C001', 48),
('S018', 'C009', 59),
('S018', 'C012', 70),
('S019', 'C005', 55),
('S020', 'C006', 62),
('S020', 'C010', 73),
('S020', 'C011', 84),
('S021', 'C002', 69),
('S021', 'C007', 80),
('S022', 'C003', 76),
('S022', 'C004', 87),
('S022', 'C008', 49),
('S023', 'C001', 83),
('S023', 'C009', 94),
('S023', 'C012', 56),
('S024', 'C005', 90),
('S025', 'C006', 48),
('S025', 'C010', 59),
('S025', 'C011', 70),
('S026', 'C002', 55),
('S026', 'C007', 66),
('S027', 'C003', 62),
('S027', 'C004', 73),
('S027', 'C008', 84),
('S028', 'C001', 69),
('S028', 'C009', 80),
('S028', 'C012', 91),
('S029', 'C005', 76),
('S030', 'C006', 83),
('S030', 'C010', 94),
('S030', 'C011', 56),
('S031', 'C002', 90),
('S031', 'C007', 52),
('S032', 'C003', 48),
('S032', 'C004', 59),
('S032', 'C008', 70),
('S033', 'C001', 55),
('S033', 'C009', 66),
('S033', 'C012', 77),
('S034', 'C005', 62),
('S035', 'C006', 69),
('S035', 'C010', 80),
('S035', 'C011', 91);

-- registros_asistencia
INSERT IGNORE INTO `registros_asistencia` (`id`, `id_estudiante`, `nombre_estudiante`, `id_curso`, `nombre_curso`, `fecha`, `estado`) VALUES
('A006', 'S004', 'Valeria Arias', 'C005', 'Comunicacion Integral', '2026-07-01', 'Presente'),
('A007', 'S004', 'Valeria Arias', 'C005', 'Comunicacion Integral', '2026-07-02', 'Presente'),
('A008', 'S004', 'Valeria Arias', 'C005', 'Comunicacion Integral', '2026-07-03', 'Tarde'),
('A009', 'S005', 'Diego Benavides', 'C006', 'Ciencia y Tecnologia', '2026-07-01', 'Ausente'),
('A010', 'S005', 'Diego Benavides', 'C006', 'Ciencia y Tecnologia', '2026-07-02', 'Justificado'),
('A011', 'S005', 'Diego Benavides', 'C006', 'Ciencia y Tecnologia', '2026-07-03', 'Presente'),
('A012', 'S005', 'Diego Benavides', 'C010', 'Arte y Cultura', '2026-07-01', 'Presente'),
('A013', 'S005', 'Diego Benavides', 'C010', 'Arte y Cultura', '2026-07-02', 'Presente'),
('A014', 'S005', 'Diego Benavides', 'C010', 'Arte y Cultura', '2026-07-03', 'Tarde'),
('A015', 'S005', 'Diego Benavides', 'C011', 'Razonamiento Matematico', '2026-07-01', 'Ausente'),
('A016', 'S005', 'Diego Benavides', 'C011', 'Razonamiento Matematico', '2026-07-02', 'Justificado'),
('A017', 'S005', 'Diego Benavides', 'C011', 'Razonamiento Matematico', '2026-07-03', 'Presente'),
('A018', 'S006', 'Camila Castillo', 'C002', 'Historia del Peru', '2026-07-01', 'Presente'),
('A019', 'S006', 'Camila Castillo', 'C002', 'Historia del Peru', '2026-07-02', 'Presente'),
('A020', 'S006', 'Camila Castillo', 'C002', 'Historia del Peru', '2026-07-03', 'Tarde'),
('A021', 'S006', 'Camila Castillo', 'C007', 'Ingles Intermedio', '2026-07-01', 'Ausente'),
('A022', 'S006', 'Camila Castillo', 'C007', 'Ingles Intermedio', '2026-07-02', 'Justificado'),
('A023', 'S006', 'Camila Castillo', 'C007', 'Ingles Intermedio', '2026-07-03', 'Presente'),
('A024', 'S007', 'Mateo Delgado', 'C003', 'Computacion Basica', '2026-07-01', 'Presente'),
('A025', 'S007', 'Mateo Delgado', 'C003', 'Computacion Basica', '2026-07-02', 'Presente'),
('A026', 'S007', 'Mateo Delgado', 'C003', 'Computacion Basica', '2026-07-03', 'Tarde'),
('A027', 'S007', 'Mateo Delgado', 'C004', 'Quimica General', '2026-07-01', 'Ausente'),
('A028', 'S007', 'Mateo Delgado', 'C004', 'Quimica General', '2026-07-02', 'Justificado'),
('A029', 'S007', 'Mateo Delgado', 'C004', 'Quimica General', '2026-07-03', 'Presente'),
('A030', 'S007', 'Mateo Delgado', 'C008', 'Educacion Fisica', '2026-07-01', 'Presente'),
('A031', 'S007', 'Mateo Delgado', 'C008', 'Educacion Fisica', '2026-07-02', 'Presente'),
('A032', 'S007', 'Mateo Delgado', 'C008', 'Educacion Fisica', '2026-07-03', 'Tarde'),
('A033', 'S008', 'Luciana Espinoza', 'C001', 'Algebra y Geometria', '2026-07-01', 'Ausente'),
('A034', 'S008', 'Luciana Espinoza', 'C001', 'Algebra y Geometria', '2026-07-02', 'Justificado'),
('A035', 'S008', 'Luciana Espinoza', 'C001', 'Algebra y Geometria', '2026-07-03', 'Presente'),
('A036', 'S008', 'Luciana Espinoza', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-01', 'Presente'),
('A037', 'S008', 'Luciana Espinoza', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-02', 'Presente'),
('A038', 'S008', 'Luciana Espinoza', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-03', 'Tarde'),
('A039', 'S008', 'Luciana Espinoza', 'C012', 'Historia Universal', '2026-07-01', 'Ausente'),
('A040', 'S008', 'Luciana Espinoza', 'C012', 'Historia Universal', '2026-07-02', 'Justificado'),
('A041', 'S008', 'Luciana Espinoza', 'C012', 'Historia Universal', '2026-07-03', 'Presente'),
('A042', 'S009', 'Sebastian Fuentes', 'C005', 'Comunicacion Integral', '2026-07-01', 'Presente'),
('A043', 'S009', 'Sebastian Fuentes', 'C005', 'Comunicacion Integral', '2026-07-02', 'Presente'),
('A044', 'S009', 'Sebastian Fuentes', 'C005', 'Comunicacion Integral', '2026-07-03', 'Tarde'),
('A045', 'S010', 'Renata Galvez', 'C006', 'Ciencia y Tecnologia', '2026-07-01', 'Justificado'),
('A046', 'S010', 'Renata Galvez', 'C006', 'Ciencia y Tecnologia', '2026-07-02', 'Presente'),
('A047', 'S010', 'Renata Galvez', 'C006', 'Ciencia y Tecnologia', '2026-07-03', 'Presente'),
('A048', 'S010', 'Renata Galvez', 'C010', 'Arte y Cultura', '2026-07-01', 'Presente'),
('A049', 'S010', 'Renata Galvez', 'C010', 'Arte y Cultura', '2026-07-02', 'Tarde'),
('A050', 'S010', 'Renata Galvez', 'C010', 'Arte y Cultura', '2026-07-03', 'Ausente'),
('A051', 'S010', 'Renata Galvez', 'C011', 'Razonamiento Matematico', '2026-07-01', 'Justificado'),
('A052', 'S010', 'Renata Galvez', 'C011', 'Razonamiento Matematico', '2026-07-02', 'Presente'),
('A053', 'S010', 'Renata Galvez', 'C011', 'Razonamiento Matematico', '2026-07-03', 'Presente'),
('A054', 'S011', 'Andre Huanca', 'C002', 'Historia del Peru', '2026-07-01', 'Presente'),
('A055', 'S011', 'Andre Huanca', 'C002', 'Historia del Peru', '2026-07-02', 'Tarde'),
('A056', 'S011', 'Andre Huanca', 'C002', 'Historia del Peru', '2026-07-03', 'Ausente'),
('A057', 'S011', 'Andre Huanca', 'C007', 'Ingles Intermedio', '2026-07-01', 'Justificado'),
('A058', 'S011', 'Andre Huanca', 'C007', 'Ingles Intermedio', '2026-07-02', 'Presente'),
('A059', 'S011', 'Andre Huanca', 'C007', 'Ingles Intermedio', '2026-07-03', 'Presente'),
('A060', 'S012', 'Fernanda Ibarra', 'C003', 'Computacion Basica', '2026-07-01', 'Presente'),
('A061', 'S012', 'Fernanda Ibarra', 'C003', 'Computacion Basica', '2026-07-02', 'Tarde'),
('A062', 'S012', 'Fernanda Ibarra', 'C003', 'Computacion Basica', '2026-07-03', 'Ausente'),
('A063', 'S012', 'Fernanda Ibarra', 'C004', 'Quimica General', '2026-07-01', 'Justificado'),
('A064', 'S012', 'Fernanda Ibarra', 'C004', 'Quimica General', '2026-07-02', 'Presente'),
('A065', 'S012', 'Fernanda Ibarra', 'C004', 'Quimica General', '2026-07-03', 'Presente'),
('A066', 'S012', 'Fernanda Ibarra', 'C008', 'Educacion Fisica', '2026-07-01', 'Presente'),
('A067', 'S012', 'Fernanda Ibarra', 'C008', 'Educacion Fisica', '2026-07-02', 'Tarde'),
('A068', 'S012', 'Fernanda Ibarra', 'C008', 'Educacion Fisica', '2026-07-03', 'Ausente'),
('A069', 'S013', 'Nicolas Jara', 'C001', 'Algebra y Geometria', '2026-07-01', 'Justificado'),
('A070', 'S013', 'Nicolas Jara', 'C001', 'Algebra y Geometria', '2026-07-02', 'Presente'),
('A071', 'S013', 'Nicolas Jara', 'C001', 'Algebra y Geometria', '2026-07-03', 'Presente'),
('A072', 'S013', 'Nicolas Jara', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-01', 'Presente'),
('A073', 'S013', 'Nicolas Jara', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-02', 'Tarde'),
('A074', 'S013', 'Nicolas Jara', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-03', 'Ausente'),
('A075', 'S013', 'Nicolas Jara', 'C012', 'Historia Universal', '2026-07-01', 'Justificado'),
('A076', 'S013', 'Nicolas Jara', 'C012', 'Historia Universal', '2026-07-02', 'Presente'),
('A077', 'S013', 'Nicolas Jara', 'C012', 'Historia Universal', '2026-07-03', 'Presente'),
('A078', 'S014', 'Alessandra Loayza', 'C005', 'Comunicacion Integral', '2026-07-01', 'Presente'),
('A079', 'S014', 'Alessandra Loayza', 'C005', 'Comunicacion Integral', '2026-07-02', 'Tarde'),
('A080', 'S014', 'Alessandra Loayza', 'C005', 'Comunicacion Integral', '2026-07-03', 'Ausente'),
('A081', 'S015', 'Bruno Mendoza', 'C006', 'Ciencia y Tecnologia', '2026-07-01', 'Justificado'),
('A082', 'S015', 'Bruno Mendoza', 'C006', 'Ciencia y Tecnologia', '2026-07-02', 'Presente'),
('A083', 'S015', 'Bruno Mendoza', 'C006', 'Ciencia y Tecnologia', '2026-07-03', 'Presente'),
('A084', 'S015', 'Bruno Mendoza', 'C010', 'Arte y Cultura', '2026-07-01', 'Presente'),
('A085', 'S015', 'Bruno Mendoza', 'C010', 'Arte y Cultura', '2026-07-02', 'Tarde'),
('A086', 'S015', 'Bruno Mendoza', 'C010', 'Arte y Cultura', '2026-07-03', 'Ausente'),
('A087', 'S015', 'Bruno Mendoza', 'C011', 'Razonamiento Matematico', '2026-07-01', 'Justificado'),
('A088', 'S015', 'Bruno Mendoza', 'C011', 'Razonamiento Matematico', '2026-07-02', 'Presente'),
('A089', 'S015', 'Bruno Mendoza', 'C011', 'Razonamiento Matematico', '2026-07-03', 'Presente'),
('A090', 'S016', 'Daniela Nina', 'C002', 'Historia del Peru', '2026-07-01', 'Presente'),
('A091', 'S016', 'Daniela Nina', 'C002', 'Historia del Peru', '2026-07-02', 'Tarde'),
('A092', 'S016', 'Daniela Nina', 'C002', 'Historia del Peru', '2026-07-03', 'Ausente'),
('A093', 'S016', 'Daniela Nina', 'C007', 'Ingles Intermedio', '2026-07-01', 'Justificado'),
('A094', 'S016', 'Daniela Nina', 'C007', 'Ingles Intermedio', '2026-07-02', 'Presente'),
('A095', 'S016', 'Daniela Nina', 'C007', 'Ingles Intermedio', '2026-07-03', 'Presente'),
('A096', 'S017', 'Thiago Ortega', 'C003', 'Computacion Basica', '2026-07-01', 'Presente'),
('A097', 'S017', 'Thiago Ortega', 'C003', 'Computacion Basica', '2026-07-02', 'Tarde'),
('A098', 'S017', 'Thiago Ortega', 'C003', 'Computacion Basica', '2026-07-03', 'Ausente'),
('A099', 'S017', 'Thiago Ortega', 'C004', 'Quimica General', '2026-07-01', 'Justificado'),
('A100', 'S017', 'Thiago Ortega', 'C004', 'Quimica General', '2026-07-02', 'Presente'),
('A101', 'S017', 'Thiago Ortega', 'C004', 'Quimica General', '2026-07-03', 'Presente'),
('A102', 'S017', 'Thiago Ortega', 'C008', 'Educacion Fisica', '2026-07-01', 'Presente'),
('A103', 'S017', 'Thiago Ortega', 'C008', 'Educacion Fisica', '2026-07-02', 'Tarde'),
('A104', 'S017', 'Thiago Ortega', 'C008', 'Educacion Fisica', '2026-07-03', 'Ausente'),
('A105', 'S018', 'Ximena Paredes', 'C001', 'Algebra y Geometria', '2026-07-01', 'Justificado'),
('A106', 'S018', 'Ximena Paredes', 'C001', 'Algebra y Geometria', '2026-07-02', 'Presente'),
('A107', 'S018', 'Ximena Paredes', 'C001', 'Algebra y Geometria', '2026-07-03', 'Presente'),
('A108', 'S018', 'Ximena Paredes', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-01', 'Presente'),
('A109', 'S018', 'Ximena Paredes', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-02', 'Tarde'),
('A110', 'S018', 'Ximena Paredes', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-03', 'Ausente'),
('A111', 'S018', 'Ximena Paredes', 'C012', 'Historia Universal', '2026-07-01', 'Justificado'),
('A112', 'S018', 'Ximena Paredes', 'C012', 'Historia Universal', '2026-07-02', 'Presente'),
('A113', 'S018', 'Ximena Paredes', 'C012', 'Historia Universal', '2026-07-03', 'Presente'),
('A114', 'S019', 'Gabriel Quenta', 'C005', 'Comunicacion Integral', '2026-07-01', 'Presente'),
('A115', 'S019', 'Gabriel Quenta', 'C005', 'Comunicacion Integral', '2026-07-02', 'Tarde'),
('A116', 'S019', 'Gabriel Quenta', 'C005', 'Comunicacion Integral', '2026-07-03', 'Ausente'),
('A117', 'S020', 'Mariana Ramos', 'C006', 'Ciencia y Tecnologia', '2026-07-01', 'Presente'),
('A118', 'S020', 'Mariana Ramos', 'C006', 'Ciencia y Tecnologia', '2026-07-02', 'Presente'),
('A119', 'S020', 'Mariana Ramos', 'C006', 'Ciencia y Tecnologia', '2026-07-03', 'Presente'),
('A120', 'S020', 'Mariana Ramos', 'C010', 'Arte y Cultura', '2026-07-01', 'Tarde'),
('A121', 'S020', 'Mariana Ramos', 'C010', 'Arte y Cultura', '2026-07-02', 'Ausente'),
('A122', 'S020', 'Mariana Ramos', 'C010', 'Arte y Cultura', '2026-07-03', 'Justificado'),
('A123', 'S020', 'Mariana Ramos', 'C011', 'Razonamiento Matematico', '2026-07-01', 'Presente'),
('A124', 'S020', 'Mariana Ramos', 'C011', 'Razonamiento Matematico', '2026-07-02', 'Presente'),
('A125', 'S020', 'Mariana Ramos', 'C011', 'Razonamiento Matematico', '2026-07-03', 'Presente'),
('A126', 'S021', 'Rodrigo Sucari', 'C002', 'Historia del Peru', '2026-07-01', 'Tarde'),
('A127', 'S021', 'Rodrigo Sucari', 'C002', 'Historia del Peru', '2026-07-02', 'Ausente'),
('A128', 'S021', 'Rodrigo Sucari', 'C002', 'Historia del Peru', '2026-07-03', 'Justificado'),
('A129', 'S021', 'Rodrigo Sucari', 'C007', 'Ingles Intermedio', '2026-07-01', 'Presente'),
('A130', 'S021', 'Rodrigo Sucari', 'C007', 'Ingles Intermedio', '2026-07-02', 'Presente'),
('A131', 'S021', 'Rodrigo Sucari', 'C007', 'Ingles Intermedio', '2026-07-03', 'Presente'),
('A132', 'S022', 'Catalina Torres', 'C003', 'Computacion Basica', '2026-07-01', 'Tarde'),
('A133', 'S022', 'Catalina Torres', 'C003', 'Computacion Basica', '2026-07-02', 'Ausente'),
('A134', 'S022', 'Catalina Torres', 'C003', 'Computacion Basica', '2026-07-03', 'Justificado'),
('A135', 'S022', 'Catalina Torres', 'C004', 'Quimica General', '2026-07-01', 'Presente'),
('A136', 'S022', 'Catalina Torres', 'C004', 'Quimica General', '2026-07-02', 'Presente'),
('A137', 'S022', 'Catalina Torres', 'C004', 'Quimica General', '2026-07-03', 'Presente'),
('A138', 'S022', 'Catalina Torres', 'C008', 'Educacion Fisica', '2026-07-01', 'Tarde'),
('A139', 'S022', 'Catalina Torres', 'C008', 'Educacion Fisica', '2026-07-02', 'Ausente'),
('A140', 'S022', 'Catalina Torres', 'C008', 'Educacion Fisica', '2026-07-03', 'Justificado'),
('A141', 'S023', 'Emilio Ugarte', 'C001', 'Algebra y Geometria', '2026-07-01', 'Presente'),
('A142', 'S023', 'Emilio Ugarte', 'C001', 'Algebra y Geometria', '2026-07-02', 'Presente'),
('A143', 'S023', 'Emilio Ugarte', 'C001', 'Algebra y Geometria', '2026-07-03', 'Presente'),
('A144', 'S023', 'Emilio Ugarte', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-01', 'Tarde'),
('A145', 'S023', 'Emilio Ugarte', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-02', 'Ausente'),
('A146', 'S023', 'Emilio Ugarte', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-03', 'Justificado'),
('A147', 'S023', 'Emilio Ugarte', 'C012', 'Historia Universal', '2026-07-01', 'Presente'),
('A148', 'S023', 'Emilio Ugarte', 'C012', 'Historia Universal', '2026-07-02', 'Presente'),
('A149', 'S023', 'Emilio Ugarte', 'C012', 'Historia Universal', '2026-07-03', 'Presente'),
('A150', 'S024', 'Paula Valdez', 'C005', 'Comunicacion Integral', '2026-07-01', 'Tarde'),
('A151', 'S024', 'Paula Valdez', 'C005', 'Comunicacion Integral', '2026-07-02', 'Ausente'),
('A152', 'S024', 'Paula Valdez', 'C005', 'Comunicacion Integral', '2026-07-03', 'Justificado'),
('A153', 'S025', 'Santiago Yucra', 'C006', 'Ciencia y Tecnologia', '2026-07-01', 'Presente'),
('A154', 'S025', 'Santiago Yucra', 'C006', 'Ciencia y Tecnologia', '2026-07-02', 'Presente'),
('A155', 'S025', 'Santiago Yucra', 'C006', 'Ciencia y Tecnologia', '2026-07-03', 'Presente'),
('A156', 'S025', 'Santiago Yucra', 'C010', 'Arte y Cultura', '2026-07-01', 'Tarde'),
('A157', 'S025', 'Santiago Yucra', 'C010', 'Arte y Cultura', '2026-07-02', 'Ausente'),
('A158', 'S025', 'Santiago Yucra', 'C010', 'Arte y Cultura', '2026-07-03', 'Justificado'),
('A159', 'S025', 'Santiago Yucra', 'C011', 'Razonamiento Matematico', '2026-07-01', 'Presente'),
('A160', 'S025', 'Santiago Yucra', 'C011', 'Razonamiento Matematico', '2026-07-02', 'Presente'),
('A161', 'S025', 'Santiago Yucra', 'C011', 'Razonamiento Matematico', '2026-07-03', 'Presente'),
('A162', 'S026', 'Ariana Zevallos', 'C002', 'Historia del Peru', '2026-07-01', 'Tarde'),
('A163', 'S026', 'Ariana Zevallos', 'C002', 'Historia del Peru', '2026-07-02', 'Ausente'),
('A164', 'S026', 'Ariana Zevallos', 'C002', 'Historia del Peru', '2026-07-03', 'Justificado'),
('A165', 'S026', 'Ariana Zevallos', 'C007', 'Ingles Intermedio', '2026-07-01', 'Presente'),
('A166', 'S026', 'Ariana Zevallos', 'C007', 'Ingles Intermedio', '2026-07-02', 'Presente'),
('A167', 'S026', 'Ariana Zevallos', 'C007', 'Ingles Intermedio', '2026-07-03', 'Presente'),
('A168', 'S027', 'Fabian Aguilar', 'C003', 'Computacion Basica', '2026-07-01', 'Tarde'),
('A169', 'S027', 'Fabian Aguilar', 'C003', 'Computacion Basica', '2026-07-02', 'Ausente'),
('A170', 'S027', 'Fabian Aguilar', 'C003', 'Computacion Basica', '2026-07-03', 'Justificado'),
('A171', 'S027', 'Fabian Aguilar', 'C004', 'Quimica General', '2026-07-01', 'Presente'),
('A172', 'S027', 'Fabian Aguilar', 'C004', 'Quimica General', '2026-07-02', 'Presente'),
('A173', 'S027', 'Fabian Aguilar', 'C004', 'Quimica General', '2026-07-03', 'Presente'),
('A174', 'S027', 'Fabian Aguilar', 'C008', 'Educacion Fisica', '2026-07-01', 'Tarde'),
('A175', 'S027', 'Fabian Aguilar', 'C008', 'Educacion Fisica', '2026-07-02', 'Ausente'),
('A176', 'S027', 'Fabian Aguilar', 'C008', 'Educacion Fisica', '2026-07-03', 'Justificado'),
('A177', 'S028', 'Micaela Borda', 'C001', 'Algebra y Geometria', '2026-07-01', 'Presente'),
('A178', 'S028', 'Micaela Borda', 'C001', 'Algebra y Geometria', '2026-07-02', 'Presente'),
('A179', 'S028', 'Micaela Borda', 'C001', 'Algebra y Geometria', '2026-07-03', 'Presente'),
('A180', 'S028', 'Micaela Borda', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-01', 'Tarde'),
('A181', 'S028', 'Micaela Borda', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-02', 'Ausente'),
('A182', 'S028', 'Micaela Borda', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-03', 'Justificado'),
('A183', 'S028', 'Micaela Borda', 'C012', 'Historia Universal', '2026-07-01', 'Presente'),
('A184', 'S028', 'Micaela Borda', 'C012', 'Historia Universal', '2026-07-02', 'Presente'),
('A185', 'S028', 'Micaela Borda', 'C012', 'Historia Universal', '2026-07-03', 'Presente'),
('A186', 'S029', 'Ian Calderon', 'C005', 'Comunicacion Integral', '2026-07-01', 'Tarde'),
('A187', 'S029', 'Ian Calderon', 'C005', 'Comunicacion Integral', '2026-07-02', 'Ausente'),
('A188', 'S029', 'Ian Calderon', 'C005', 'Comunicacion Integral', '2026-07-03', 'Justificado'),
('A189', 'S030', 'Natalia Diaz', 'C006', 'Ciencia y Tecnologia', '2026-07-01', 'Presente'),
('A190', 'S030', 'Natalia Diaz', 'C006', 'Ciencia y Tecnologia', '2026-07-02', 'Presente'),
('A191', 'S030', 'Natalia Diaz', 'C006', 'Ciencia y Tecnologia', '2026-07-03', 'Tarde'),
('A192', 'S030', 'Natalia Diaz', 'C010', 'Arte y Cultura', '2026-07-01', 'Ausente'),
('A193', 'S030', 'Natalia Diaz', 'C010', 'Arte y Cultura', '2026-07-02', 'Justificado'),
('A194', 'S030', 'Natalia Diaz', 'C010', 'Arte y Cultura', '2026-07-03', 'Presente'),
('A195', 'S030', 'Natalia Diaz', 'C011', 'Razonamiento Matematico', '2026-07-01', 'Presente'),
('A196', 'S030', 'Natalia Diaz', 'C011', 'Razonamiento Matematico', '2026-07-02', 'Presente'),
('A197', 'S030', 'Natalia Diaz', 'C011', 'Razonamiento Matematico', '2026-07-03', 'Tarde'),
('A198', 'S031', 'Leonardo Escobar', 'C002', 'Historia del Peru', '2026-07-01', 'Ausente'),
('A199', 'S031', 'Leonardo Escobar', 'C002', 'Historia del Peru', '2026-07-02', 'Justificado'),
('A200', 'S031', 'Leonardo Escobar', 'C002', 'Historia del Peru', '2026-07-03', 'Presente'),
('A201', 'S031', 'Leonardo Escobar', 'C007', 'Ingles Intermedio', '2026-07-01', 'Presente'),
('A202', 'S031', 'Leonardo Escobar', 'C007', 'Ingles Intermedio', '2026-07-02', 'Presente'),
('A203', 'S031', 'Leonardo Escobar', 'C007', 'Ingles Intermedio', '2026-07-03', 'Tarde'),
('A204', 'S032', 'Isabella Flores', 'C003', 'Computacion Basica', '2026-07-01', 'Ausente'),
('A205', 'S032', 'Isabella Flores', 'C003', 'Computacion Basica', '2026-07-02', 'Justificado'),
('A206', 'S032', 'Isabella Flores', 'C003', 'Computacion Basica', '2026-07-03', 'Presente'),
('A207', 'S032', 'Isabella Flores', 'C004', 'Quimica General', '2026-07-01', 'Presente'),
('A208', 'S032', 'Isabella Flores', 'C004', 'Quimica General', '2026-07-02', 'Presente'),
('A209', 'S032', 'Isabella Flores', 'C004', 'Quimica General', '2026-07-03', 'Tarde'),
('A210', 'S032', 'Isabella Flores', 'C008', 'Educacion Fisica', '2026-07-01', 'Ausente'),
('A211', 'S032', 'Isabella Flores', 'C008', 'Educacion Fisica', '2026-07-02', 'Justificado'),
('A212', 'S032', 'Isabella Flores', 'C008', 'Educacion Fisica', '2026-07-03', 'Presente'),
('A213', 'S033', 'Adrian Gomez', 'C001', 'Algebra y Geometria', '2026-07-01', 'Presente'),
('A214', 'S033', 'Adrian Gomez', 'C001', 'Algebra y Geometria', '2026-07-02', 'Presente'),
('A215', 'S033', 'Adrian Gomez', 'C001', 'Algebra y Geometria', '2026-07-03', 'Tarde'),
('A216', 'S033', 'Adrian Gomez', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-01', 'Ausente'),
('A217', 'S033', 'Adrian Gomez', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-02', 'Justificado'),
('A218', 'S033', 'Adrian Gomez', 'C009', 'Desarrollo Personal y Ciudadania', '2026-07-03', 'Presente'),
('A219', 'S033', 'Adrian Gomez', 'C012', 'Historia Universal', '2026-07-01', 'Presente'),
('A220', 'S033', 'Adrian Gomez', 'C012', 'Historia Universal', '2026-07-02', 'Presente'),
('A221', 'S033', 'Adrian Gomez', 'C012', 'Historia Universal', '2026-07-03', 'Tarde'),
('A222', 'S034', 'Kiara Herrera', 'C005', 'Comunicacion Integral', '2026-07-01', 'Ausente'),
('A223', 'S034', 'Kiara Herrera', 'C005', 'Comunicacion Integral', '2026-07-02', 'Justificado'),
('A224', 'S034', 'Kiara Herrera', 'C005', 'Comunicacion Integral', '2026-07-03', 'Presente'),
('A225', 'S035', 'Piero Lazo', 'C006', 'Ciencia y Tecnologia', '2026-07-01', 'Presente'),
('A226', 'S035', 'Piero Lazo', 'C006', 'Ciencia y Tecnologia', '2026-07-02', 'Presente'),
('A227', 'S035', 'Piero Lazo', 'C006', 'Ciencia y Tecnologia', '2026-07-03', 'Tarde'),
('A228', 'S035', 'Piero Lazo', 'C010', 'Arte y Cultura', '2026-07-01', 'Ausente'),
('A229', 'S035', 'Piero Lazo', 'C010', 'Arte y Cultura', '2026-07-02', 'Justificado'),
('A230', 'S035', 'Piero Lazo', 'C010', 'Arte y Cultura', '2026-07-03', 'Presente'),
('A231', 'S035', 'Piero Lazo', 'C011', 'Razonamiento Matematico', '2026-07-01', 'Presente'),
('A232', 'S035', 'Piero Lazo', 'C011', 'Razonamiento Matematico', '2026-07-02', 'Presente'),
('A233', 'S035', 'Piero Lazo', 'C011', 'Razonamiento Matematico', '2026-07-03', 'Tarde');

-- notas_bimestre
INSERT IGNORE INTO `notas_bimestre` (`id`, `id_estudiante`, `bimestre`, `promedio`) VALUES
(3, 'S004', 1, '17.00'),
(4, 'S004', 2, '11.00'),
(5, 'S005', 1, '16.00'),
(6, 'S005', 2, '13.00'),
(7, 'S006', 1, '18.00'),
(8, 'S006', 2, '12.00'),
(9, 'S007', 1, '16.00'),
(10, 'S007', 2, '13.00'),
(11, 'S008', 1, '16.00'),
(12, 'S008', 2, '13.00'),
(13, 'S009', 1, '17.00'),
(14, 'S009', 2, '11.00'),
(15, 'S010', 1, '14.00'),
(16, 'S010', 2, '14.00'),
(17, 'S011', 1, '14.50'),
(18, 'S011', 2, '13.00'),
(19, 'S012', 1, '14.00'),
(20, 'S012', 2, '14.00'),
(21, 'S013', 1, '14.00'),
(22, 'S013', 2, '14.00'),
(23, 'S014', 1, '18.00'),
(24, 'S014', 2, '12.00'),
(25, 'S015', 1, '14.00'),
(26, 'S015', 2, '14.00'),
(27, 'S016', 1, '14.50'),
(28, 'S016', 2, '13.00'),
(29, 'S017', 1, '14.00'),
(30, 'S017', 2, '14.00'),
(31, 'S018', 1, '14.00'),
(32, 'S018', 2, '14.00'),
(33, 'S019', 1, '18.00'),
(34, 'S019', 2, '12.00'),
(35, 'S020', 1, '15.00'),
(36, 'S020', 2, '15.00'),
(37, 'S021', 1, '15.50'),
(38, 'S021', 2, '14.00'),
(39, 'S022', 1, '15.00'),
(40, 'S022', 2, '15.00'),
(41, 'S023', 1, '15.00'),
(42, 'S023', 2, '15.00'),
(43, 'S024', 1, '19.00'),
(44, 'S024', 2, '13.00'),
(45, 'S025', 1, '15.00'),
(46, 'S025', 2, '15.00'),
(47, 'S026', 1, '15.50'),
(48, 'S026', 2, '14.00'),
(49, 'S027', 1, '15.00'),
(50, 'S027', 2, '15.00'),
(51, 'S028', 1, '15.00'),
(52, 'S028', 2, '15.00'),
(53, 'S029', 1, '19.00'),
(54, 'S029', 2, '13.00'),
(55, 'S030', 1, '13.00'),
(56, 'S030', 2, '16.00'),
(57, 'S031', 1, '12.00'),
(58, 'S031', 2, '15.00'),
(59, 'S032', 1, '13.00'),
(60, 'S032', 2, '16.00'),
(61, 'S033', 1, '13.00'),
(62, 'S033', 2, '16.00'),
(63, 'S034', 1, '11.00'),
(64, 'S034', 2, '14.00'),
(65, 'S035', 1, '13.00'),
(66, 'S035', 2, '16.00');

-- entradas_notas
INSERT IGNORE INTO `entradas_notas` (`id`, `id_nota_bimestre`, `nombre_curso`, `codigo_curso`, `nota_final`) VALUES
(8, 3, 'Comunicacion Integral', 'COM101', 17),
(9, 4, 'Comunicacion Integral', 'COM101', 11),
(10, 5, 'Ciencia y Tecnologia', 'CTA201', 17),
(11, 5, 'Arte y Cultura', 'ART202', 19),
(12, 5, 'Razonamiento Matematico', 'MAT201', 12),
(13, 6, 'Ciencia y Tecnologia', 'CTA201', 11),
(14, 6, 'Arte y Cultura', 'ART202', 13),
(15, 6, 'Razonamiento Matematico', 'MAT201', 15),
(16, 7, 'Historia del Peru', 'HIS301', 17),
(17, 7, 'Ingles Intermedio', 'ING302', 19),
(18, 8, 'Historia del Peru', 'HIS301', 11),
(19, 8, 'Ingles Intermedio', 'ING302', 13),
(20, 9, 'Computacion Basica', 'CS401', 17),
(21, 9, 'Quimica General', 'QUM401', 19),
(22, 9, 'Educacion Fisica', 'EDF401', 12),
(23, 10, 'Computacion Basica', 'CS401', 11),
(24, 10, 'Quimica General', 'QUM401', 13),
(25, 10, 'Educacion Fisica', 'EDF401', 15),
(26, 11, 'Algebra y Geometria', 'MAT501', 17),
(27, 11, 'Desarrollo Personal y Ciudadania', 'DPCC501', 19),
(28, 11, 'Historia Universal', 'HIS501', 12),
(29, 12, 'Algebra y Geometria', 'MAT501', 11),
(30, 12, 'Desarrollo Personal y Ciudadania', 'DPCC501', 13),
(31, 12, 'Historia Universal', 'HIS501', 15),
(32, 13, 'Comunicacion Integral', 'COM101', 17),
(33, 14, 'Comunicacion Integral', 'COM101', 11),
(34, 15, 'Ciencia y Tecnologia', 'CTA201', 18),
(35, 15, 'Arte y Cultura', 'ART202', 11),
(36, 15, 'Razonamiento Matematico', 'MAT201', 13),
(37, 16, 'Ciencia y Tecnologia', 'CTA201', 12),
(38, 16, 'Arte y Cultura', 'ART202', 14),
(39, 16, 'Razonamiento Matematico', 'MAT201', 16),
(40, 17, 'Historia del Peru', 'HIS301', 18),
(41, 17, 'Ingles Intermedio', 'ING302', 11),
(42, 18, 'Historia del Peru', 'HIS301', 12),
(43, 18, 'Ingles Intermedio', 'ING302', 14),
(44, 19, 'Computacion Basica', 'CS401', 18),
(45, 19, 'Quimica General', 'QUM401', 11),
(46, 19, 'Educacion Fisica', 'EDF401', 13),
(47, 20, 'Computacion Basica', 'CS401', 12),
(48, 20, 'Quimica General', 'QUM401', 14),
(49, 20, 'Educacion Fisica', 'EDF401', 16),
(50, 21, 'Algebra y Geometria', 'MAT501', 18),
(51, 21, 'Desarrollo Personal y Ciudadania', 'DPCC501', 11),
(52, 21, 'Historia Universal', 'HIS501', 13),
(53, 22, 'Algebra y Geometria', 'MAT501', 12),
(54, 22, 'Desarrollo Personal y Ciudadania', 'DPCC501', 14),
(55, 22, 'Historia Universal', 'HIS501', 16),
(56, 23, 'Comunicacion Integral', 'COM101', 18),
(57, 24, 'Comunicacion Integral', 'COM101', 12),
(58, 25, 'Ciencia y Tecnologia', 'CTA201', 18),
(59, 25, 'Arte y Cultura', 'ART202', 11),
(60, 25, 'Razonamiento Matematico', 'MAT201', 13),
(61, 26, 'Ciencia y Tecnologia', 'CTA201', 12),
(62, 26, 'Arte y Cultura', 'ART202', 14),
(63, 26, 'Razonamiento Matematico', 'MAT201', 16),
(64, 27, 'Historia del Peru', 'HIS301', 18),
(65, 27, 'Ingles Intermedio', 'ING302', 11),
(66, 28, 'Historia del Peru', 'HIS301', 12),
(67, 28, 'Ingles Intermedio', 'ING302', 14),
(68, 29, 'Computacion Basica', 'CS401', 18),
(69, 29, 'Quimica General', 'QUM401', 11),
(70, 29, 'Educacion Fisica', 'EDF401', 13),
(71, 30, 'Computacion Basica', 'CS401', 12),
(72, 30, 'Quimica General', 'QUM401', 14),
(73, 30, 'Educacion Fisica', 'EDF401', 16),
(74, 31, 'Algebra y Geometria', 'MAT501', 18),
(75, 31, 'Desarrollo Personal y Ciudadania', 'DPCC501', 11),
(76, 31, 'Historia Universal', 'HIS501', 13),
(77, 32, 'Algebra y Geometria', 'MAT501', 12),
(78, 32, 'Desarrollo Personal y Ciudadania', 'DPCC501', 14),
(79, 32, 'Historia Universal', 'HIS501', 16),
(80, 33, 'Comunicacion Integral', 'COM101', 18),
(81, 34, 'Comunicacion Integral', 'COM101', 12),
(82, 35, 'Ciencia y Tecnologia', 'CTA201', 19),
(83, 35, 'Arte y Cultura', 'ART202', 12),
(84, 35, 'Razonamiento Matematico', 'MAT201', 14),
(85, 36, 'Ciencia y Tecnologia', 'CTA201', 13),
(86, 36, 'Arte y Cultura', 'ART202', 15),
(87, 36, 'Razonamiento Matematico', 'MAT201', 17),
(88, 37, 'Historia del Peru', 'HIS301', 19),
(89, 37, 'Ingles Intermedio', 'ING302', 12),
(90, 38, 'Historia del Peru', 'HIS301', 13),
(91, 38, 'Ingles Intermedio', 'ING302', 15),
(92, 39, 'Computacion Basica', 'CS401', 19),
(93, 39, 'Quimica General', 'QUM401', 12),
(94, 39, 'Educacion Fisica', 'EDF401', 14),
(95, 40, 'Computacion Basica', 'CS401', 13),
(96, 40, 'Quimica General', 'QUM401', 15),
(97, 40, 'Educacion Fisica', 'EDF401', 17),
(98, 41, 'Algebra y Geometria', 'MAT501', 19),
(99, 41, 'Desarrollo Personal y Ciudadania', 'DPCC501', 12),
(100, 41, 'Historia Universal', 'HIS501', 14),
(101, 42, 'Algebra y Geometria', 'MAT501', 13),
(102, 42, 'Desarrollo Personal y Ciudadania', 'DPCC501', 15),
(103, 42, 'Historia Universal', 'HIS501', 17),
(104, 43, 'Comunicacion Integral', 'COM101', 19),
(105, 44, 'Comunicacion Integral', 'COM101', 13),
(106, 45, 'Ciencia y Tecnologia', 'CTA201', 19),
(107, 45, 'Arte y Cultura', 'ART202', 12),
(108, 45, 'Razonamiento Matematico', 'MAT201', 14),
(109, 46, 'Ciencia y Tecnologia', 'CTA201', 13),
(110, 46, 'Arte y Cultura', 'ART202', 15),
(111, 46, 'Razonamiento Matematico', 'MAT201', 17),
(112, 47, 'Historia del Peru', 'HIS301', 19),
(113, 47, 'Ingles Intermedio', 'ING302', 12),
(114, 48, 'Historia del Peru', 'HIS301', 13),
(115, 48, 'Ingles Intermedio', 'ING302', 15),
(116, 49, 'Computacion Basica', 'CS401', 19),
(117, 49, 'Quimica General', 'QUM401', 12),
(118, 49, 'Educacion Fisica', 'EDF401', 14),
(119, 50, 'Computacion Basica', 'CS401', 13),
(120, 50, 'Quimica General', 'QUM401', 15),
(121, 50, 'Educacion Fisica', 'EDF401', 17),
(122, 51, 'Algebra y Geometria', 'MAT501', 19),
(123, 51, 'Desarrollo Personal y Ciudadania', 'DPCC501', 12),
(124, 51, 'Historia Universal', 'HIS501', 14),
(125, 52, 'Algebra y Geometria', 'MAT501', 13),
(126, 52, 'Desarrollo Personal y Ciudadania', 'DPCC501', 15),
(127, 52, 'Historia Universal', 'HIS501', 17),
(128, 53, 'Comunicacion Integral', 'COM101', 19),
(129, 54, 'Comunicacion Integral', 'COM101', 13),
(130, 55, 'Ciencia y Tecnologia', 'CTA201', 11),
(131, 55, 'Arte y Cultura', 'ART202', 13),
(132, 55, 'Razonamiento Matematico', 'MAT201', 15),
(133, 56, 'Ciencia y Tecnologia', 'CTA201', 14),
(134, 56, 'Arte y Cultura', 'ART202', 16),
(135, 56, 'Razonamiento Matematico', 'MAT201', 18),
(136, 57, 'Historia del Peru', 'HIS301', 11),
(137, 57, 'Ingles Intermedio', 'ING302', 13),
(138, 58, 'Historia del Peru', 'HIS301', 14),
(139, 58, 'Ingles Intermedio', 'ING302', 16),
(140, 59, 'Computacion Basica', 'CS401', 11),
(141, 59, 'Quimica General', 'QUM401', 13),
(142, 59, 'Educacion Fisica', 'EDF401', 15),
(143, 60, 'Computacion Basica', 'CS401', 14),
(144, 60, 'Quimica General', 'QUM401', 16),
(145, 60, 'Educacion Fisica', 'EDF401', 18),
(146, 61, 'Algebra y Geometria', 'MAT501', 11),
(147, 61, 'Desarrollo Personal y Ciudadania', 'DPCC501', 13),
(148, 61, 'Historia Universal', 'HIS501', 15),
(149, 62, 'Algebra y Geometria', 'MAT501', 14),
(150, 62, 'Desarrollo Personal y Ciudadania', 'DPCC501', 16),
(151, 62, 'Historia Universal', 'HIS501', 18),
(152, 63, 'Comunicacion Integral', 'COM101', 11),
(153, 64, 'Comunicacion Integral', 'COM101', 14),
(154, 65, 'Ciencia y Tecnologia', 'CTA201', 11),
(155, 65, 'Arte y Cultura', 'ART202', 13),
(156, 65, 'Razonamiento Matematico', 'MAT201', 15),
(157, 66, 'Ciencia y Tecnologia', 'CTA201', 14),
(158, 66, 'Arte y Cultura', 'ART202', 16),
(159, 66, 'Razonamiento Matematico', 'MAT201', 18);

-- reportes_notas
INSERT IGNORE INTO `reportes_notas` (`id`, `nombre_clase`) VALUES
(4, '1ro de Secundaria A'),
(5, '2do de Secundaria A/B'),
(6, '3ro de Secundaria B'),
(7, '4to de Secundaria A'),
(8, '5to de Secundaria B');

-- materias_reportes_notas
INSERT IGNORE INTO `materias_reportes_notas` (`id`, `id_reporte_notas`, `materia`) VALUES
(10, 4, 'Comunicacion Integral'),
(11, 4, 'Razonamiento Verbal'),
(12, 5, 'Ciencia y Tecnologia'),
(13, 5, 'Arte y Cultura'),
(14, 5, 'Razonamiento Matematico'),
(15, 6, 'Historia del Peru'),
(16, 6, 'Ingles Intermedio'),
(17, 7, 'Computacion Basica'),
(18, 7, 'Quimica General'),
(19, 7, 'Educacion Fisica'),
(20, 8, 'Algebra y Geometria'),
(21, 8, 'Desarrollo Personal y Ciudadania'),
(22, 8, 'Historia Universal');

-- puntuaciones_notas
INSERT IGNORE INTO `puntuaciones_notas` (`id`, `id_reporte_notas`, `id_estudiante`, `nombre_estudiante`) VALUES
(10, 4, 'S004', 'Valeria Arias'),
(11, 5, 'S005', 'Diego Benavides'),
(12, 6, 'S006', 'Camila Castillo'),
(13, 7, 'S007', 'Mateo Delgado'),
(14, 8, 'S008', 'Luciana Espinoza'),
(15, 4, 'S009', 'Sebastian Fuentes'),
(16, 5, 'S010', 'Renata Galvez'),
(17, 6, 'S011', 'Andre Huanca'),
(18, 7, 'S012', 'Fernanda Ibarra'),
(19, 8, 'S013', 'Nicolas Jara'),
(20, 4, 'S014', 'Alessandra Loayza'),
(21, 5, 'S015', 'Bruno Mendoza'),
(22, 6, 'S016', 'Daniela Nina'),
(23, 7, 'S017', 'Thiago Ortega'),
(24, 8, 'S018', 'Ximena Paredes'),
(25, 4, 'S019', 'Gabriel Quenta'),
(26, 5, 'S020', 'Mariana Ramos'),
(27, 6, 'S021', 'Rodrigo Sucari'),
(28, 7, 'S022', 'Catalina Torres'),
(29, 8, 'S023', 'Emilio Ugarte');

-- valores_puntuaciones_notas
INSERT IGNORE INTO `valores_puntuaciones_notas` (`id`, `id_puntuacion_nota`, `id_materia`, `puntuacion`) VALUES
(28, 10, 10, 17),
(29, 10, 11, 18),
(30, 11, 12, 19),
(31, 11, 13, 12),
(32, 11, 14, 13),
(33, 12, 15, 14),
(34, 12, 16, 15),
(35, 13, 17, 16),
(36, 13, 18, 17),
(37, 13, 19, 18),
(38, 14, 20, 19),
(39, 14, 21, 12),
(40, 14, 22, 13),
(41, 15, 10, 14),
(42, 15, 11, 15),
(43, 16, 12, 17),
(44, 16, 13, 18),
(45, 16, 14, 19),
(46, 17, 15, 12),
(47, 17, 16, 13),
(48, 18, 17, 14),
(49, 18, 18, 15),
(50, 18, 19, 16),
(51, 19, 20, 17),
(52, 19, 21, 18),
(53, 19, 22, 19),
(54, 20, 10, 12),
(55, 20, 11, 13),
(56, 21, 12, 14),
(57, 21, 13, 15),
(58, 21, 14, 16),
(59, 22, 15, 17),
(60, 22, 16, 18),
(61, 23, 17, 19),
(62, 23, 18, 12),
(63, 23, 19, 13),
(64, 24, 20, 14),
(65, 24, 21, 15),
(66, 24, 22, 16),
(67, 25, 10, 17),
(68, 25, 11, 18),
(69, 26, 12, 12),
(70, 26, 13, 13),
(71, 26, 14, 14),
(72, 27, 15, 15),
(73, 27, 16, 16),
(74, 28, 17, 17),
(75, 28, 18, 18),
(76, 28, 19, 19),
(77, 29, 20, 12),
(78, 29, 21, 13),
(79, 29, 22, 14);

-- tareas
INSERT IGNORE INTO `tareas` (`id`, `id_curso`, `titulo`, `descripcion`, `fecha_entrega`, `estado`, `nota`, `archivo_entregado`, `retroalimentacion`) VALUES
('AS004', 'C005', 'Ficha de lectura: cuento regional', 'Leer el texto asignado y responder preguntas de comprension.', '2026-07-18', 'Pendiente', NULL, NULL, NULL),
('AS005', 'C006', 'Informe de experimento sobre densidad', 'Presentar procedimiento, resultados y conclusiones.', '2026-07-20', 'Entregado', NULL, 'informe_densidad.pdf', NULL),
('AS006', 'C007', 'Speaking practice: daily routines', 'Grabar un audio de dos minutos describiendo rutinas diarias.', '2026-07-19', 'Calificado', 17, 'daily_routines.mp3', 'Buena pronunciacion; reforzar conectores.'),
('AS007', 'C008', 'Registro de actividad fisica semanal', 'Completar tabla de calentamiento, resistencia y estiramiento.', '2026-07-22', 'Pendiente', NULL, NULL, NULL),
('AS008', 'C009', 'Proyecto de vida personal', 'Elaborar una linea de tiempo con metas academicas y familiares.', '2026-07-25', 'Entregado', NULL, 'proyecto_vida.docx', NULL),
('AS009', 'C010', 'Muestra de arte local', 'Crear una pieza inspirada en manifestaciones artisticas puneñas.', '2026-07-24', 'Pendiente', NULL, NULL, NULL),
('AS010', 'C011', 'Problemas de proporcionalidad', 'Resolver ejercicios 1 al 20 de la separata.', '2026-07-21', 'Calificado', 16, 'proporcionalidad.pdf', 'Buen proceso; revisar unidades.'),
('AS011', 'C012', 'Linea de tiempo: Edad Moderna', 'Construir una linea de tiempo con cinco procesos clave.', '2026-07-26', 'Pendiente', NULL, NULL, NULL),
('AS012', 'C003', 'Presentacion sobre seguridad digital', 'Preparar 8 diapositivas con recomendaciones para estudiantes.', '2026-07-28', 'Entregado', NULL, 'seguridad_digital.pptx', NULL),
('AS013', 'C004', 'Practica de nomenclatura quimica', 'Resolver la hoja de aplicacion de oxidos y sales.', '2026-07-27', 'Calificado', 15, 'nomenclatura.pdf', 'Mejorar balanceo en ejercicios finales.');

-- anuncios_cursos
INSERT IGNORE INTO `anuncios_cursos` (`id`, `id_curso`, `titulo`, `contenido`, `fecha`) VALUES
('CA004', 'C005', 'Debate evaluado', 'El viernes se realizara un debate por equipos sobre el texto trabajado en clase.', '2026-07-15'),
('CA005', 'C006', 'Traer materiales de laboratorio', 'Para la practica se requiere vaso medidor, guantes y cuaderno de campo.', '2026-07-14'),
('CA006', 'C007', 'Practica oral grupal', 'Los equipos deben preparar dialogos de atencion al cliente para la siguiente sesion.', '2026-07-16'),
('CA007', 'C009', 'Entrega de avance', 'Subir el primer avance del proyecto de vida hasta el domingo.', '2026-07-17'),
('CA008', 'C012', 'Material complementario', 'Ya esta disponible la lectura sobre Revolucion Industrial para la clase.', '2026-07-18');

-- eventos_escolares
INSERT IGNORE INTO `eventos_escolares` (`id`, `titulo`, `fecha`, `tipo`, `descripcion`, `ubicacion`, `color`) VALUES
('E006', 'Expo Ciencia Escolar', '2026-07-23', 'Actividad', 'Presentacion de proyectos por grados.', 'Patio central', 'hsl(var(--chart-1))'),
('E007', 'Evaluacion Bimestral de Comunicacion', '2026-07-24', 'Examen', 'Prueba escrita del segundo bimestre.', 'Aulas de secundaria', 'hsl(var(--destructive))'),
('E008', 'Reunion de Tutores', '2026-07-25', 'Reunion', 'Coordinacion de seguimiento academico y asistencia.', 'Sala de profesores', 'hsl(var(--accent))'),
('E009', 'Entrega de Boletas', '2026-07-31', 'Entrega', 'Publicacion y entrega de reportes de notas.', 'Direccion academica', 'hsl(var(--primary))'),
('E010', 'Dia de la Identidad Peruana', '2026-07-28', 'Feriado', 'Actividad civica por fiestas patrias.', 'Auditorio', 'hsl(var(--muted-foreground))');

-- comunicados
INSERT IGNORE INTO `comunicados` (`id`, `titulo`, `fecha`, `remitente`, `estado`, `contenido`, `nombre_archivo`, `tamano_archivo`, `tipo_archivo`) VALUES
('N006', 'CRONOGRAMA DE EVALUACIONES BIMESTRALES', '2026-07-16', 'Coordinacion Academica', 'informativo', 'Se comparte el cronograma de evaluaciones del segundo bimestre para secundaria.', 'cronograma_evaluaciones.pdf', '210 KB', 'pdf'),
('N007', 'REUNION CON PADRES DE FAMILIA', '2026-07-18', 'Direccion', 'normal', 'La reunion general se realizara el sabado a las 9:00 a.m. en el auditorio.', NULL, NULL, NULL),
('N008', 'USO OBLIGATORIO DE CARNET ESCOLAR', '2026-07-15', 'Administracion', 'advertencia', 'Desde el lunes se verificara el ingreso con carnet escolar actualizado.', NULL, NULL, NULL),
('N009', 'CAMPAÑA SOLIDARIA', '2026-07-20', 'Tutoria', 'informativo', 'Invitamos a donar utiles escolares en buen estado para estudiantes beneficiarios.', 'campana_solidaria.docx', '80 KB', 'docx'),
('N010', 'SUSPENSION DE ACTIVIDADES EXTRACURRICULARES', '2026-07-21', 'Direccion', 'urgente', 'Por mantenimiento preventivo, se suspenden talleres de la tarde del dia indicado.', NULL, NULL, NULL);

-- recordatorios
INSERT IGNORE INTO `recordatorios` (`id`, `texto`, `color`) VALUES
('R004', 'Revisar asistencia de 5to B antes de la reunion de tutoria.', 'hsl(var(--chart-1))'),
('R005', 'Publicar materiales de refuerzo para estudiantes con promedio menor a 13.', 'hsl(var(--chart-2))'),
('R006', 'Confirmar equipos para Expo Ciencia Escolar.', 'hsl(var(--chart-3))'),
('R007', 'Enviar comunicado de carnet escolar a padres de familia.', 'hsl(var(--chart-4))');

-- actividades_recientes
INSERT IGNORE INTO `actividades_recientes` (`id`, `icono`, `descripcion`, `marca_tiempo`) VALUES
('RA006', 'UsuarioNuevo', 'Nuevo estudiante \'Valeria Arias\' registrado.', 'Hace 10 minutos'),
('RA007', 'EditarPortapapeles', 'Calificaciones cargadas para \'Ciencia y Tecnologia\'.', 'Hace 25 minutos'),
('RA008', 'AgregarCalendario', 'Evento \'Expo Ciencia Escolar\' añadido al calendario.', 'Hace 45 minutos'),
('RA009', 'Megafono', 'Publicado comunicado \'Cronograma de evaluaciones bimestrales\'.', 'Hace 1 hora'),
('RA010', 'ArchivoTexto', 'Se subio material de refuerzo para 5to B.', 'Hace 3 horas');

-- solicitudes_licencia_estudiantes
INSERT IGNORE INTO `solicitudes_licencia_estudiantes` (`id`, `tipo`, `fecha_solicitud`, `estado`, `descripcion`, `rango_fechas`) VALUES
(4, 'Cita medica', '12 de Julio, 2026', 'pendiente', 'Control odontologico programado.', '18 de Julio, 2026 - 18 de Julio, 2026'),
(5, 'Viaje familiar', '10 de Julio, 2026', 'aprobado', 'Traslado familiar fuera de la ciudad.', '21 de Julio, 2026 - 23 de Julio, 2026'),
(6, 'Reposo medico', '08 de Julio, 2026', 'rechazado', 'Solicitud sin constancia adjunta.', '09 de Julio, 2026 - 10 de Julio, 2026'),
(7, 'Competencia deportiva', '14 de Julio, 2026', 'pendiente', 'Participacion en campeonato regional escolar.', '26 de Julio, 2026 - 27 de Julio, 2026');

-- permisos
INSERT IGNORE INTO `permisos` (`id`, `identificador_emisor`, `tipo_permiso`, `descripcion`, `fecha_inicio`, `fecha_fin`, `fecha_envio`, `estado`) VALUES
(4, 'T2607000001', 'Permiso por capacitacion', 'Participacion en taller pedagogico regional.', '2026-07-18', '2026-07-18', '2026-07-15 09:20:00', 'pendiente'),
(5, 'T2607000002', 'Licencia por salud', 'Control medico especializado.', '2026-07-22', '2026-07-22', '2026-07-14 11:30:00', 'Aprobado'),
(6, 'T2607000004', 'Permiso personal', 'Tramite documentario urgente.', '2026-07-19', '2026-07-19', '2026-07-13 16:05:00', 'Rechazado');

-- usuarios
INSERT IGNORE INTO `usuarios` (`id`, `identificador`, `correo`, `contrasena`, `rol`, `tema`) VALUES
(30, 'T2607000001', 'mariela.quispe@sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'profesor', 'claro'),
(31, 'T2607000002', 'javier.mamani@sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'profesor', 'oscuro'),
(32, 'T2607000003', 'rosa.huaman@sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'profesor', 'claro'),
(33, 'T2607000004', 'miguel.apaza@sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'profesor', 'oscuro'),
(34, 'T2607000005', 'patricia.salas@sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'profesor', 'claro'),
(35, 'T2607000006', 'alonso.caceres@sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'profesor', 'oscuro'),
(40, 'S004', 'valeria.arias@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'oscuro'),
(41, 'S005', 'diego.benavides@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(42, 'S006', 'camila.castillo@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(43, 'S007', 'mateo.delgado@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'oscuro'),
(44, 'S008', 'luciana.espinoza@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(45, 'S009', 'sebastian.fuentes@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(46, 'S010', 'renata.galvez@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'oscuro'),
(47, 'S011', 'andre.huanca@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(48, 'S012', 'fernanda.ibarra@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(49, 'S013', 'nicolas.jara@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'oscuro'),
(50, 'S014', 'alessandra.loayza@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(51, 'S015', 'bruno.mendoza@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(52, 'S016', 'daniela.nina@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'oscuro'),
(53, 'S017', 'thiago.ortega@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(54, 'S018', 'ximena.paredes@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'claro'),
(55, 'S019', 'gabriel.quenta@estudiantes.sofia.edu.pe', '$2y$10$2MrhbQa30mll8mKG6LPyjuI7CQPC4abCvqrSvczxXVRu4RVueRfoe', 'estudiante', 'oscuro');

UPDATE `estadisticas_asistencia` SET `estudiantes` = 205 WHERE `estado` = 'presente';
UPDATE `estadisticas_asistencia` SET `estudiantes` = 18 WHERE `estado` = 'ausente';
UPDATE `estadisticas_asistencia` SET `estudiantes` = 11 WHERE `estado` = 'tarde';
UPDATE `estadisticas_asistencia` SET `estudiantes` = 7 WHERE `estado` = 'justificado';

COMMIT;

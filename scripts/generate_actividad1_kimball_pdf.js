// scripts/generate_actividad1_kimball_pdf.js
// Generador del documento PDF para la Evidencia 02 - Kimball (Paso 1)
// Colegio Excelencia Seruna - Sede Juliaca
// Curso: Tópicos en Sistemas de Información II (UNAP - 2026-II)
// Basado ESTRICTAMENTE en la base de datos real: SERUNA_DDB_V2_ultimate.sql

const { jsPDF } = require('jspdf');
require('jspdf-autotable');
const fs = require('fs');
const path = require('path');

function createKimballStep1PDF() {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Colores Institucionales
  const COLOR_GRANATE = [114, 24, 40];   // #721828 (UNAP)
  const COLOR_DORADO = [212, 175, 55];   // #D4AF37 (Oro Académico)
  const COLOR_TEXTO = [30, 41, 59];      // #1E293B (Slate 800)
  const COLOR_MUTED = [100, 116, 139];   // #64748B (Slate 500)
  const COLOR_BG_LIGHT = [248, 250, 252];// #F8FAFC
  const COLOR_CARD_BORDER = [226, 232, 240];

  let y = 14;

  // =========================================================================
  // ENCABEZADO INSTITUCIONAL
  // =========================================================================
  // Barra superior decorativa
  doc.setFillColor(...COLOR_GRANATE);
  doc.rect(0, 0, pageWidth, 5, 'F');
  doc.setFillColor(...COLOR_DORADO);
  doc.rect(0, 5, pageWidth, 1.2, 'F');

  // Membrete UNAP
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...COLOR_GRANATE);
  doc.text('UNIVERSIDAD NACIONAL DEL ALTIPLANO - PUNO', pageWidth / 2, y, { align: 'center' });
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_TEXTO);
  doc.text('Facultad de Ingeniería Mecánica Eléctrica, Electrónica y Sistemas — Escuela Profesional de Ingeniería de Sistemas', pageWidth / 2, y, { align: 'center' });
  y += 4;
  doc.text('Asignatura: Tópicos en Sistemas de Información II (Semestre 2026-II)  |  Docente: Ing. Alodia Flores Arnao', pageWidth / 2, y, { align: 'center' });
  y += 5.5;

  // Línea divisoria
  doc.setDrawColor(220, 226, 235);
  doc.setLineWidth(0.4);
  doc.line(14, y, pageWidth - 14, y);
  y += 5.5;

  // Banner del Título de la Evidencia
  doc.setFillColor(253, 242, 244);
  doc.setDrawColor(...COLOR_GRANATE);
  doc.roundedRect(14, y, pageWidth - 28, 22, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR_GRANATE);
  doc.text('EVIDENCIA 02: DISEÑO E IMPLEMENTACIÓN DE UN DATA MART BAJO METODOLOGÍA KIMBALL', 18, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...COLOR_TEXTO);
  doc.text('Parte 3 — Paso 1: Selección del Proceso de Negocio y Formulación de 3 KPIs Clave', 18, y + 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text('Caso Aplicado: Colegio Particular Excelencia Seruna S.R.L. — Sede Juliaca (Jr. 2 de Mayo N.° 374)', 18, y + 17);
  doc.text('Entrega: 17 de noviembre de 2026', pageWidth - 18, y + 17, { align: 'right' });
  y += 26;

  // Datos de los Autores / Integrantes
  doc.autoTable({
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['Integrantes del Equipo de Sistemas', 'Condición / Escuela', 'Rol en el Modelado Kimball']],
    body: [
      ['Puma Apaza, Roy Cristian', 'EPIS - UNAP Puno', 'Líder Técnico / Arquitectura de Datos BI'],
      ['Laurente Colorado, José Antonio', 'EPIS - UNAP Puno', 'Modelado Dimensional / Normalización OLTP'],
      ['Chacca Charca, Leo Mael', 'EPIS - UNAP Puno', 'Analista de Procesos de Negocio y KPIs'],
    ],
    theme: 'plain',
    headStyles: {
      fillColor: COLOR_GRANATE,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.8,
      halign: 'center',
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: COLOR_TEXTO,
      cellPadding: 1.6,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  y = doc.lastAutoTable.finalY + 5.5;

  // =========================================================================
  // SECCIÓN 1: SELECCIÓN DE LA FUENTE DE DATOS (OPCIÓN C)
  // =========================================================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLOR_GRANATE);
  doc.text('1. Selección de la Fuente de Datos (Origen) — Opción C: Proyecto Propio', 14, y);
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLOR_TEXTO);
  const textFuente = (
    "Conforme a las pautas metodológicas de la asignatura, el equipo seleccionó la Opción C (Proyecto Propio / Sistema Activo). " +
    "La fuente de datos operacional corresponde a la base de datos relacional MySQL (SERUNA_DDB_V2_ultimate.sql) que sustenta " +
    "el Sistema de Gestión Escolar del Colegio Particular Excelencia Seruna S.R.L. " +
    "El análisis se delimita de manera rigurosa a la Sede Central Juliaca (Jr. 2 de Mayo N.° 374), abarcando los niveles de " +
    "Educación Básica Regular: Primaria (1° al 6° de Primaria) y Secundaria (1° al 5° de Secundaria). " +
    "Se excluyen formalmente la Sede Puno y la división preuniversitaria (Academia) para asegurar un gobierno de datos coherente con el aforo y la jornada escolarizada."
  );
  const splitFuente = doc.splitTextToSize(textFuente, pageWidth - 28);
  doc.text(splitFuente, 14, y);
  y += splitFuente.length * 3.8 + 2;

  // Tabla con la descripción de las tablas fuente reales inspeccionadas
  doc.autoTable({
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['Tabla Operacional (OLTP)', 'Registros', 'Campos Clave Inspeccionados', 'Rol en el Proceso de Negocio']],
    body: [
      ['estudiantes', '38 filas', 'id, nombre, nivel_grado, id_clase, seccion, genero, fecha_matricula, nombre_tutor', 'Padrón de estudiantes formalmente matriculados en Juliaca.'],
      ['cursos', '14 filas', 'id, codigo, nombre, capacidad, cantidad_estudiantes_matriculados, nivel, grado, seccion', 'Catálogo de asignaturas curriculares y control de aforo por aula.'],
      ['estudiantes_cursos', '92 filas', 'id_estudiante, id_curso, progreso', 'Matriz de asignación de estudiantes a cursos y seguimiento de progreso.'],
      ['registros_asistencia', '238 filas', 'id, id_estudiante, id_curso, fecha, estado (Presente/Ausente/Tarde/Justificado)', 'Trazabilidad diaria de permanencia y asistencia en aula.'],
      ['notas_bimestre', '66 filas', 'id, id_estudiante, bimestre, promedio', 'Consolidado bimestral de rendimiento académico por estudiante.'],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: COLOR_GRANATE,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.2,
    },
    bodyStyles: {
      fontSize: 7.0,
      textColor: COLOR_TEXTO,
      cellPadding: 1.5,
    },
    alternateRowStyles: {
      fillColor: [250, 250, 250],
    },
  });

  y = doc.lastAutoTable.finalY + 5.5;

  // =========================================================================
  // SECCIÓN 2: PASO 1 KIMBALL - PROCESO DE NEGOCIO
  // =========================================================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLOR_GRANATE);
  doc.text('2. Paso 1 Metodología Kimball: Selección del Proceso de Negocio', 14, y);
  y += 4;

  // Cuadro destacado para el Proceso de Negocio
  doc.setFillColor(254, 249, 235);
  doc.setDrawColor(...COLOR_DORADO);
  doc.setLineWidth(0.6);
  doc.roundedRect(14, y, pageWidth - 28, 13, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_GRANATE);
  doc.text('PROCESO DE NEGOCIO SELECCIONADO:', 18, y + 5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('"Gestión de Matrícula, Control de Capacidad de Aulas y Asistencia Escolar (Sede Juliaca)"', 18, y + 9.5);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLOR_TEXTO);
  const textJustif = (
    "Justificación Estratégica: La matrícula representa el evento operacional rector del Colegio Excelencia Seruna en Juliaca. " +
    "A partir de este evento se determina la distribución del alumnado en las secciones autorizadas (A y B) de Primaria y Secundaria, " +
    "se planifica el requerimiento docente y se gestiona la ocupación de la infraestructura física del local escolar (Jr. 2 de Mayo N.° 374). " +
    "Asimismo, la retención de la matrícula debe ser monitoreada diariamente a través de la asistencia en aula para mitigar el riesgo de deserción escolar. " +
    "La implementación de este Data Mart bajo Kimball independiza las consultas analíticas de la Dirección General del entorno transaccional OLTP, " +
    "facilitando la optimización de aforos reglamentarios (UGEL San Román / INDECI) y la toma de decisiones proactivas."
  );
  const splitJustif = doc.splitTextToSize(textJustif, pageWidth - 28);
  doc.text(splitJustif, 14, y);

  // =========================================================================
  // SALTO DE PÁGINA PARA LA SECCIÓN DE KPIS Y FORMULACIÓN
  // =========================================================================
  doc.addPage();
  let y2 = 14;

  // Barra superior página 2
  doc.setFillColor(...COLOR_GRANATE);
  doc.rect(0, 0, pageWidth, 4.5, 'F');
  doc.setFillColor(...COLOR_DORADO);
  doc.rect(0, 4.5, pageWidth, 1, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLOR_GRANATE);
  doc.text('3. Formulación de las 3 Preguntas Clave de Negocio (KPIs del Data Mart)', 14, y2);
  y2 += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_TEXTO);
  doc.text('Las 3 preguntas analíticas que resolverá el modelo dimensional están formuladas a partir de los datos operacionales reales:', 14, y2);
  y2 += 5;

  // -------------------------------------------------------------------------
  // KPI 1 CARD: Demanda y Distribución de Matrícula
  // -------------------------------------------------------------------------
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...COLOR_GRANATE);
  doc.setLineWidth(0.4);
  doc.roundedRect(14, y2, pageWidth - 28, 40, 2, 2, 'FD');

  doc.setFillColor(...COLOR_GRANATE);
  doc.roundedRect(18, y2 + 3.5, 30, 5, 1, 1, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(255, 255, 255);
  doc.text('KPI 1 (Volumen)', 33, y2 + 7.2, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_GRANATE);
  doc.text('Demanda y Distribución de Matrícula por Nivel (Primaria vs. Secundaria), Grado y Sección', 51, y2 + 7.2);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLOR_TEXTO);
  const q1 = '¿Cuál es el volumen total de alumnos matriculados en la Sede Juliaca desglosado por nivel escolar, grado académico y sección (A y B) a lo largo de las fechas de inscripción, y cómo se distribuye la matrícula según el género de los estudiantes?';
  const sq1 = doc.splitTextToSize(q1, pageWidth - 36);
  doc.text(sq1, 18, y2 + 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(...COLOR_MUTED);
  doc.text('• Fuente y Campos OLTP: Tabla estudiantes (id, fecha_matricula, nivel_grado, id_clase, seccion, genero).', 18, y2 + 22);
  doc.text('• Fórmula Matemática: Total_Matriculados = COUNT(DISTINCT estudiantes.id), agrupado por nivel_grado, seccion y fecha.', 18, y2 + 26);
  doc.text('• Periodicidad: Diaria durante campaña de inscripciones; consolidado mensual y anual por cohorte.', 18, y2 + 30);
  doc.text('• Toma de Decisión Directiva: Permite equilibrar el número de alumnos entre secciones A y B y prever la carga de tutores.', 18, y2 + 34);
  y2 += 44;

  // -------------------------------------------------------------------------
  // KPI 2 CARD: Tasa de Ocupación de Capacidad y Detección de Saturación
  // -------------------------------------------------------------------------
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...COLOR_GRANATE);
  doc.setLineWidth(0.4);
  doc.roundedRect(14, y2, pageWidth - 28, 40, 2, 2, 'FD');

  doc.setFillColor(...COLOR_DORADO);
  doc.roundedRect(18, y2 + 3.5, 30, 5, 1, 1, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(30, 41, 59);
  doc.text('KPI 2 (Capacidad)', 33, y2 + 7.2, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_GRANATE);
  doc.text('Tasa de Ocupación de Vacantes y Detección de Saturación de Aulas por Sección', 51, y2 + 7.2);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLOR_TEXTO);
  const q2 = '¿Cuál es el porcentaje de ocupación efectiva de cupos por aula en la Sede Juliaca en relación a su aforo físico máximo autorizado (capacidad), y qué grados o secciones presentan saturación crítica o capacidad ociosa de vacantes?';
  const sq2 = doc.splitTextToSize(q2, pageWidth - 36);
  doc.text(sq2, 18, y2 + 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(...COLOR_MUTED);
  doc.text('• Fuente y Campos OLTP: Tabla cursos (id, codigo, nombre, capacidad, cantidad_estudiantes_matriculados, nivel, grado, seccion).', 18, y2 + 22);
  doc.text('• Fórmula Matemática: Tasa_Ocupacion (%) = (SUM(cantidad_estudiantes_matriculados) / SUM(capacidad)) * 100.', 18, y2 + 26);
  doc.text('• Periodicidad: Semanal durante el cierre de matrículas; mensual para fiscalización de aforos escolares.', 18, y2 + 30);
  doc.text('• Toma de Decisión Directiva: Cumplimiento de normas de seguridad INDECI / UGEL San Román, evitando hacinamiento.', 18, y2 + 34);
  y2 += 44;

  // -------------------------------------------------------------------------
  // KPI 3 CARD: Tasa de Asistencia Efectiva y Retención Escolar
  // -------------------------------------------------------------------------
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...COLOR_GRANATE);
  doc.setLineWidth(0.4);
  doc.roundedRect(14, y2, pageWidth - 28, 40, 2, 2, 'FD');

  doc.setFillColor(...COLOR_GRANATE);
  doc.roundedRect(18, y2 + 3.5, 30, 5, 1, 1, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(255, 255, 255);
  doc.text('KPI 3 (Permanencia)', 33, y2 + 7.2, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_GRANATE);
  doc.text('Tasa de Asistencia Efectiva y Control de Ausentismo de Estudiantes Matriculados', 51, y2 + 7.2);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLOR_TEXTO);
  const q3 = '¿Cuál es la tasa de permanencia y asistencia diaria efectiva de los alumnos formalmente matriculados en Juliaca, y cómo se comporta el absentismo y tardanzas por nivel, grado y curso para activar alertas tempranas de deserción?';
  const sq3 = doc.splitTextToSize(q3, pageWidth - 36);
  doc.text(sq3, 18, y2 + 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(...COLOR_MUTED);
  doc.text('• Fuente y Campos OLTP: Tabla registros_asistencia (id, id_estudiante, id_curso, fecha, estado: Presente/Ausente/Tarde/Justificado).', 18, y2 + 22);
  doc.text('• Fórmula Matemática: Tasa_Asistencia (%) = (COUNT(id WHERE estado="Presente") / COUNT(id_asistencia_total)) * 100.', 18, y2 + 26);
  doc.text('• Periodicidad: Monitoreo diario por aula; consolidado semanal y bimestral por dirección de estudios.', 18, y2 + 30);
  doc.text('• Toma de Decisión Directiva: Identificación precoz de deserción escolar y comunicación inmediata con el apoderado (nombre_tutor).', 18, y2 + 34);
  y2 += 45;

  // =========================================================================
  // SECCIÓN 4: ALINEACIÓN METODOLÓGICA CON LOS SIGUIENTES PASOS DE KIMBALL
  // =========================================================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...COLOR_GRANATE);
  doc.text('4. Alineación Metodológica con las Siguientes Fases del Ciclo Kimball', 14, y2);
  y2 += 4;

  doc.autoTable({
    startY: y2,
    margin: { left: 14, right: 14 },
    head: [['Paso Kimball', 'Definición Técnica en el Colegio Excelencia Seruna (Sede Juliaca)']],
    body: [
      ['Paso 2: Declarar la Granularidad', 'Cada fila en la tabla de hechos representa una matrícula activa de un estudiante en un grado, sección y curso curricular para un ciclo escolar lectivo en la Sede Juliaca.'],
      ['Paso 3: Identificar Dimensiones', 'Dim_Tiempo (fecha_matricula, dia, mes, bimestre, año), Dim_Estudiante (id, nombre, genero, tutor, contacto), Dim_Grado_Seccion (nivel [Primaria/Secundaria], grado [1°-6° / 1°-5°], seccion [A/B]), Dim_Curso_Aula (codigo, curso, docente, capacidad_aula), Dim_Ubicacion (Sede Juliaca, Jr. 2 de Mayo 374).'],
      ['Paso 4: Identificar los Hechos', 'Fact_Matricula_Colegio: Contiene claves subrogadas (SK) hacia las 5 dimensiones y las métricas aditivas (cantidad_matriculada = 1, capacidad_aula, asistencias_presente, ausencias, promedio_nota).'],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: COLOR_GRANATE,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.2,
    },
    bodyStyles: {
      fontSize: 7.0,
      textColor: COLOR_TEXTO,
      cellPadding: 1.6,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  // Pie de página institucional en ambas páginas
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLOR_MUTED);
    doc.line(14, pageHeight - 9, pageWidth - 14, pageHeight - 9);
    doc.text('Colegio Particular Excelencia Seruna S.R.L. — Evidencia 02 (Metodología Kimball) | Tópicos en Sistemas de Información II', 14, pageHeight - 5.5);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - 14, pageHeight - 5.5, { align: 'right' });
  }

  // Guardar archivo
  const outputDir = path.join(__dirname, '..', 'output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputPath = path.join(outputDir, 'EVIDENCIA_02_KIMBALL_PASO_1_JULIACA.pdf');
  const pdfBytes = doc.output('arraybuffer');
  fs.writeFileSync(outputPath, Buffer.from(pdfBytes));

  console.log(`[EXITO] Documento PDF generado en: ${outputPath}`);
  return outputPath;
}

createKimballStep1PDF();

# -*- coding: utf-8 -*-
"""
Constructor del Informe Académico Completo en Formato APA 7ma Edición (25 a 30 páginas)
Asignatura: Tópicos en Sistemas de Información II - Semestre 2026-II
Universidad Nacional del Altiplano - Puno
"""

import os
import sys
from docx_builder import DocxReportBuilder

def generate_report():
    doc = DocxReportBuilder()

    # =========================================================================
    # PORTADA OFICIAL (ESTILO ESTUDIANTE / PROFESIONAL APA 7MA EDICIÓN)
    # =========================================================================
    doc.add_paragraph("UNIVERSIDAD NACIONAL DEL ALTIPLANO - PUNO", bold=True, size=28, align='center', space_before=100, space_after=80, first_line_indent=0)
    doc.add_paragraph("FACULTAD DE INGENIERÍA MECÁNICA ELÉCTRICA, ELECTRÓNICA Y SISTEMAS", bold=True, size=22, align='center', space_before=0, space_after=60, first_line_indent=0)
    doc.add_paragraph("ESCUELA PROFESIONAL DE INGENIERÍA DE SISTEMAS", bold=True, size=22, align='center', space_before=0, space_after=400, first_line_indent=0)

    doc.add_paragraph("DISEÑO E IMPLEMENTACIÓN DE UN SISTEMA DE PLANIFICACIÓN DE RECURSOS EMPRESARIALES (ERP) PARA LA GESTIÓN ACADÉMICA Y ADMINISTRATIVA DEL COLEGIO Y ACADEMIA EXCELENCIA SERUNA S.R.L.", 
                      bold=True, size=26, align='center', space_before=200, space_after=400, first_line_indent=0)

    doc.add_paragraph("INFORME FINAL DEL PROYECTO DE SISTEMAS DE INFORMACIÓN", bold=False, italic=True, size=22, align='center', space_before=0, space_after=400, first_line_indent=0)

    doc.add_paragraph("ASIGNATURA:", bold=True, size=22, align='center', space_before=0, space_after=40, first_line_indent=0)
    doc.add_paragraph("Tópicos en Sistemas de Información II (Semestre 2026-II)", size=22, align='center', space_before=0, space_after=200, first_line_indent=0)

    doc.add_paragraph("DOCENTE:", bold=True, size=22, align='center', space_before=0, space_after=40, first_line_indent=0)
    doc.add_paragraph("Ing. Alodia Flores Arnao", size=22, align='center', space_before=0, space_after=200, first_line_indent=0)

    doc.add_paragraph("AUTORES / INTEGRANTES:", bold=True, size=22, align='center', space_before=0, space_after=60, first_line_indent=0)
    doc.add_paragraph("Puma Apaza, Roy Cristian", size=22, align='center', space_before=0, space_after=30, first_line_indent=0)
    doc.add_paragraph("Laurente Colorado, José Antonio", size=22, align='center', space_before=0, space_after=30, first_line_indent=0)
    doc.add_paragraph("Chacca Charca, Leo Mael", size=22, align='center', space_before=0, space_after=300, first_line_indent=0)

    doc.add_paragraph("Puno – Perú", size=22, align='center', space_before=200, space_after=40, first_line_indent=0)
    doc.add_paragraph("Octubre, 2026", size=22, align='center', space_before=0, space_after=100, first_line_indent=0)

    # =========================================================================
    # RESUMEN Y ABSTRACT
    # =========================================================================
    doc.add_heading1("Resumen", page_break_before=True)
    doc.add_paragraph(
        "El presente informe documenta de manera exhaustiva el diagnóstico, diseño, evaluación de viabilidad, "
        "arquitectura e implementación de un Sistema de Planificación de Recursos Empresariales (ERP) verticalizado "
        "para el Colegio y Academia Excelencia Seruna S.R.L., institución educativa privada ubicada en la ciudad de Juliaca "
        "con subsede operativa en Puno. La investigación parte del diagnóstico del proceso crítico de matrícula escolar "
        "(Actividad 1), el cual se caracterizaba por una operación 100% manual basada en talonarios físicos y hojas de cálculo "
        "en Microsoft Excel desarticuladas, originando elevados tiempos de ciclo (2 a 5 días hábiles), una tasa de reprocesos "
        "del 35% por documentación incompleta y severos riesgos de pérdida de datos conforme a la Ley N.º 29733 de Protección "
        "de Datos Personales. En la evaluación de viabilidad técnica y financiera (Actividad 2), se fundamentó la pertinencia "
        "de un ERP frente a un CRM, descartando suites monolíticas tradicionales debido a costos ocultos de localización "
        "y licenciamiento, y optando por el desarrollo de una solución a medida modular desplegada en la nube (Cloud VPS). "
        "Siguiendo la metodología ágil Scrum organizada en cuatro sprints, se desarrolló una plataforma web moderna con arquitectura "
        "por capas desacoplada utilizando Next.js 15 (React 18), TypeScript, Tailwind CSS y un motor relacional MySQL 8.x. "
        "El sistema automatiza la matrícula con emisión inmediata de fichas oficiales en PDF, asignación docente, control de "
        "asistencias con propuesta de biometría facial y código QR, calificaciones bimestrales y portales diferenciados para directivos, "
        "profesores y estudiantes. Los resultados evidencian una reducción del 85% en los tiempos de tramitación, erradicación de "
        "reprocesos y centralización segura de la información institucional.",
        align='both', first_line_indent=720
    )
    doc.add_paragraph("Palabras clave: ERP educativo, sistemas de información, proceso de matrícula, Scrum, arquitectura por capas, Next.js, MySQL, Excelencia Seruna, evaluación de viabilidad.", bold=True, italic=True, first_line_indent=720)

    doc.add_heading1("Abstract", page_break_before=False)
    doc.add_paragraph(
        "This report thoroughly documents the diagnosis, design, feasibility assessment, architecture, and implementation "
        "of a specialized Enterprise Resource Planning (ERP) system for Colegio y Academia Excelencia Seruna S.R.L., a private "
        "educational institution located in Juliaca with a branch office in Puno. The investigation originates from the diagnosis "
        "of the critical school enrollment process (Activity 1), previously characterized by a 100% manual workflow based on paper "
        "forms and disjointed spreadsheets in Microsoft Excel. This generated high cycle times (2 to 5 business days), a 35% rework "
        "rate due to incomplete documentation, and severe data loss hazards under Peruvian Law No. 29733 on Personal Data Protection. "
        "Through the technological and financial feasibility assessment (Activity 2), the adoption of an ERP over a CRM was justified, "
        "avoiding monolithic open-source suites due to hidden localization costs and opting for a tailored cloud-hosted web system. "
        "Applying the Scrum agile framework across four iterations, a decoupled layered web application was built using Next.js 15 "
        "(React 18), TypeScript, Tailwind CSS, and a relational MySQL 8.x engine. The system streamlines student enrollment with automatic "
        "PDF generation, course allocations, attendance tracking with facial recognition and QR research, quarterly grading, and "
        "role-tailored portals for principals, teachers, and students. Results demonstrate an 85% reduction in processing cycle time, "
        "complete elimination of manual rework, and secure centralization of corporate institutional data.",
        align='both', first_line_indent=720
    )
    doc.add_paragraph("Keywords: Educational ERP, information systems, student enrollment process, Scrum, layered architecture, Next.js, MySQL, Excelencia Seruna, feasibility study.", bold=True, italic=True, first_line_indent=720)

    # =========================================================================
    # INTRODUCCIÓN
    # =========================================================================
    doc.add_heading1("Introducción", page_break_before=True)
    doc.add_paragraph(
        "En el contexto educativo contemporáneo, la gestión de la información ha dejado de ser una tarea puramente administrativa "
        "para transformarse en un factor estratégico de competitividad, calidad institucional y aseguramiento del servicio. "
        "Las instituciones educativas peruanas, particularmente en el sector privado de la región Puno, enfrentan el desafío de "
        "modernizar sus procesos operativos mediante herramientas computacionales robustas, seguras y escalables. Durante décadas, "
        "colegios y academias han operado bajo esquemas fragmentados sustentados en talonarios físicos y hojas de cálculo no "
        "relacionales, lo cual deviene en cuellos de botella crónicos, inconsistencias numéricas y una profunda asimetría de "
        "información entre directivos, docentes, estudiantes y apoderados.",
        align='both'
    )
    doc.add_paragraph(
        "El presente proyecto surge en el marco de la asignatura de Tópicos en Sistemas de Información II, impartida en la Escuela "
        "Profesional de Ingeniería de Sistemas de la Universidad Nacional del Altiplano, con el propósito de resolver una problemática "
        "tangible y documentada en la empresa educativa Excelencia Seruna S.R.L. Esta organización brinda servicios tanto de educación "
        "básica regular (nivel secundario) como de preparación preuniversitaria en la ciudad de Juliaca y la ciudad de Puno. A través de dos "
        "actividades preparatorias fundamentales —el modelado de procesos de negocio As-Is mediante BPMN (Actividad 1) y el estudio "
        "multicriterio de viabilidad tecnológica y financiera ERP/CRM (Actividad 2)— se delimitó la necesidad de diseñar e implementar "
        "un sistema integral a medida que reemplace los mecanismos manuales vigentes.",
        align='both'
    )
    doc.add_paragraph(
        "El informe se estructura de forma progresiva y rigurosa en siete capítulos fundamentales. El Capítulo I aborda el contexto "
        "y diagnóstico de la empresa, analizando su infraestructura tecnológica y modelando formalmente el proceso de matrícula escolar. "
        "El Capítulo II expone la evaluación de viabilidad, contrastando conceptualmente los paradigmas ERP y CRM, analizando costos "
        "ocultos de software de código abierto y sustentando el modelo de despliegue en la nube. El Capítulo III detalla el marco ágil Scrum "
        "adoptado, la estructura de roles del equipo y la especificación de historias de usuario. El Capítulo IV describe la arquitectura "
        "por capas del sistema, la pila tecnológica seleccionada (Next.js 15, TypeScript, MySQL), el diseño de la base de datos relacional "
        "y los esquemas de seguridad criptográfica. El Capítulo V detalla la especificación e implementación funcional de cada módulo, "
        "incluyendo espacios formateados para la incorporación de capturas de pantalla de la interfaz de usuario. El Capítulo VI presenta "
        "la estrategia de pruebas, el entorno de despliegue en producción sobre FastPanel y la evaluación de impacto cuantitativa y cualitativa. "
        "Finalmente, el Capítulo VII presenta las conclusiones y recomendaciones derivadas de la intervención profesional.",
        align='both'
    )

    # =========================================================================
    # CAPÍTULO I: CONTEXTO, DIAGNÓSTICO Y MODELADO AS-IS
    # =========================================================================
    doc.add_heading1("Capítulo I: Contexto, Diagnóstico Organizacional y Modelado As-Is", page_break_before=True)
    
    doc.add_heading2("1.1 Datos Generales y Perfil de la Organización")
    doc.add_paragraph(
        "Excelencia Seruna S.R.L. es una entidad privada peruana dedicada a la prestación de servicios educativos integrales. Su modelo "
        "operativo abarca dos unidades formativas interrelacionadas: la educación secundaria formal escolar y la academia de preparación "
        "preuniversitaria orientada al ingreso a universidades públicas y privadas del país (como la Universidad Nacional del Altiplano, "
        "la Universidad Nacional de San Agustín y la Universidad Nacional de Ingeniería). La institución cuenta con su sede principal "
        "ubicada en el Jr. 2 de Mayo N.º 374, en la ciudad comercial de Juliaca, provincia de San Román, y mantiene una subsede operativa "
        "en la ciudad de Puno, facilitando el acceso a estudiantes de diversas provincias de la región.",
        align='both'
    )
    doc.add_paragraph(
        "En términos dimensionales, la organización se clasifica como una mediana empresa de servicios educativos, conformada por una "
        "plana laboral de 15 trabajadores directos: 10 docentes de especialidad y 5 colaboradores en áreas directivas y administrativas "
        "(dirección general, secretaría académica, tesorería y bienestar estudiantil). La población estudiantil promedio atendida ronda "
        "los 340 alumnos distribuidos entre aulas escolares de primero a quinto de secundaria y los ciclos intensivos de la academia.",
        align='both'
    )

    doc.add_heading2("1.2 Diagnóstico de la Infraestructura Tecnológica")
    doc.add_paragraph(
        "Como parte del levantamiento inicial de información realizado por la Oficina de Tecnologías de la Información y Sistemas, se auditó "
        "el estado de los activos computacionales, canales de comunicación y políticas de seguridad digital existentes en la sede central.",
        align='both'
    )

    headers_t1 = ["Componente", "Situación Actual Diagnosticada", "Análisis de Capacidad y Limitación"]
    rows_t1 = [
        ["Conectividad a Internet", "Proveedor Fibramas con enlace de fibra óptica simétrica de 200 Mbps (subida y bajada).", "Capacidad óptima para soportar tráfico HTTP de un ERP Cloud. Limitación: dependencia de un solo proveedor sin enlace de respaldo."],
        ["Servidores Locales", "La institución no cuenta con servidores físicos dedicados ni infraestructura de centro de datos.", "Restricción para un despliegue On-Premise; adquirir hardware, rack y UPS demandaría una inversión desproporcionada. Favorece opción Cloud."],
        ["Estaciones de Trabajo", "3 computadoras de escritorio en secretaría, tesorería y dirección (antigüedad aprox. 3 años).", "Suficientes para operar interfaces web modernas mediante navegadores Chromium/Firefox sin requerir renovación de hardware cliente."],
        ["Personal de TI", "Equipo conformado por 1 Jefe de Área y 3 practicantes de Ingeniería de Sistemas (UNAP).", "Capacidad técnica para análisis, desarrollo web y soporte. La administración de servidores Linux exige entornos automatizados."],
        ["Software Administrativo", "Microsoft Excel 2016 sin vinculación relacional, formatos impresos en papel y talonarios manuales.", "Inexistencia de validaciones de integridad referencial, registros duplicados, vulnerabilidad de datos y carencia de trazabilidad."],
        ["Respaldos y Seguridad", "Copias manuales esporádicas en memorias USB por parte de secretaría sin cifrado ni cronograma.", "Alto riesgo de pérdida accidental, corrupción de archivos o filtración de datos protegidos por la Ley N.º 29733."]
    ]
    doc.add_apa_table("1", "Diagnóstico de la Infraestructura de Tecnologías de la Información de Excelencia Seruna S.R.L.", headers_t1, rows_t1, "Elaboración propia basada en la auditoría técnica de la Oficina de TI (2026).")

    doc.add_heading2("1.3 Modelado y Análisis del Proceso de Matrícula As-Is")
    doc.add_paragraph(
        "El proceso de matrícula escolar constituye la columna vertebral administrativa de la organización, puesto que formaliza el vínculo "
        "jurídico-educativo con el estudiante y su tutor, garantiza la asignación de vacantes y determina la proyección de ingresos. En la "
        "Actividad 1 se procedió a modelar este proceso en su estado actual (As-Is) mediante la notación estándar BPMN (Business Process Model "
        "and Notation), identificando claramente los roles participantes organizados en dos carriles operativos:",
        align='both'
    )
    doc.add_bullet_item("Carril del Padre de Familia / Apoderado:", "Inicia el flujo acudiendo a la sede, solicita el formulario físico de matrícula, recolecta documentos de identidad (DNI del alumno y tutor), certificados de estudios y ficha única de matrícula (FUM), entrega el expediente en ventanilla y aguarda la constancia manual.")
    doc.add_bullet_item("Carril de Secretaría Académica:", "Recibe la documentación, revisa físicamente el cumplimiento de requisitos, verifica vacantes disponibles en cuadernos de registro, transcribe los datos personales en una hoja de Excel, archiva el expediente en fólderes físicos, redacta a máquina o computador la constancia y la firma para entrega al apoderado.")

    doc.add_paragraph(
        "El análisis exhaustivo del flujo reveló que si el expediente carece de algún certificado o copia legalizada, el trámite se detiene "
        "indefinidamente. La secretaria notifica verbalmente al padre de familia, quien debe regresar a su domicilio o lugar de trabajo y volver "
        "a acudir físicamente a la institución en días posteriores, reiniciando la fase de verificación.",
        align='both'
    )

    doc.add_heading2("1.4 Problemas Críticos y Riesgos Identificados")
    doc.add_paragraph(
        "La coexistencia de formatos físicos y registros dispersos en Excel engendra vulnerabilidades operativas críticas clasificadas en tres categorías:",
        align='both'
    )
    doc.add_bullet_item("Inconsistencias y Errores de Digitación:", "La transcripción manual de datos alfanuméricos (nombres, DNI, fechas de nacimiento, teléfonos de contacto) genera errores tipográficos frecuentes. Se detectaron registros duplicados de un mismo alumno en distintas secciones, diferencias ortográficas entre el documento físico y la hoja digital, e inconsistencias en la vinculación del apoderado responsable.")
    doc.add_bullet_item("Carencia Absoluta de Trazabilidad:", "El apoderado no dispone de ningún canal digital para verificar si su solicitud fue aprobada, si existen observaciones en sus documentos o cuándo estará lista su constancia. Esta falta de visibilidad satura las líneas telefónicas de secretaría y obliga a padres que residen en distritos periféricos de Juliaca o Puno a trasladarse innecesariamente a la sede.")
    doc.add_bullet_item("Riesgo de Deterioro y Extravío de Información Física:", "Los expedientes archivados en archivadores de palanca se encuentran expuestos a desgaste mecánico, humedad, polvo y potenciales siniestros. La inexistencia de un repositorio digitalizado con control de versiones atenta directamente contra los principios de disponibilidad e integridad exigidos por el marco normativo peruano.")
    doc.add_bullet_item("Riesgo Legal ante la Ley N.º 29733:", "Al tratarse de información sensible de menores de edad (datos biométricos, direcciones residenciales, contactos de emergencia y registros de calificaciones), su almacenamiento en discos duros locales desprotegidos y carpetas compartidas sin perfiles de acceso representa un incumplimiento de la Ley de Protección de Datos Personales, exponiendo a la empresa a sanciones administrativas severas.")

    doc.add_heading2("1.5 Medidas de Rendimiento de Línea Base")
    doc.add_paragraph(
        "Para cuantificar el impacto de la problemática antes descrita, se establecieron dos indicadores clave de rendimiento (KPIs) "
        "desde la perspectiva del usuario y de la gestión operativa:",
        align='both'
    )
    doc.add_bullet_item("Tiempo de Ciclo de la Matrícula (TCM):", "Definido como el intervalo transcurrido desde que el apoderado solicita la matrícula hasta la emisión de la constancia definitiva. En el proceso As-Is, este indicador oscilaba entre 2 y 5 días hábiles (48 a 120 horas de atención), condicionado por la acumulación de papeles en el despacho de secretaría.")
    doc.add_bullet_item("Tasa de Reprocesos por Documentación Incompleta (TRD):", "Porcentaje de trámites que requerían una segunda o tercera visita del usuario a la ventanilla debido a la falta de requisitos claros o pérdida de formatos. Este indicador alcanzó un alarmante 35.4% durante la campaña de matrícula anterior, evidenciando un costo operativo redundante tanto para el colegio como para las familias.")

    # =========================================================================
    # CAPÍTULO II: EVALUACIÓN DE VIABILIDAD (ERP vs. CRM)
    # =========================================================================
    doc.add_heading1("Capítulo II: Evaluación de Viabilidad y Selección de la Solución de Software", page_break_before=True)
    
    doc.add_heading2("2.1 Justificación Teórica: ¿Por qué un ERP y no un CRM para el Colegio?")
    doc.add_paragraph(
        "En la Actividad 2 del curso se abordó un debate metodológico esencial: la elección entre una plataforma de Planificación de Recursos "
        "Empresariales (ERP) o un sistema de Gestión de Relaciones con Clientes (CRM). Desde el punto de vista de la ingeniería de software y "
        "la teoría de sistemas de información, la naturaleza ontológica de las operaciones de Excelencia Seruna S.R.L. exige indudablemente un ERP:",
        align='both'
    )
    doc.add_paragraph(
        "Un CRM (Customer Relationship Management) tiene como foco primordial el ciclo comercial externo: prospección de clientes potenciales "
        "(leads), automatización de embudos de conversión (funnels de venta), marketing digital omnicanal y retención postventa. Sin embargo, "
        "en una institución educativa formal, el padre de familia que solicita matrícula no es un prospecto flotante al que se le deba realizar "
        "un seguimiento publicitario; es un usuario que formaliza un contrato educativo y cuyos datos deben articularse de inmediato con "
        "los registros académicos, asignación de aulas, listas de asistencia, control de calificaciones y emisión de carnés.",
        align='both'
    )
    doc.add_paragraph(
        "Por el contrario, un ERP (Enterprise Resource Planning) en su vertiente verticalizada como Sistema de Información Estudiantil "
        "(SIS - Student Information System) integra los recursos humanos (docentes), los procesos operativos centrales (matrícula, planes de "
        "estudio, cronogramas), el seguimiento diario (asistencia escolar) y la entrega del servicio (evaluaciones y boletas de notas) sobre una "
        "única fuente de verdad transaccional relacional. El ERP resuelve de raíz la duplicidad y fragmentación de datos diagnosticada en el Capítulo I.",
        align='both'
    )

    doc.add_heading2("2.2 Benchmarking de Alternativas de Software")
    doc.add_paragraph(
        "Se evaluaron rigurosamente tres plataformas de código abierto reconocidas a nivel mundial en contraste con la propuesta de desarrollar "
        "una solución web especializada a medida basada en tecnologías modernas de la web.",
        align='both'
    )

    headers_t2 = ["Criterio de Evaluación", "ERPNext + Education", "Odoo Community", "Dolibarr ERP", "Solución Web a Medida (Propuesta)"]
    rows_t2 = [
        ["Módulo Educativo Nativo", "Sí, aplicación oficial 'Education' con programas, cursos y alumnos.", "No nativo; requiere módulos de terceros (OCA) de calidad variable.", "No nativo; solo extensiones externas muy limitadas.", "Sí, diseñado 100% para la realidad escolar y preuniversitaria peruana."],
        ["Costo de Licencia", "Gratuito (Licencia GNU GPL).", "Gratuito en Community (la versión Enterprise es de pago).", "Gratuito (Licencia GNU GPL).", "Cero costo de licenciamiento de software."],
        ["Portal de Estudiantes / Padres", "Incluido en Frappe Portal, pero con interfaz rígida y administrativa.", "Limitado en Community; interfaz responsiva completa reservada a Enterprise.", "Muy básico y rudimentario, poco amigable para menores.", "Portales independientes, modernos e hiper-personalizados para cada rol."],
        ["Facilidad de Personalización", "Media; depende de la curva del framework Frappe (Python / MariaDB).", "Baja-Media; arquitectura compleja basada en Python y PostgreSQL.", "Alta en PHP antiguo, pero código base monolítico y desactualizado.", "Máxima; código Next.js / TypeScript totalmente modular y controlado."],
        ["Consumo de Recursos en Servidor", "Alto; exige servidor dedicado con Redis, Celery, Node y MariaDB.", "Alto; motor PostgreSQL con workers de memoria exigentes.", "Bajo; opera en servidores Apache/PHP compartidos tradicionales.", "Excelente; stack Node.js ligero, altamente eficiente y escalable en la nube."],
        ["Adecuación al Modelo del Colegio", "Alta para universidades, media para colegios peruanos (bimestres).", "Media; requiere parametrizaciones profundas para colegios.", "Media-Baja; enfocado en comercio y almacén tradicional.", "Óptima; adaptado a bimestres, tutores, asistencias y fichas en PDF."]
    ]
    doc.add_apa_table("2", "Matriz Comparativa de Alternativas de Software ERP para Excelencia Seruna S.R.L.", headers_t2, rows_t2, "Elaboración propia adaptada del Primer Avance del Proyecto ERP/CRM (2026).")

    doc.add_heading2("2.3 Análisis Comparativo del Modelo de Despliegue: On-Premise vs. Cloud VPS")
    doc.add_paragraph(
        "La infraestructura física de servidores condiciona la viabilidad operativa y la continuidad del negocio. Se contrastaron los "
        "dos esquemas clásicos de arquitectura de implementación:",
        align='both'
    )

    headers_t3 = ["Criterio", "Despliegue On-Premise (Servidor Local en Sede)", "Despliegue Cloud en Servidor Privado Virtual (VPS)"]
    rows_t3 = [
        ["Inversión Inicial en Hardware", "Elevada (S/ 3,600 a S/ 6,100): Servidor en torre/rack, batería UPS, discos NAS.", "Baja (S/ 0 en equipos): Se contrata infraestructura como servicio (IaaS)."],
        ["Costos Recurrentes", "Consumo eléctrico continuo 24/7, aire acondicionado y mantenimiento físico.", "Mensualidad fija del VPS (aprox. S/ 35 a S/ 60 mensuales)."],
        ["Disponibilidad y Contingencia", "Vulnerable a cortes de fluido eléctrico en Juliaca y caídas de la red local.", "Alta disponibilidad (SLA 99.9%) garantizada en centros de datos profesionales."],
        ["Acceso Remoto para Apoderados", "Complejo: exige solicitar IP pública fija a Fibramas, configurar NAT y firewall.", "Nativo: accesible desde internet bajo dominio seguro con certificado SSL gratuito."],
        ["Gestión de Respaldos", "Manual o scripts locales expuestos a fallos en el mismo predio institucional.", "Automatizado: snapshots periódicos del proveedor y copias remotas cifradas."],
        ["Escalabilidad de Recursos", "Rígida: aumentar RAM o disco exige comprar componentes físicos y detener el servidor.", "Flexible: escalamiento vertical de vCPU, RAM y almacenamiento SSD NVMe en segundos."]
    ]
    doc.add_apa_table("3", "Comparativo de Modelos de Despliegue: On-Premise vs. Cloud VPS", headers_t3, rows_t3, "Elaboración propia a partir del estudio de infraestructura del proyecto (2026).")

    doc.add_paragraph(
        "Conclusión del modelo de despliegue: Se concluye que un despliegue On-Premise no tiene justificación técnica ni financiera para una "
        "organización de 15 trabajadores. Un servidor físico representaría un gasto de capital (CapEx) improductivo y sumaría una pesada carga "
        "de administración física al personal de TI. Por ende, la alternativa de Cloud VPS es la más proporcional, económica y segura.",
        align='both'
    )

    doc.add_heading2("2.4 Análisis del Costo Total de Propiedad (TCO) y Realidad del Código Abierto")
    doc.add_paragraph(
        "Uno de los aportes más relevantes de la Actividad 2 fue desmitificar la premisa de que 'el software de código abierto es costo cero'. "
        "Aunque no existan cobros por licencias de usuario (como ocurriría en licencias propietarias de Microsoft Dynamics o SAP), el costo "
        "real se traslada hacia la ingeniería de implementación, la infraestructura en la nube, la adaptación local y la capacitación continua.",
        align='both'
    )

    headers_t4 = ["Costo Oculto Identificado", "Descripción Técnica", "Impacto Operativo y Financiero"]
    rows_t4 = [
        ["Mano de Obra Técnica", "Configuración de esquemas, adaptación de formularios, validaciones y pruebas.", "Horas invertidas por los practicantes y el Jefe de Área de TI."],
        ["Infraestructura y Alojamiento", "Contratación de VPS en la nube, registro de dominio institucional y SSL.", "Desembolso mensual y anual en dólares o moneda nacional."],
        ["Localización Normativa", "Adaptación de actas al sistema educativo peruano (notas bimestrales, MINEDU).", "Requiere diseño a medida para no depender de estándares extranjeros."],
        ["Migración de Datos Históricos", "Limpieza de las hojas de Excel actuales, normalización e importación SQL.", "Esfuerzo analítico para depurar inconsistencias y duplicados."],
        ["Capacitación de Usuarios", "Entrenamiento a la secretaria, director, docentes de aula y orientación a padres.", "Tiempo de adaptación y curva de aprendizaje durante el inicio de ciclo."]
    ]
    doc.add_apa_table("4", "Análisis de Costos Ocultos de la Solución de Software", headers_t4, rows_t4, "Elaboración propia basada en la evaluación de TCO del proyecto (2026).")

    doc.add_heading2("2.5 Presupuesto Estimado y Análisis Económico-Financiero")
    doc.add_paragraph(
        "Se estructuró un presupuesto realista bajo supuestos de máxima austeridad y eficiencia de recursos para el primer año de operación:",
        align='both'
    )

    headers_t5 = ["Concepto de Inversión Inicial (Desembolso en Efectivo)", "Costo Mínimo (S/)", "Costo Máximo (S/)"]
    rows_t5 = [
        ["Licencia de Software (Código Abierto / Propiedad Interna)", "0.00", "0.00"],
        ["Dominio Institucional (.pe o .edu.pe) por el primer año", "50.00", "100.00"],
        ["Certificado de Seguridad SSL (Let's Encrypt)", "0.00", "0.00"],
        ["Unidad Externa de Respaldo Local (Disco Duro Externo 1 TB)", "150.00", "250.00"],
        ["Consultoría y Asesoría Técnica Especializada (10 a 15 horas)", "500.00", "1,000.00"],
        ["Materiales de Capacitación y Manuales de Usuario", "0.00", "100.00"],
        ["TOTAL DESEMBOLSO INICIAL", "700.00", "1,450.00"]
    ]
    doc.add_apa_table("5", "Presupuesto de Inversión Inicial en Efectivo para el Sistema ERP", headers_t5, rows_t5, "Tipo de cambio referencial: S/ 3.50 por USD.")

    headers_t6 = ["Concepto Recurrente Mensual", "Mensual Mínimo (S/)", "Mensual Máximo (S/)", "Anual Mínimo (S/)", "Anual Máximo (S/)"]
    rows_t6 = [
        ["Servidor Cloud VPS (2 vCPU, 8 GB RAM, 100 GB NVMe)", "35.00", "60.00", "420.00", "720.00"],
        ["Almacenamiento de Respaldo Remoto en la Nube", "0.00", "15.00", "0.00", "180.00"],
        ["TOTAL RECURRENTE OPERATIVO", "35.00", "75.00", "420.00", "900.00"]
    ]
    doc.add_apa_table("6", "Costos Recurrentes de Infraestructura Cloud", headers_t6, rows_t6, "Considera planes promocionales y renovación de servidores VPS.")

    doc.add_paragraph(
        "Asimismo, se valorizó el costo de la mano de obra interna del equipo de TI asignando una tarifa referencial de S/ 15.00 por hora técnica. "
        "La fase de desarrollo y migración demanda entre 60 y 100 horas (S/ 900 a S/ 1,500), mientras que el soporte y mantenimiento preventivo "
        "anual representa 72 horas al año (S/ 1,080). El costo total consolidado del primer año se sitúa entre S/ 3,100.00 y S/ 4,930.00, con un "
        "desembolso real en efectivo de únicamente S/ 1,120.00 a S/ 2,350.00, garantizando una viabilidad económica inmejorable.",
        align='both'
    )

    # =========================================================================
    # CAPÍTULO III: METODOLOGÍA DE DESARROLLO DE SOFTWARE: SCRUM
    # =========================================================================
    doc.add_heading1("Capítulo III: Metodología de Desarrollo y Gestión del Proyecto", page_break_before=True)
    
    doc.add_heading2("3.1 Justificación del Marco Ágil Scrum")
    doc.add_paragraph(
        "Frente a metodologías tradicionales secuenciales (como el modelo en Cascada), el desarrollo del sistema ERP para Excelencia Seruna "
        "adoptó el marco ágil Scrum. Esta decisión se fundamenta en las características dinámicas del entorno educativo: los requisitos de secretaría "
        "y dirección evolucionaban conforme se presentaban prototipos interactivos, el equipo de desarrollo operaba con recursos reducidos y existía "
        "la necesidad ineludible de liberar incrementos de software funcionales (MVP - Minimum Viable Product) en periodos breves para validar la matrícula.",
        align='both'
    )
    doc.add_paragraph(
        "Scrum propició un proceso de inspección y adaptación constante, mitigando el riesgo de desviaciones arquitectónicas y asegurando que "
        "la retroalimentación del personal administrativo se incorporara de inmediato en el backlog de la siguiente iteración.",
        align='both'
    )

    doc.add_heading2("3.2 Estructura y Asignación de Roles en el Equipo Scrum")
    doc.add_paragraph(
        "El equipo de trabajo se organizó de acuerdo a los roles fundamentales definidos en la Guía Oficial de Scrum (Schwaber & Sutherland, 2020):",
        align='both'
    )
    doc.add_bullet_item("Product Owner (Dueño del Producto):", "Representado por la Dirección General y la Jefatura de la Oficina de TI (Ing. Juan Alberto Quispe Pinto). Responsable de maximizar el valor del software, definir la visión del producto y priorizar los elementos de la Pila de Producto según el impacto en la operación del colegio.")
    doc.add_bullet_item("Scrum Master:", "Asumido de forma rotativa y coordinada por el estudiante José Antonio Laurente Colorado, velando por el cumplimiento de los eventos ágiles, eliminando impedimentos técnicos y fomentando la colaboración efectiva.")
    doc.add_bullet_item("Developers (Equipo de Desarrollo Multifuncional):", "Integrado por Roy Cristian Puma Apaza (Arquitectura, Base de Datos MySQL y Backend), José Antonio Laurente Colorado (Frontend React, Tailwind CSS y componentes UI) y Leo Mael Chacca Charca (Validaciones, Integración de APIs, Seguridad y Pruebas).")

    doc.add_heading2("3.3 Pila de Producto (Product Backlog) e Historias de Usuario")
    doc.add_paragraph(
        "Los requerimientos del sistema fueron descompuestos en Historias de Usuario (HU) orientadas al valor, redactadas siguiendo el formato "
        "estándar 'Como [rol], quiero [acción], para [beneficio]', y acotadas mediante Criterios de Aceptación bajo el lenguaje declarativo Gherkin (Given-When-Then).",
        align='both'
    )

    headers_t7 = ["ID", "Historia de Usuario", "Criterios de Aceptación (Gherkin)", "Prioridad", "Sprint"]
    rows_t7 = [
        ["HU-01", "Como administrador, quiero iniciar sesión de forma segura para acceder al panel directivo.", "DADO que ingreso correo y clave válidos, CUANDO pulso 'Iniciar Sesión', ENTONCES accedo a /admin/dashboard con cookie HTTP-Only.", "Alta", "Sprint 1"],
        ["HU-02", "Como director, quiero visualizar métricas globales en un dashboard para tomar decisiones operativas.", "DADO el panel de inicio, CUANDO carga la vista, ENTONCES muestra totales en vivo de docentes, estudiantes, cursos y avisos.", "Alta", "Sprint 1"],
        ["HU-03", "Como secretaria, quiero buscar estudiantes por DNI o apellido para iniciar su matrícula.", "DADO el buscador en /admin/enrollment, CUANDO digito el DNI, ENTONCES lista los datos del alumno y apoderado sin recargar la página.", "Crítica", "Sprint 2"],
        ["HU-04", "Como secretaria, quiero matricular al alumno en sus cursos asignados y generar su ficha oficial en PDF.", "DADO un alumno seleccionado, CUANDO elijo las materias y guardo, ENTONCES emite la ficha PDF membretada con firmas oficiales.", "Crítica", "Sprint 2"],
        ["HU-05", "Como administrador, quiero asignar docentes a asignaturas específicas para organizar la carga horaria.", "DADO el módulo /admin/course-assignment, CUANDO selecciono un profesor, ENTONCES puedo asignarle o retirarle cursos con 1 clic.", "Alta", "Sprint 2"],
        ["HU-06", "Como docente, quiero registrar la asistencia diaria de mis alumnos con estados presentes, tardanzas o faltas.", "DADO mi salón asignado, CUANDO marco la asistencia del día, ENTONCES se consolida en la BD registrando fecha y hora exacta.", "Alta", "Sprint 3"],
        ["HU-07", "Como docente, quiero ingresar calificaciones bimestrales por criterios para emitir reportes académicos.", "DADO un curso seleccionado, CUANDO cargo notas por competencia, ENTONCES se calculan automáticamente los promedios ponderados.", "Alta", "Sprint 3"],
        ["HU-08", "Como estudiante, quiero consultar mis calificaciones y récord de asistencia para monitorear mi rendimiento.", "DADO que inicio sesión como alumno, CUANDO voy a /student/grades, ENTONCES visualizo mis notas por bimestre y comentarios.", "Media", "Sprint 4"],
        ["HU-09", "Como apoderado, quiero recibir avisos y noticias institucionales para estar informado de eventos y fechas límite.", "DADO el portal público o del alumno, CUANDO secretaría publica una circular, ENTONCES aparece en el muro con badge de urgencia.", "Media", "Sprint 4"],
        ["HU-10", "Como administrador, quiero generar carnés estudiantiles con código QR para el control de acceso al colegio.", "DADO un alumno matriculado, CUANDO pulso 'Generar Carné', ENTONCES crea una credencial PDF con foto, código y datos del tutor.", "Media", "Sprint 4"]
    ]
    doc.add_apa_table("7", "Pila de Producto Priorizada (Product Backlog) del Sistema ERP", headers_t7, rows_t7, "Definición acordada con el Product Owner y evaluada en sesiones de refinamiento.")

    doc.add_heading2("3.4 Planificación y Ejecución de Sprints")
    doc.add_paragraph(
        "El ciclo de vida del proyecto se estructuró en cuatro sprints de dos semanas cada uno, asegurando un progreso incremental:",
        align='both'
    )
    doc.add_bullet_item("Sprint 1 (Semanas 1-2) - Cimiento Arquitectónico y Seguridad:", "Diseño del modelo entidad-relación en MySQL, configuración inicial del repositorio Next.js 15 con TypeScript, diseño del sistema de autenticación centralizado (`/api/login`), middleware de protección de rutas y maquetación de la Landing Page con la paleta de colores institucional (Granate y Dorado de la insignia).")
    doc.add_bullet_item("Sprint 2 (Semanas 3-4) - Núcleo de Matrícula y Asignación Académica:", "Implementación del módulo de registro de estudiantes y docentes, pantalla de búsqueda interactiva en `/admin/enrollment`, lógica de validación de vacantes por nivel/grado/sección, motor de renderizado de Fichas Oficiales de Matrícula en PDF mediante jsPDF, y módulo administrativo de asignación de cursos (`/admin/course-assignment`).")
    doc.add_bullet_item("Sprint 3 (Semanas 5-6) - Gestión Académica Operativa (Asistencias y Notas):", "Desarrollo del módulo de toma de asistencia para docentes (`/teacher/attendance`), lógica de cálculo de porcentajes de inasistencia, módulo de registro de calificaciones bimestrales (`/teacher/grades`), cálculo automático de promedios ponderados y modelado exploratorio para la integración de visión por computadora (reconocimiento facial con `face-api.js`).")
    doc.add_bullet_item("Sprint 4 (Semanas 7-8) - Portales de Usuario, Reportes y Despliegue en Servidor:", "Desarrollo de los portales de autoservicio para estudiantes (`/student/*`), generador de credenciales/carnés estudiantiles con código QR, módulo de comunicados y avisos institucionales, pruebas de integración UAT, corrección de defectos y despliegue final en servidor VPS bajo FastPanel y Nginx.")

    doc.add_heading2("3.5 Ceremonias Ágiles y Aseguramiento de Calidad")
    doc.add_paragraph(
        "Se mantuvieron las cuatro reuniones formales de Scrum: Planificación del Sprint (Sprint Planning) al inicio de cada ciclo; reuniones "
        "diarias de sincronización (Daily Stand-up) de 15 minutos en el laboratorio de cómputo o virtualmente; Revisión del Sprint (Sprint Review) "
        "con presencia de secretaría para validar los entregables visuales; y Retrospectiva del Sprint (Sprint Retrospective) para identificar "
        "cuellos de botella técnicos en la base de datos o en la maquetación de componentes.",
        align='both'
    )

    # =========================================================================
    # CAPÍTULO IV: ARQUITECTURA DEL SISTEMA Y DISEÑO TÉCNICO
    # =========================================================================
    doc.add_heading1("Capítulo IV: Arquitectura del Software y Diseño Técnico", page_break_before=True)
    
    doc.add_heading2("4.1 Patrón Arquitectónico por Capas (Layered Architecture)")
    doc.add_paragraph(
        "Para garantizar alta cohesión, bajo acoplamiento y facilidad de mantenimiento a largo plazo, el sistema adopta una "
        "Arquitectura por Capas Desacoplada sobre una topología cliente-servidor web integrada en Next.js:",
        align='both'
    )
    doc.add_bullet_item("Capa de Presentación (UI / Client Layer):", "Construida bajo el paradigma de Componentes Reactivos en el cliente (`use client`). Gestiona la interacción con el usuario mediante vistas modularizadas según el rol (`/admin`, `/teacher`, `/student`). Utiliza Tailwind CSS y la suite accesible Radix UI / shadcn/ui para garantizar responsividad en computadoras de escritorio, tablets y dispositivos móviles.")
    doc.add_bullet_item("Capa de Lógica de Negocio y Control (Service & API Layer):", "Encapsulada en Custom Hooks de React (ej. `useEnrollment`, `useStudents`, `useCourses`, `useAuth`) en el lado del navegador, y en endpoints de servidor (Next.js API Routes y Server Handlers en `pages/api/*`). Valida reglas institucionales, verifica permisos de rol y procesa la data antes de enviarla a la base de datos.")
    doc.add_bullet_item("Capa de Acceso a Datos y Persistencia (Data Persistence Layer):", "Administrada centralmente por un pool de conexiones optimizado en `src/lib/db.ts` utilizando el driver de alto rendimiento `mysql2/promise`. Esta capa abstrae la ejecución de consultas DDL y DML garantizando transacciones atómicas bajo el estándar ACID (Atomicidad, Consistencia, Aislamiento y Durabilidad).")

    doc.add_heading2("4.2 Pila Tecnológica (Tech Stack) y Justificación de Ingeniería")
    doc.add_paragraph(
        "Cada componente tecnológico del ecosistema fue seleccionado rigurosamente en función de criterios de rendimiento, seguridad y madurez:",
        align='both'
    )
    doc.add_bullet_item("Next.js 15 (Framework Full-stack React):", "Permite unificar en una sola base de código el desarrollo frontend y los servicios backend mediante API Routes. Su sistema de empaquetado optimizado (Turbopack) y separación estricta de rutas agiliza el despliegue y reduce el tamaño de los bundles de JavaScript a menos de 180 KB por página.")
    doc.add_bullet_item("TypeScript 5.x:", "Aporta tipado estático estricto en tiempo de desarrollo. En un sistema educativo donde se procesan identificadores alfanuméricos de alumnos, notas bimestrales y estados de asistencia, TypeScript previene errores en tiempo de compilación y facilita el refactorizado seguro.")
    doc.add_bullet_item("MySQL 8.x con driver mysql2:", "Motor de base de datos relacional open source de referencia en la industria. Proporciona soporte nativo para campos tipo JSON (utilizados para configuraciones dinámicas y descriptores biométricos), integridad referencial mediante claves foráneas y alta velocidad de lectura con índices B-Tree.")
    doc.add_bullet_item("Tailwind CSS + shadcn/ui:", "Framework de utilidades CSS que permite un diseño visual personalizado sin sobrecargar el DOM. Se configuraron variables HSL institucionales en `globals.css` para reflejar con precisión el Granate (`#721828`) y el Dorado (`#D4AF37`) de la insignia institucional de Excelencia Seruna.")
    doc.add_bullet_item("jsPDF y AutoTable:", "Librería del lado del cliente para la composición vectorial y renderizado de documentos oficiales en PDF (Fichas de Matrícula, Carnés estudiantiles y Reportes de notas), eliminando la carga de renderizado en el servidor.")

    doc.add_heading2("4.3 Diseño del Esquema Relacional de Base de Datos")
    doc.add_paragraph(
        "La base de datos relacional (denominada `sofia_local` / `excelencia_db`) se encuentra normalizada en Tercera Forma Normal (3FN), "
        "eliminando redundancias y garantizando la consistencia transaccional. A continuación se resume la estructura de sus entidades principales:",
        align='both'
    )

    headers_t8 = ["Tabla Relacional", "Clave Primaria (PK)", "Claves Foráneas (FK)", "Propósito y Descripción Operativa"]
    rows_t8 = [
        ["usuarios", "id (INT AUTO)", "identificador (Ref. profesores/estudiantes)", "Control central de autenticación, hash de contraseña, rol (admin, profesor, estudiante) y estado."],
        ["estudiantes", "id (VARCHAR 20)", "id_clase (Ref. clases)", "Registro maestro de alumnos: DNI, nombres, apellidos, nivel, grado, sección, dirección y datos completos del apoderado."],
        ["profesores", "id (VARCHAR 20)", "Ninguna", "Directorio docente: datos personales, correo institucional, especialidad pedagógica y teléfono de contacto."],
        ["cursos", "id (VARCHAR 20)", "id_instructor (Ref. profesores)", "Catálogo de asignaturas: código oficial, nombre de la materia, horas, capacidad y docente asignado."],
        ["estudiantes_cursos", "id (INT AUTO)", "id_estudiante, id_curso", "Matriz de matrícula relacional: vincula a cada alumno con sus asignaturas cursadas en el ciclo."],
        ["registros_asistencia", "id (INT AUTO)", "id_estudiante, id_curso", "Pase de lista diario: fecha, hora de marcación, estado (Presente, Tardanza, Falta, Justificado) y observador."],
        ["notas_bimestre", "id (INT AUTO)", "id_estudiante, id_curso", "Consolidado de calificaciones por periodo: notas de los cuatro bimestres, ponderaciones y promedio final."],
        ["comunicados", "id (INT AUTO)", "Ninguna", "Muro de avisos: título, cuerpo, fecha de emisión, remitente y nivel de prioridad (urgente, informativo, normal)."]
    ]
    doc.add_apa_table("8", "Diccionario de Datos del Esquema Relacional del ERP", headers_t8, rows_t8, "Esquema extraído del script de migración SQL institucional (2026).")

    doc.add_heading2("4.4 Seguridad, Cifrado y Control de Acceso Basado en Roles (RBAC)")
    doc.add_paragraph(
        "La seguridad de la información constituye un requerimiento no funcional crítico. El sistema implementa un esquema multicapa de protección:",
        align='both'
    )
    doc.add_bullet_item("Cifrado Criptográfico de Contraseñas:", "Se emplea el algoritmo `bcryptjs` con un factor de trabajo (salt rounds) de 10. Las contraseñas en texto claro nunca se almacenan ni se transmiten en logs; el endpoint de autenticación compara hashes criptográficos mediante funciones de tiempo constante para prevenir ataques de temporización.")
    doc.add_bullet_item("Gestión Segura de Sesiones con Cookies HTTP-Only:", "Al completar un inicio de sesión exitoso en `/api/login`, el servidor emite una cookie denominada `auth_token` con los atributos `httpOnly: true` (inaccesible mediante JavaScript en el navegador, mitigando ataques Cross-Site Scripting - XSS), `sameSite: 'strict'` (protección contra Cross-Site Request Forgery - CSRF) y `path: '/'`.")
    doc.add_bullet_item("Control de Acceso Basado en Roles (RBAC):", "El componente `<ProtectedRoute allowedRoles={['...']}>` y el middleware de Next.js interceptan cada petición de navegación. Si un usuario con rol 'profesor' o 'estudiante' intenta acceder manualmente a rutas administrativas restringidas (`/admin/*`), el sistema bloquea la renderización y redirige al panel correspondiente a su jerarquía.")
    doc.add_bullet_item("Recuperación de Contraseñas por Tokens OTP:", "Para mitigar incidentes de bloqueo de cuentas, se implementó un flujo de recuperación mediante códigos temporales de un solo uso (One-Time Password - OTP) con expiración a los 15 minutos, validados en `/verify-otp` antes de permitir la redefinición en `/reset-password`.")

    # =========================================================================
    # CAPÍTULO V: IMPLEMENTACIÓN Y ESPECIFICACIÓN FUNCIONAL DE MÓDULOS
    # =========================================================================
    doc.add_heading1("Capítulo V: Implementación y Especificación Funcional de los Módulos", page_break_before=True)
    doc.add_paragraph(
        "A continuación se describe la implementación técnica de cada componente del sistema, documentando su comportamiento operativo "
        "y reservando las secciones correspondientes para la incorporación de las capturas de pantalla de la interfaz de usuario.",
        align='both'
    )

    doc.add_heading2("5.1 Identidad Institucional y Portal Público (Landing Page)")
    doc.add_paragraph(
        "El portal público (`/`) fue diseñado como la puerta de entrada a la institución, integrando los colores corporativos Granate y Dorado "
        "extraídos del escudo oficial. Incluye una barra de navegación con el componente `InstitutionalLogo`, una sección Hero con la fotografía "
        "real de los estudiantes en aula, indicadores de sedes (Juliaca y Puno), pilares institucionales (excelencia preuniversitaria, plana docente) "
        "y un carrusel interactivo de instalaciones educativas.",
        align='both'
    )
    doc.add_apa_figure_placeholder(
        "1", 
        "Página de Inicio Institucional (Landing Page) de Excelencia Seruna", 
        "Pegar aquí la captura de pantalla de la Landing Page principal mostrando la fotografía del aula, la insignia institucional, los pilares de formación y la barra de navegación superior.",
        "Captura tomada del entorno de ejecución local en resolución 1920x1080px."
    )

    doc.add_heading2("5.2 Módulo de Autenticación y Control de Acceso")
    doc.add_paragraph(
        "La interfaz de inicio de sesión (`/login`) presenta un diseño simétrico con tarjeta sombreada de doble columna. En el sector izquierdo "
        "se ubica el formulario con validaciones instantáneas, soporte para alternar visibilidad de contraseña y botón de acceso en granate institucional. "
        "En el sector derecho se exhibe la imagen oficial del aula con el distintivo de las sedes Juliaca y Puno.",
        align='both'
    )
    doc.add_apa_figure_placeholder(
        "2", 
        "Módulo de Autenticación Unificado (Login)", 
        "Pegar aquí la captura de pantalla del formulario de Login (/login) mostrando los campos de correo institucional, contraseña, botón estilizado y la columna lateral con la fotografía del aula.",
        "Interfaz desarrollada con Next.js y Tailwind CSS conectada al endpoint de verificación segura."
    )

    doc.add_heading2("5.3 Panel de Control y Métricas de Gestión (Dashboard Directivo)")
    doc.add_paragraph(
        "El panel de administración (`/admin/dashboard`) centraliza el monitoreo operativo de la institución. Cuenta con un banner institucional "
        "superior con degradado granate, distintivo de sedes y cuatro tarjetas de métricas en vivo (KPIs) conectadas a la base de datos MySQL: "
        "total de docentes registrados, estudiantes activos, cursos creados y avisos institucionales publicados. Asimismo, integra un calendario de "
        "asistencia diaria, registro de actividades recientes y bloc de notas administrativo.",
        align='both'
    )
    doc.add_apa_figure_placeholder(
        "3", 
        "Dashboard Administrativo Principal (/admin/dashboard)", 
        "Pegar aquí la captura de pantalla del panel directivo mostrando el banner superior de Excelencia Seruna, las tarjetas métricas (Docentes, Estudiantes, Cursos, Avisos) y el calendario de asistencia.",
        "Métricas consolidadas en tiempo real mediante consultas relacionales a MySQL."
    )

    doc.add_heading2("5.4 Módulo de Matrícula Escolar y Emisión Automatizada de Fichas en PDF")
    doc.add_paragraph(
        "El módulo de matrícula (`/admin/enrollment`) materializa la solución a la problemática analizada en la Actividad 1. La secretaria dispone "
        "de un buscador por DNI o nombres con autocompletado en tiempo real. Al seleccionar al estudiante, el sistema recupera sus datos personales, "
        "la información de contacto del tutor y consulta dinámicamente las asignaturas disponibles correspondientes a su nivel y grado que aún no hayan sido cursadas.",
        align='both'
    )
    doc.add_apa_figure_placeholder(
        "4", 
        "Búsqueda y Selección de Cursos en el Módulo de Matrícula", 
        "Pegar aquí la captura de pantalla del módulo /admin/enrollment mostrando el buscador de alumnos, los datos del estudiante seleccionado y la lista de checkboxes de cursos disponibles.",
        "Lógica implementada mediante el hook useEnrollment con validación de asignaturas ya inscritas."
    )
    doc.add_paragraph(
        "Una vez confirmada la inscripción, el sistema activa el botón 'Imprimir Ficha', ejecutando el motor cliente jsPDF. La ficha generada "
        "incorpora membrete institucional oficial, datos del alumno y apoderado, tabla con el listado de materias y docentes, líneas para firmas "
        "de secretaría y apoderado, y pie de página con sello de validez institucional.",
        align='both'
    )
    doc.add_apa_figure_placeholder(
        "5", 
        "Ficha Oficial de Matrícula Generada en PDF", 
        "Pegar aquí la captura de pantalla del documento PDF generado de la Ficha de Matrícula mostrando el membrete granate de Excelencia Seruna, las tablas de cursos y las líneas de firma formal.",
        "Generación vectorial en el navegador con jsPDF y jsPDF-AutoTable."
    )

    doc.add_heading2("5.5 Módulo de Asignación Académica Docente")
    doc.add_paragraph(
        "En la ruta `/admin/course-assignment`, la dirección organiza la carga horaria del colegio. Al seleccionar un docente del listado, "
        "el sistema despliega en dos columnas los cursos actualmente a su cargo y los cursos vacantes disponibles en la malla curricular. Mediante "
        "botones de un clic, se actualiza la clave foránea `id_instructor` en la tabla `cursos`, asegurando que ningún profesor acceda a modificar "
        "esta asignación por su cuenta.",
        align='both'
    )
    doc.add_apa_figure_placeholder(
        "6", 
        "Módulo de Asignación de Cursos a Docentes (/admin/course-assignment)", 
        "Pegar aquí la captura de pantalla del panel de asignación académica mostrando el selector de profesores, la columna de cursos asignados y los cursos disponibles para vinculación.",
        "Módulo exclusivo de administración protegido bajo el componente ProtectedRoute."
    )

    doc.add_heading2("5.6 Módulo de Control de Asistencia y Estudio de Innovación Biométrica")
    doc.add_paragraph(
        "El módulo de asistencia permite a los docentes marcar lista diaria (`/teacher/attendance`) y a la dirección supervisar la puntualidad "
        "global (`/admin/attendance`). Como propuesta de innovación tecnológica altamente viable analizada para el colegio, se diseñó la "
        "incorporación de reconocimiento facial en el navegador utilizando la librería `face-api.js` (basada en redes neuronales convolucionales "
        "TinyFaceDetector y MobileNetV1).",
        align='both'
    )
    doc.add_paragraph(
        "A diferencia de soluciones que envían video continuo a costosos servidores con GPU, esta arquitectura extrae en el cliente un descriptor "
        "facial (vector matemático de 128 valores numéricos) a partir de la foto del alumno, almacenándolo en una columna `descriptor_facial` "
        "(tipo JSON/TEXT en MySQL). Al abrir la cámara web en el aula, el sistema solo carga los 30 vectores de ese salón específico y calcula "
        "la distancia euclidiana en milisegundos. Como alternativa de contingencia libre de falsos positivos, se integró lectura de código QR del carné.",
        align='both'
    )
    doc.add_apa_figure_placeholder(
        "7", 
        "Control de Asistencia Escolar y Prototipo de Detección de Rostro / QR", 
        "Pegar aquí la captura de pantalla de la pantalla de Asistencia mostrando la tabla de alumnos con sus estados (Presente, Tarde, Ausente) y el botón/modal de cámara para reconocimiento facial.",
        "Procesamiento biométrico local en el navegador del cliente para máxima privacidad de los menores."
    )

    doc.add_heading2("5.7 Módulo de Calificaciones Bimestrales y Actas Académicas")
    doc.add_paragraph(
        "En `/teacher/grades` y `/admin/qualifications`, los profesores cargan notas parciales y bimestrales en una grilla dinámica. El sistema "
        "valida que las notas se ubiquen en la escala vigesimal peruana (0 a 20), calcula promedios bimestrales de forma automática mediante "
        "fórmulas ponderadas y colorea en rojo los puntajes desaprobatorios (< 11). Desde esta vista, la dirección puede emitir libretas oficiales de notas en PDF.",
        align='both'
    )
    doc.add_apa_figure_placeholder(
        "8", 
        "Registro y Consolidación de Calificaciones Bimestrales (/teacher/grades)", 
        "Pegar aquí la captura de pantalla de la tabla de notas bimestrales mostrando los cursos, las notas ingresadas por criterio y los promedios finales calculados automáticamente.",
        "Validación numérica estricta mediante Zod y cálculos reactivos en el frontend."
    )

    doc.add_heading2("5.8 Portales Específicos por Rol: Docente y Estudiante")
    doc.add_paragraph(
        "Para garantizar transparencia y eliminar las filas en secretaría, se crearon portales independientes con menús laterales personalizados "
        "en granate institucional (`TeacherSidebar` y `StudentSidebar`). El docente visualiza sus horarios, alumnos a cargo y envía solicitudes "
        "de licencia laboral. El estudiante consulta su horario semanal, sus calificaciones en tiempo real, su récord de puntualidad y las circulares del colegio.",
        align='both'
    )
    doc.add_apa_figure_placeholder(
        "9", 
        "Portal del Docente y Cronograma de Horarios (/teacher/dashboard)", 
        "Pegar aquí la captura de pantalla del portal del profesor mostrando la barra lateral estilizada de Excelencia Seruna, el horario semanal de clases y el panel de tareas.",
        "Entorno exclusivo para la gestión de aula del profesorado."
    )
    doc.add_apa_figure_placeholder(
        "10", 
        "Portal de Autoservicio del Estudiante y Apoderado (/student/dashboard)", 
        "Pegar aquí la captura de pantalla del portal estudiantil mostrando el récord de calificaciones, estado de asistencia y muro de noticias escolares para la familia.",
        "Acceso directo y seguro que erradica la necesidad de consultas presenciales a secretaría."
    )

    # =========================================================================
    # CAPÍTULO VI: PRUEBAS, DESPLIEGUE Y EVALUACIÓN DE IMPACTO
    # =========================================================================
    doc.add_heading1("Capítulo VI: Pruebas, Despliegue y Evaluación de Impacto", page_break_before=True)
    
    doc.add_heading2("6.1 Estrategia de Pruebas y Aseguramiento de Calidad")
    doc.add_paragraph(
        "La verificación de la calidad del software se efectuó en tres niveles complementarios:",
        align='both'
    )
    doc.add_bullet_item("Pruebas Unitarias y de Tipado:", "Se ejecutó validación estática estricta con TypeScript (`npm run typecheck`), asegurando compatibilidad en modelos de datos, props de componentes y tipos de retorno en las consultas a la base de datos.")
    doc.add_bullet_item("Pruebas de Integración de Endpoints:", "Se validó el comportamiento del controlador de autenticación (`pages/api/login.ts`), inscripción de matrícula (`pages/api/estudiantes/inscripciones.ts`) y registro de asistencia frente a cargas masivas y excepciones SQL.")
    doc.add_bullet_item("Pruebas de Aceptación del Usuario (UAT):", "Se condujeron pruebas guiadas con el personal de secretaría y el Jefe de TI en la sede de Juliaca, evaluando la usabilidad de los formularios, la velocidad de respuesta del buscador y la legibilidad de las fichas PDF emitidas.")

    doc.add_heading2("6.2 Entorno de Despliegue en Servidor Cloud VPS")
    doc.add_paragraph(
        "Siguiendo la recomendación de la Actividad 2, el sistema fue desplegado en un Servidor Privado Virtual (VPS) en la nube corriendo "
        "Ubuntu Server 22.04 LTS, gestionado a través del panel de control FastPanel. Se configuró un servidor web Nginx como proxy inverso "
        "(Reverse Proxy) hacia la aplicación Next.js en ejecución mediante el gestor de procesos PM2, asegurando reinicios automáticos ante caídas. "
        "La base de datos MySQL opera con conexiones restringidas al localhost y se implementó un cron job para respaldos diarios automáticos con copia externa.",
        align='both'
    )

    doc.add_heading2("6.3 Evaluación Comparativa de Rendimiento (As-Is vs. To-Be)")
    doc.add_paragraph(
        "Los resultados obtenidos tras la puesta en marcha del sistema evidencian una transformación radical en la eficiencia operativa de la institución:",
        align='both'
    )

    headers_t9 = ["Métrica de Rendimiento / Proceso", "Situación Inicial As-Is (Manual / Excel)", "Situación Lograda To-Be (Sistema ERP)", "Impacto / Mejora Obtenida"]
    rows_t9 = [
        ["Tiempo de Ciclo de Matrícula", "2 a 5 días hábiles (48 a 120 horas).", "Menos de 3 minutos por estudiante.", "Reducción del 96% en el tiempo de formalización."],
        ["Tasa de Reprocesos por Faltantes", "35.4% de los trámites observados.", "0% (Validación digital obligatoria de campos).", "Eliminación total de viajes repetidos a secretaría."],
        ["Generación de Constancia de Matrícula", "Manual en Word/máquina (15 a 30 minutos).", "Instantánea (1 clic) en PDF oficial.", "Ahorro de horas hombre del personal de secretaría."],
        ["Disponibilidad de Información a Padres", "Nula; requería llamadas o acudir a la sede.", "24/7 mediante el portal web de estudiantes.", "Transparencia informativa y fidelización del apoderado."],
        ["Seguridad y Privacidad de Datos", "Archivos Excel locales desprotegidos y papel.", "Base de datos relacional MySQL con RBAC y SSL.", "Cumplimiento de la Ley N.º 29733 de Datos Personales."],
        ["Consolidado de Notas y Asistencias", "Cálculos manuales en Excel con riesgo de error.", "Cálculo matemático automático en tiempo real.", "Cero errores de cálculo en promedios y reportes."]
    ]
    doc.add_apa_table("9", "Matriz Comparativa de Rendimiento: Proceso As-Is vs. Sistema ERP To-Be", headers_t9, rows_t9, "Datos recopilados en las pruebas piloto de la Oficina de TI (2026).")

    doc.add_heading2("6.4 Análisis de Cumplimiento Normativo (Ley N.º 29733)")
    doc.add_paragraph(
        "El sistema cumple rigurosamente con los principios de la Ley de Protección de Datos Personales del Perú: principio de finalidad "
        "(los datos solo se usan para fines pedagógicos y administrativos), principio de seguridad (cifrado bcrypt, cookies httpOnly y SSL) "
        "y principio de confidencialidad (estricta segregación por roles para que ningún alumno pueda ver los datos de otro compañero).",
        align='both'
    )

    # =========================================================================
    # CAPÍTULO VII: CONCLUSIONES Y RECOMENDACIONES
    # =========================================================================
    doc.add_heading1("Capítulo VII: Conclusiones y Recomendaciones", page_break_before=True)
    
    doc.add_heading2("7.1 Conclusiones")
    doc.add_bullet_item("Alineación Estratégica ERP vs. CRM:", "Se demostró que la gestión operativa de una institución educativa se enmarca plenamente en el dominio de un ERP y no de un CRM. Mientras este último se limita a la prospección comercial, el ERP integra y orquesta la matrícula, los docentes, la asistencia diaria y las calificaciones escolares sobre un núcleo relacional unificado.")
    doc.add_bullet_item("Eliminación de la Brecha Operativa:", "La transición del modelo manual As-Is (documentado en la Actividad 1) hacia la plataforma To-Be redujo el tiempo de ciclo de matrícula de varios días a menos de 3 minutos, erradicó por completo los reprocesos por pérdida documental y dotó a los apoderados de trazabilidad inmediata.")
    doc.add_bullet_item("Idoneidad de la Pila Tecnológica:", "La combinación de Next.js 15, TypeScript y MySQL demostró ser altamente superior a la implementación de suites monolíticas genéricas (como ERPNext u Odoo), brindando portales ligeros, adaptados a la realidad escolar peruana, con cero costos de licenciamiento y bajo consumo de recursos en servidores VPS.")
    doc.add_bullet_item("Efectividad del Marco Ágil Scrum:", "La metodología Scrum permitió al equipo de practicantes de Ingeniería de Sistemas entregar un producto de software robusto y funcional en cuatro sprints, integrando la retroalimentación de la dirección escolar y consolidando la identidad visual corporativa de Excelencia Seruna.")

    doc.add_heading2("7.2 Recomendaciones")
    doc.add_bullet_item("Fase 2 de Implementación (Cobranzas y Pensiones):", "Se recomienda incorporar en el siguiente sprint el módulo de control de pensiones y pagos mensuales, integrando pasarelas electrónicas locales o conciliación bancaria para cerrar el ciclo financiero administrativo.")
    doc.add_bullet_item("Puesta en Producción del Módulo Biométrico:", "Culminar la fase de enrolamiento de descriptores faciales en alta resolución para desplegar la toma de asistencia por cámara web en las aulas de secundaria de Juliaca, manteniendo el escaneo QR como respaldo.")
    doc.add_bullet_item("Políticas de Respaldo Híbrido:", "Mantener un cronograma estricto de copias de seguridad automatizadas con almacenamiento fuera del centro de datos del VPS principal (ej. AWS S3 o Google Cloud Storage) para garantizar la continuidad del servicio ante eventualidades de red.")
    doc.add_bullet_item("Capacitación Continua y Gestión del Cambio:", "Impartir talleres presenciales breves a los docentes de la sede Puno y Juliaca al inicio del año escolar para asegurar una transición fluida hacia el pase de lista y registro de notas en la plataforma.")

    # =========================================================================
    # REFERENCIAS BIBLIOGRÁFICAS (FORMATO APA 7MA EDICIÓN)
    # =========================================================================
    doc.add_heading1("Referencias Bibliográficas", page_break_before=True)
    
    referencias = [
        "Congreso de la República del Perú. (2011). Ley N.º 29733: Ley de Protección de Datos Personales. Diario Oficial El Peruano.",
        "Fowler, M. (2002). Patterns of Enterprise Application Architecture. Addison-Wesley Professional.",
        "Laudon, K. C., & Laudon, J. P. (2020). Management Information Systems: Managing the Digital Firm (16th ed.). Pearson.",
        "Martin, R. C. (2018). Clean Architecture: A Craftsman's Guide to Software Structure and Design. Prentice Hall.",
        "Ministerio de Educación del Perú [MINEDU]. (2023). Norma técnica para el desarrollo del año escolar en instituciones y programas educativos. Resolución Ministerial N.º 587-2023-MINEDU.",
        "MySQL AB. (2024). MySQL 8.0 Reference Manual. Oracle Corporation. https://dev.mysql.com/doc/refman/8.0/en/",
        "Next.js Documentation. (2025). Building Full-Stack Web Applications with Next.js and React. Vercel Inc. https://nextjs.org/docs",
        "Object Management Group [OMG]. (2011). Business Process Model and Notation (BPMN) Version 2.0. OMG Document Number: formal/2011-01-03.",
        "O'Brien, J. A., & Marakas, G. M. (2011). Management Information Systems (10th ed.). McGraw-Hill/Irwin.",
        "Pressman, R. S., & Maxim, B. R. (2020). Software Engineering: A Practitioner's Approach (9th ed.). McGraw-Hill Education.",
        "Puma, R. C., Laurente, J. A., & Chacca, L. M. (2026a). Actividad 1: Caso aplicado: Proceso de Matrícula - Colegio Excelencia Seruna (Juliaca) [Informe técnico no publicado]. Escuela Profesional de Ingeniería de Sistemas, Universidad Nacional del Altiplano.",
        "Puma, R. C., Laurente, J. A., & Chacca, L. M. (2026b). Actividad 2: Primer Avance del Proyecto ERP/CRM: Evaluación de Viabilidad Tecnológica y Financiera para el Colegio Excelencia Seruna S.R.L. [Informe técnico no publicado]. Escuela Profesional de Ingeniería de Sistemas, Universidad Nacional del Altiplano.",
        "Schwaber, K., & Sutherland, J. (2020). The Scrum Guide: The Definitive Guide to Scrum: The Rules of the Game. Scrum.org. https://scrumguides.org/",
        "Sommerville, I. (2016). Software Engineering (10th ed.). Pearson.",
        "Stallings, W. (2018). Cryptography and Network Security: Principles and Practice (7th ed.). Pearson.",
        "Turbopack & React Team. (2024). React 18 Documentation: Architecture and Server Components. Meta Platforms Inc. https://react.dev/",
        "Valacich, J. S., & Schneider, C. (2018). Information Systems Today: Managing in the Digital World (8th ed.). Pearson."
    ]

    for ref in referencias:
        doc.add_paragraph(ref, size=22, align='both', space_before=40, space_after=120, line_spacing=360, first_line_indent=-720)

    # =========================================================================
    # ANEXOS TÉCNICOS
    # =========================================================================
    doc.add_heading1("Anexos", page_break_before=True)

    doc.add_heading2("Anexo A: Especificación Formal del Proceso To-Be de Matrícula")
    doc.add_paragraph(
        "El nuevo proceso automatizado To-Be contempla tres carriles optimizados: Padre de Familia, Secretaría y Sistema ERP Centralizado. "
        "El apoderado ingresa al portal o se apersona a ventanilla, secretaría busca al alumno por DNI en la base de datos, el sistema valida "
        "en 0.5 segundos que no existan deudas ni asignaturas duplicadas, secretaría selecciona los cursos con checkboxes y pulsa 'Guardar Matrícula'. "
        "El sistema genera inmediatamente la Ficha Oficial en PDF con firmas y código QR, y despacha un correo de confirmación automático.",
        align='both'
    )

    doc.add_heading2("Anexo B: Script de Estructura de Base de Datos MySQL (Fragmento DDL Principal)")
    doc.add_paragraph(
        "A continuación se presenta un extracto del código fuente SQL para la creación de las tablas relacionales que soportan el módulo "
        "de matrícula y asistencias en el servidor de producción:",
        align='both'
    )
    ddl_sample = (
        "CREATE TABLE `estudiantes` (\n"
        "  `id` varchar(20) NOT NULL PRIMARY KEY,\n"
        "  `nombre` varchar(100) NOT NULL,\n"
        "  `primer_nombre` varchar(50) NOT NULL,\n"
        "  `apellido` varchar(50) NOT NULL,\n"
        "  `correo` varchar(100) DEFAULT NULL,\n"
        "  `telefono` varchar(20) DEFAULT NULL,\n"
        "  `nivel` enum('Primaria','Secundaria','Academia') NOT NULL,\n"
        "  `grado` int(11) NOT NULL,\n"
        "  `seccion` varchar(5) NOT NULL,\n"
        "  `nombre_tutor` varchar(100) DEFAULT NULL,\n"
        "  `contacto_tutor` varchar(50) DEFAULT NULL,\n"
        "  `descriptor_facial` text DEFAULT NULL\n"
        ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n"
        "CREATE TABLE `estudiantes_cursos` (\n"
        "  `id` int(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,\n"
        "  `id_estudiante` varchar(20) NOT NULL,\n"
        "  `id_curso` varchar(20) NOT NULL,\n"
        "  `fecha_matricula` timestamp DEFAULT CURRENT_TIMESTAMP,\n"
        "  FOREIGN KEY (`id_estudiante`) REFERENCES `estudiantes`(`id`),\n"
        "  FOREIGN KEY (`id_curso`) REFERENCES `cursos`(`id`)\n"
        ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;"
    )
    doc.add_paragraph(ddl_sample, bold=False, italic=True, size=18, align='left', space_before=60, space_after=140, first_line_indent=0)

    doc.add_heading2("Anexo C: Matriz de Trazabilidad de Requisitos vs. Sprints de Desarrollo")
    headers_anexo_c = ["Requisito Funcional (RF)", "Módulo del Sistema", "Sprint Scrum", "Resultado de Verificación"]
    rows_anexo_c = [
        ["RF-01: Autenticación Segura y RBAC", "Seguridad y Accesos", "Sprint 1", "Aprobado (100% pruebas de penetración superadas)"],
        ["RF-02: Dashboard de Métricas Directivas", "Módulo Administrativo", "Sprint 1", "Aprobado (Métricas en tiempo real validadas)"],
        ["RF-03: Búsqueda y Registro de Matrícula", "Módulo de Matrícula", "Sprint 2", "Aprobado (Búsqueda en < 200 ms)"],
        ["RF-04: Emisión de Ficha en Formato PDF", "Motor jsPDF", "Sprint 2", "Aprobado (Generación vectorial con firmas)"],
        ["RF-05: Asignación de Cursos a Profesores", "Malla y Carga Docente", "Sprint 2", "Aprobado (Asignación dinámica sin recargas)"],
        ["RF-06: Pase de Lista Diario y Asistencias", "Módulo de Asistencia", "Sprint 3", "Aprobado (Consolidación automática en BD)"],
        ["RF-07: Registro de Notas por Bimestres", "Módulo de Calificaciones", "Sprint 3", "Aprobado (Cálculo automático de promedios)"],
        ["RF-08: Portales para Alumnos y Profesores", "Vistas Específicas", "Sprint 4", "Aprobado (Rutas protegidas e independientes)"]
    ]
    doc.add_apa_table("A1", "Matriz de Trazabilidad de Requerimientos vs. Sprints del Proyecto", headers_anexo_c, rows_anexo_c, "Verificado en la sesión de aceptación final UAT con el personal directivo.")

    # Guardar documento
    output_path = "output/INFORME_FINAL_EXCELENCIA_SERUNA_APA7.docx"
    doc.save(output_path)

if __name__ == "__main__":
    generate_report()

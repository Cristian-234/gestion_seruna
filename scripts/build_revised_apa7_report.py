# -*- coding: utf-8 -*-
"""
Constructor del Informe Académico Revisado y Sintetizado en Formato APA 7ma Edición
Asignatura: Tópicos en Sistemas de Información II - Semestre 2026-II
Universidad Nacional del Altiplano - Puno
Institución: Colegio y Academia Excelencia Seruna S.R.L.
"""

import os
import sys
from docx_builder import DocxReportBuilder

def generate_report():
    doc = DocxReportBuilder()

    # =========================================================================
    # PORTADA OFICIAL (ESTILO PROFESIONAL / ACADÉMICO APA 7MA EDICIÓN)
    # =========================================================================
    doc.add_paragraph("UNIVERSIDAD NACIONAL DEL ALTIPLANO - PUNO", bold=True, size=28, align='center', space_before=120, space_after=80, first_line_indent=0)
    doc.add_paragraph("FACULTAD DE INGENIERÍA MECÁNICA ELÉCTRICA, ELECTRÓNICA Y SISTEMAS", bold=True, size=22, align='center', space_before=0, space_after=60, first_line_indent=0)
    doc.add_paragraph("ESCUELA PROFESIONAL DE INGENIERÍA DE SISTEMAS", bold=True, size=22, align='center', space_before=0, space_after=450, first_line_indent=0)

    doc.add_paragraph("SISTEMA INTEGRADO DE PLANIFICACIÓN DE RECURSOS EMPRESARIALES (ERP) PARA LA GESTIÓN ACADÉMICA Y ADMINISTRATIVA DEL COLEGIO Y ACADEMIA EXCELENCIA SERUNA S.R.L.", 
                      bold=True, size=26, align='center', space_before=200, space_after=350, first_line_indent=0)

    doc.add_paragraph("INFORME TÉCNICO Y ACADÉMICO DE SISTEMAS DE INFORMACIÓN", bold=False, italic=True, size=22, align='center', space_before=0, space_after=450, first_line_indent=0)

    doc.add_paragraph("ASIGNATURA:", bold=True, size=22, align='center', space_before=0, space_after=40, first_line_indent=0)
    doc.add_paragraph("Tópicos en Sistemas de Información II (Semestre 2026-II)", size=22, align='center', space_before=0, space_after=200, first_line_indent=0)

    doc.add_paragraph("DOCENTE:", bold=True, size=22, align='center', space_before=0, space_after=40, first_line_indent=0)
    doc.add_paragraph("Ing. Alodia Flores Arnao", size=22, align='center', space_before=0, space_after=200, first_line_indent=0)

    doc.add_paragraph("AUTORES / INTEGRANTES:", bold=True, size=22, align='center', space_before=0, space_after=60, first_line_indent=0)
    doc.add_paragraph("Puma Apaza, Roy Cristian", size=22, align='center', space_before=0, space_after=30, first_line_indent=0)
    doc.add_paragraph("Laurente Colorado, José Antonio", size=22, align='center', space_before=0, space_after=30, first_line_indent=0)
    doc.add_paragraph("Chacca Charca, Leo Mael", size=22, align='center', space_before=0, space_after=350, first_line_indent=0)

    doc.add_paragraph("Puno – Perú", size=22, align='center', space_before=200, space_after=40, first_line_indent=0)
    doc.add_paragraph("Octubre, 2026", size=22, align='center', space_before=0, space_after=100, first_line_indent=0)

    # =========================================================================
    # RESUMEN Y ABSTRACT
    # =========================================================================
    doc.add_heading1("Resumen", page_break_before=True)
    doc.add_paragraph(
        "El presente informe documenta el diagnóstico situacional, la evaluación de viabilidad tecnológica, el diseño "
        "arquitectural y la implementación de un Sistema Integrado de Planificación de Recursos Empresariales (ERP) verticalizado "
        "para el Colegio y Academia Excelencia Seruna S.R.L., institución educativa ubicada en la ciudad de Juliaca con subsede "
        "en Puno. La investigación parte del análisis del proceso crítico de matrícula y gestión escolar, caracterizado "
        "históricamente por el uso de formularios en papel y registros manuales no relacionales que generaban retrasos operativos, "
        "duplicidad de datos y riesgos en la integridad de la información conforme a la Ley N.º 29733 de Protección de Datos Personales. "
        "A través de un análisis comparativo y de costos en infraestructura, se determinó la pertinencia de desarrollar un ERP a medida "
        "desplegado en un servidor en la nube (Cloud VPS), evitando costos recurrentes de licenciamiento privativo. "
        "Aplicando la metodología ágil Scrum, se estructuró una plataforma web desacoplada en capas empleando Next.js 15, "
        "TypeScript, Tailwind CSS y una base de datos relacional MySQL 8.x. El sistema centraliza la administración escolar mediante "
        "módulos especializados de admisión y matrícula digital, asignación docente, control de asistencias, gestión de calificaciones "
        "y generación automatizada de constancias oficiales en PDF, asegurando control de acceso basado en roles (RBAC) y alta "
        "disponibilidad operativa.",
        align='both', first_line_indent=720
    )
    doc.add_paragraph("Palabras clave: ERP educativo, sistemas de información, matrícula digital, Scrum, arquitectura por capas, Next.js, MySQL, Excelencia Seruna, gestión académica.", bold=True, italic=True, first_line_indent=720)

    doc.add_heading1("Abstract", page_break_before=False)
    doc.add_paragraph(
        "This report documents the situational diagnosis, technological feasibility assessment, architectural design, and "
        "implementation of a specialized Enterprise Resource Planning (ERP) system for Colegio y Academia Excelencia Seruna S.R.L., "
        "a private educational institution based in Juliaca with an operational branch in Puno. The study addresses the operational "
        "bottlenecks of the enrollment and academic management processes, historically handled through paper-based records and "
        "unlinked spreadsheets, which caused operational delays, data redundancy, and compliance vulnerabilities under Peruvian Law "
        "No. 29733 on Personal Data Protection. Based on a comprehensive comparative analysis and cloud infrastructure costing, "
        "a custom-developed ERP deployed on a Cloud VPS environment was chosen, eliminating recurring proprietary licensing costs. "
        "Using the Scrum agile framework, a decoupled layered web platform was engineered using Next.js 15, TypeScript, Tailwind CSS, "
        "and a MySQL 8.x relational database. The platform centralizes school administration through digital student enrollment, teacher "
        "workload allocation, attendance management, academic grading, and automated official PDF reporting, reinforced with role-based "
        "access control (RBAC) and high operational reliability.",
        align='both', first_line_indent=720
    )
    doc.add_paragraph("Keywords: Educational ERP, information systems, digital enrollment, Scrum, layered architecture, Next.js, MySQL, Excelencia Seruna, academic management.", bold=True, italic=True, first_line_indent=720)

    # =========================================================================
    # CAPÍTULO I: INTRODUCCIÓN Y CONTEXTUALIZACIÓN INSTITUCIONAL
    # =========================================================================
    doc.add_heading1("Capítulo I: Introducción y Contextualización Institucional", page_break_before=True)

    doc.add_heading2("1.1. Contexto y Realidad Institucional")
    doc.add_paragraph(
        "El Colegio y Academia Excelencia Seruna S.R.L. es una entidad educativa privada de notable reconocimiento en la región "
        "de Puno, cuya sede principal se ubica en el Jr. 2 de Mayo N.º 374, en la ciudad de Juliaca, complementada con una subsede "
        "operativa en la ciudad de Puno. La institución brinda servicios en dos líneas académicas principales: educación básica regular "
        "(niveles primaria y secundaria) y formación académica preuniversitaria orientada al ingreso a instituciones de educación superior.",
        align='both'
    )
    doc.add_paragraph(
        "La estructura organizacional de la institución cuenta con la Dirección General, la Administración Central, la Oficina de "
        "Imagen y Gestión Institucional y la Oficina de Tecnologías de la Información y Sistemas. Esta última unidad tiene a su cargo "
        "el soporte tecnológico, el desarrollo de infraestructura digital y la modernización de los procesos institucionales. "
        "Con el crecimiento sostenido de la matrícula en ambas sedes, la institución enfrentó la urgente necesidad de superar los "
        "métodos tradicionales de gestión basados en formatos físicos y registros dispersos, transformando su operativa diaria mediante "
        "una solución tecnológica unificada.",
        align='both'
    )

    doc.add_heading2("1.2. Planteamiento del Problema")
    doc.add_paragraph(
        "El núcleo operativo de toda institución formativa reside en la administración oportuna de sus estudiantes, docentes y procesos "
        "académicos. En Excelencia Seruna, los procedimientos de captación, inscripción, registro de matrícula, asignación docente y "
        "seguimiento de asistencias y notas dependían de herramientas ofimáticas aisladas (hojas de cálculo) y archivadores físicos. "
        "Esta dinámica manual generaba diversos inconvenientes críticos:",
        align='both'
    )
    doc.add_bullet_item("Saturación y Demora en la Atención:", "Durante las campañas de matrícula anual y ciclos preuniversitarios, los padres de familia y postulantes experimentaban prolongados tiempos de espera, provocando congestión en las oficinas administrativas.")
    doc.add_bullet_item("Inconsistencia e Integridad de Datos:", "La dispersión de la información en múltiples archivos no sincronizados derivaba en duplicidad de registros, errores en la transcripción de datos personales y dificultad para validar la situación de pago.")
    doc.add_bullet_item("Seguridad y Privacidad Vulnerables:", "El almacenamiento físico y no estructurado de datos personales y financieros de los estudiantes contravenía los estándares exigidos por la Ley N.º 29733 de Protección de Datos Personales en el Perú.")
    doc.add_bullet_item("Asimetría en la Comunicación:", "La ausencia de un portal web integrado impedía que docentes, apoderados y directivos accedieran en tiempo real a las nóminas oficiales, asignación de cursos y constancias escolares.")

    doc.add_heading2("1.3. Objetivos del Proyecto")
    doc.add_paragraph(
        "Con el propósito de resolver integralmente la problemática diagnosticada, se formularon los siguientes objetivos de ingeniería:",
        align='both'
    )
    doc.add_paragraph("Objetivo General:", bold=True, first_line_indent=720)
    doc.add_paragraph(
        "Diseñar e implementar un Sistema de Planificación de Recursos Empresariales (ERP) integral para la gestión académica y "
        "administrativa del Colegio y Academia Excelencia Seruna S.R.L., mediante una arquitectura web moderna, modular y segura, "
        "que centralice la información institucional y agilice los flujos operativos en sus sedes de Juliaca y Puno.",
        align='both', first_line_indent=720
    )
    doc.add_paragraph("Objetivos Específicos:", bold=True, first_line_indent=720)
    doc.add_bullet_item("Diagnosticar y Modelar Procesos:", "Analizar los flujos operativos actuales mediante notación BPMN para definir un modelo de procesos optimizado y digitalizado.")
    doc.add_bullet_item("Evaluar Viabilidad Tecnológica:", "Determinar la arquitectura y plataforma tecnológica más adecuada y costo-eficiente, asegurando soberanía sobre los datos y sostenibilidad financiera.")
    doc.add_bullet_item("Estructurar la Base de Datos Relacional:", "Diseñar un esquema en MySQL 8.x normalizado en Tercera Forma Normal (3NF) que garantice la consistencia transaccional y la seguridad de la información.")
    doc.add_bullet_item("Desarrollar Módulos Funcionales Clave:", "Implementar interfaces responsivas para la matrícula digital, autenticación con control de roles (RBAC), asignación docente, control de asistencias y emisión de reportes oficiales en PDF.")

    # =========================================================================
    # CAPÍTULO II: DIAGNÓSTICO DE PROCESOS Y ESTUDIO DE VIABILIDAD
    # =========================================================================
    doc.add_heading1("Capítulo II: Diagnóstico de Procesos y Estudio de Viabilidad", page_break_before=True)

    doc.add_heading2("2.1. Modelado y Rediseño de Procesos de Negocio (BPMN)")
    doc.add_paragraph(
        "Para fundamentar el desarrollo de la plataforma, se realizó un levantamiento riguroso del flujo operativo de matrícula. "
        "Mediante la notación estándar BPMN (Business Process Model and Notation), se identificaron las actividades, actores y puntos "
        "de fricción del flujo tradicional (As-Is) en contraste con el diseño optimizado (To-Be).",
        align='both'
    )
    doc.add_paragraph(
        "En el modelo tradicional (As-Is), el padre de familia debía apersonarse a la secretaría institucional, completar formularios "
        "físicos, acudir a ventanilla para cancelar los derechos correspondientes, retornar con el comprobante de pago para su "
        "verificación manual y aguardar la elaboración diferida de la ficha de matrícula. Este procedimiento acumulaba cuellos de botella "
        "en la validación documental y la digitación posterior en hojas de cálculo.",
        align='both'
    )

    doc.add_apa_figure_placeholder(1, "Diagrama BPMN del Proceso de Matrícula Tradicional (As-Is)",
                       "Pegar aquí la captura de pantalla del Diagrama BPMN del flujo As-Is con las fases de recepción, verificación manual, pago en ventanilla y archivo físico.",
                       "Elaboración propia a partir del diagnóstico de procesos en Excelencia Seruna.")

    doc.add_paragraph(
        "El modelo rediseñado (To-Be) consolida una ventanilla única digital. El registro de postulantes, la carga de datos personales, "
        "la verificación del estado de pago y la generación de la constancia oficial se articulan de manera secuencial y automatizada en "
        "la base de datos relacional, liberando al personal administrativo de labores repetitivas de digitación y garantizando la entrega "
        "inmediata del documento formal en formato digital.",
        align='both'
    )

    doc.add_apa_figure_placeholder(2, "Diagrama BPMN del Proceso de Matrícula Digital Centralizada (To-Be)",
                       "Pegar aquí la captura de pantalla del Diagrama BPMN del flujo To-Be mostrando la automatización de validaciones, persistencia en BD y entrega de ficha digital.",
                       "Elaboración propia basada en la reingeniería de procesos del sistema.")

    doc.add_paragraph(
        "La comparación analítica entre ambos esquemas operativos evidencia las mejoras sustanciales alcanzadas en términos de "
        "tiempo de atención, validación y soporte de almacenamiento, tal como se sintetiza en la Tabla 1.",
        align='both'
    )

    doc.add_apa_table(
        1,
        "Comparativa Operativa del Proceso de Matrícula (Flujo Tradicional vs. Plataforma Digital)",
        ["Criterio de Evaluación", "Flujo Tradicional (As-Is)", "Plataforma Integrada (To-Be)"],
        [
            ["Canal de Atención", "Presencial exclusivo en ventanilla física", "Ventanilla web digital accesible institucional"],
            ["Registro de Información", "Formularios de papel y talonarios manuales", "Formulario digital con validaciones en tiempo real"],
            ["Soporte de Persistencia", "Archivadores físicos y hojas de cálculo aisladas", "Base de datos relacional MySQL 8.x normalizada"],
            ["Validación de Requisitos", "Revisión ocular diferida por el recepcionista", "Validación automática de campos y estados de pago"],
            ["Emisión de Constancia", "Llenado a mano o mecanografiado (2 a 4 días)", "Generación instantánea en PDF oficial"],
            ["Riesgo de Duplicidad", "Elevado por falta de validación de documento (DNI)", "Nulo mediante restricciones de unicidad en BD"]
        ],
        note="Comparación técnica estructurada a partir del modelado de procesos institucionales."
    )

    doc.add_heading2("2.2. Evaluación Tecnológica: Enfoque ERP vs. CRM y Suites Comerciales")
    doc.add_paragraph(
        "Uno de los análisis determinantes consistió en definir la categoría del software a implementar. Se evaluaron dos filosofías: "
        "un sistema de Gestión de Relaciones con Clientes (CRM) frente a un Sistema de Planificación de Recursos Empresariales (ERP). "
        "Mientras un CRM orienta sus capacidades a la prospección, seguimiento comercial y fidelización de contactos, carece de los "
        "mecanismos estructurales requeridos para gestionar planes curriculares, asignación de carga lectiva docente, control de "
        "asistencia institucional y registro formal de actas de notas conforme a las directivas del sector educativo peruano.",
        align='both'
    )
    doc.add_paragraph(
        "Por consiguiente, se seleccionó el modelo ERP escolar, el cual integra bajo una misma base transaccional los flujos "
        "académicos, administrativos y operativos de la institución. Asimismo, se descartó el empleo de suites comerciales privativas o "
        "distribuciones de código abierto genéricas debido a que exigen elevados costos de parametrización, contratos de licenciamiento "
        "en moneda extranjera y arquitecturas complejas que dificultan su adaptación a los periodos bimestrales y requerimientos "
        "específicos del colegio.",
        align='both'
    )

    doc.add_apa_table(
        2,
        "Matriz Comparativa Multicriterio: Sistema ERP vs. CRM Educativo",
        ["Criterio", "Sistema ERP Escolar (Seleccionado)", "Sistema CRM", "Justificación Institucional"],
        [
            ["Núcleo Operativo", "Matrícula, control académico y administración", "Captación, marketing y seguimiento comercial", "La prioridad institucional es la gestión académica interna."],
            ["Gestión Curricular", "Soporte nativo de grados, cursos y periodos", "Inexistente; requiere adaptaciones complejas", "Se ajusta a la estructura académica de la institución."],
            ["Control de Roles", "RBAC avanzado: Administrador, Docente, Estudiante", "Orientado a agentes comerciales y supervisores", "Resguarda la confidencialidad de notas y datos personales."],
            ["Emisión de Documentos", "Generación de fichas, actas y constancias en PDF", "Reportes de embudo de ventas y prospectos", "Atiende requerimientos documentales formales de la institución."],
            ["Soberanía de Datos", "Base de datos propia en servidor institucional", "Frecuentemente en nubes de terceros (SaaS)", "Cumplimiento estricto de la Ley N.º 29733."]
        ],
        note="Evaluación de adecuación funcional para el Colegio y Academia Excelencia Seruna S.R.L."
    )

    doc.add_heading2("2.3. Viabilidad Económica e Infraestructura de Despliegue")
    doc.add_paragraph(
        "El análisis de costos evidenció que contratar una solución propietaria bajo esquema de suscripción mensual (SaaS) demandaría "
        "gastos recurrentes onerosos, además de pagos adicionales por personalización y almacenamiento. En contraposición, la adopción "
        "de un desarrollo a medida desplegado sobre un Servidor Privado Virtual (Cloud VPS) con el panel de administración FastPanel "
        "permite optimizar el presupuesto institucional manteniendo soberanía técnica absoluta.",
        align='both'
    )

    doc.add_apa_table(
        3,
        "Estimación Presupuestaria de Infraestructura y Despliegue en la Nube",
        ["Componente de Infraestructura", "Especificación Técnica", "Frecuencia", "Costo Aprox. (USD)", "Costo Aprox. (PEN)"],
        [
            ["Servidor Privado Virtual (VPS)", "4 vCPU, 8 GB RAM, 100 GB NVMe SSD", "Mensual", "$18.00", "S/ 68.40"],
            ["Nombre de Dominio Institucional", "Registro DNS .edu.pe / .pe", "Anual", "$35.00", "S/ 133.00"],
            ["Panel de Control FastPanel", "Licencia de administración web y servicios", "Permanente", "$0.00", "S/ 0.00"],
            ["Certificado SSL/TLS", "Let's Encrypt (Cifrado RSA 2048-bit)", "Renovación auto.", "$0.00", "S/ 0.00"],
            ["Motor de Base de Datos", "MySQL Server 8.x Community Edition", "Open Source", "$0.00", "S/ 0.00"],
            ["Total Estimado Anual", "Infraestructura Cloud de Alta Disponibilidad", "Anual", "$251.00", "S/ 953.80"]
        ],
        note="Costos calculados a tipo de cambio referencial de S/ 3.80 por dólar estadounidense."
    )

    # =========================================================================
    # CAPÍTULO III: METODOLOGÍA DE DESARROLLO DE SOFTWARE
    # =========================================================================
    doc.add_heading1("Capítulo III: Metodología de Desarrollo y Gestión de Proyecto", page_break_before=True)

    doc.add_heading2("3.1. Marco de Trabajo Ágil Scrum")
    doc.add_paragraph(
        "Para gestionar el proyecto con flexibilidad y entregas continuas de valor, el equipo de desarrollo de la Oficina de Tecnologías "
        "de la Información adoptó el marco de trabajo ágil Scrum. Este enfoque permitió responder a las particularidades operativas "
        "de la institución, facilitando reuniones de coordinación y revisiones técnicas directas con el Jefe de Área.",
        align='both'
    )
    doc.add_paragraph(
        "Se establecieron con claridad los roles fundamentales: el Product Owner, responsable de priorizar las necesidades de las "
        "direcciones de colegio y academia; el Scrum Master, encargado de facilitar el proceso y remover impedimentos técnicos; y el "
        "Equipo de Desarrollo, integrado por tres desarrolladores que implementaron los componentes front-end, back-end y el esquema "
        "de base de datos relacional.",
        align='both'
    )

    doc.add_heading2("3.2. Estructuración y Planificación de Sprints")
    doc.add_paragraph(
        "El ciclo de desarrollo se planificó en cuatro iteraciones sucesivas (Sprints) de dos semanas cada una, estructurando la "
        "construcción progresiva de la arquitectura y los módulos del sistema según el nivel de prioridad funcional.",
        align='both'
    )

    doc.add_apa_table(
        4,
        "Planificación de Sprints y Distribución de Historias de Usuario",
        ["Sprint", "Objetivo Principal del Sprint", "Historias de Usuario / Entregables Clave"],
        [
            ["Sprint 1", "Fundación de Arquitectura, Identidad Visual y Seguridad Base", "Configuración de Next.js 15, base de datos MySQL, Landing institucional y autenticación RBAC."],
            ["Sprint 2", "Módulo de Admisión, Registro de Postulantes y Matrícula", "Formularios de inscripción, verificación de requisitos, carga de datos y persistencia de matrícula."],
            ["Sprint 3", "Gestión Académica, Asignación Docente y Asistencias", "Panel de asignación de cursos por grado/sección, control de asistencias y registro de evaluaciones."],
            ["Sprint 4", "Motor de Reportes Oficiales en PDF y Despliegue en Servidor", "Generación de constancias y boletas en PDF, optimización de consultas y configuración en FastPanel."]
        ],
        note="Planificación ágil coordinada con la Oficina de Tecnologías de la Información de la institución."
    )

    # =========================================================================
    # CAPÍTULO IV: ARQUITECTURA DE SOFTWARE, BASE DE DATOS Y SEGURIDAD
    # =========================================================================
    doc.add_heading1("Capítulo IV: Arquitectura de Software, Base de Datos y Seguridad", page_break_before=True)

    doc.add_heading2("4.1. Arquitectura en Capas de la Solución")
    doc.add_paragraph(
        "La solución tecnológica se diseñó siguiendo el patrón arquitectural por capas desacopladas, lo que garantiza alta mantenibilidad, "
        "independencia de componentes y escalabilidad ante incrementos en el volumen de usuarios concurrentes. La plataforma utiliza "
        "Next.js 15 sustentado sobre React 18 y TypeScript en el entorno Node.js.",
        align='both'
    )
    doc.add_bullet_item("Capa de Presentación (Frontend):", "Desarrollada con React Server Components (RSC) y componentes de cliente interactivos, estilizada mediante Tailwind CSS con la paleta cromática institucional de Excelencia Seruna (granate '#721828' y dorado '#D4AF37').")
    doc.add_bullet_item("Capa de Lógica de Negocio y Servicios (API Backend):", "Estructurada mediante API Routes y Server Actions de Next.js, encargada de la validación de reglas de negocio, control de permisos y orquestación de operaciones transaccionales.")
    doc.add_bullet_item("Capa de Persistencia y Datos:", "Implementada en MySQL 8.x con pools de conexiones optimizados que administran eficientemente las consultas concurrentes y aseguran la consistencia ACID.")

    doc.add_apa_figure_placeholder(3, "Diagrama de Arquitectura en Capas de la Solución Tecnológica",
                       "Pegar aquí la captura de pantalla del Diagrama de Arquitectura en Capas (Frontend Next.js, API Routes, Middleware y Base de Datos MySQL).",
                       "Elaboración propia de la arquitectura del sistema.")

    doc.add_heading2("4.2. Diseño Relacional de la Base de Datos")
    doc.add_paragraph(
        "El modelo relacional fue normalizado en Tercera Forma Normal (3NF) para evitar redundancias y anomalías de actualización. "
        "El esquema vincula coherentemente a los usuarios con sus roles, los expedientes de estudiantes, los registros de matrícula, "
        "la estructura curricular (grados, secciones y cursos), la asignación de docentes y el control de asistencias.",
        align='both'
    )

    doc.add_apa_figure_placeholder(4, "Diagrama Entidad-Relación (DER) de la Base de Datos",
                       "Pegar aquí la captura de pantalla del Diagrama Entidad-Relación (DER) con las tablas usuarios, estudiantes, matriculas, cursos, etc.",
                       "Elaboración propia del modelado de datos en MySQL 8.x.")

    doc.add_paragraph(
        "En la Tabla 5 se detallan las entidades cardinales del modelo de base de datos con su respectivo propósito y clave primaria.",
        align='both'
    )

    doc.add_apa_table(
        5,
        "Diccionario de Datos del Esquema Relacional de Base de Datos (MySQL)",
        ["Nombre de la Tabla", "Clave Primaria (PK)", "Descripción Funcional del Contenido", "Relaciones Cardinales"],
        [
            ["usuarios", "id (INT AUTO_INCREMENT)", "Almacena credenciales, hash de contraseña y rol institucional", "1:N con matriculas, 1:N con asistencias"],
            ["estudiantes", "id (INT AUTO_INCREMENT)", "Datos personales, DNI, fecha de nacimiento y contacto del alumno", "1:N con matriculas, 1:N con asistencias"],
            ["apoderados", "id (INT AUTO_INCREMENT)", "Información del tutor legal, parentesco y datos de contacto", "1:N con estudiantes"],
            ["matriculas", "id (INT AUTO_INCREMENT)", "Registro del periodo lectivo, grado, sección y estado de matrícula", "N:1 con estudiantes, N:1 con periodos"],
            ["cursos", "id (INT AUTO_INCREMENT)", "Catálogo de asignaturas curriculares por nivel y grado académico", "1:N con asignaciones_docentes"],
            ["asignaciones_docentes", "id (INT AUTO_INCREMENT)", "Vinculación formal entre el docente, curso, grado y sección", "N:1 con usuarios, N:1 con cursos"],
            ["asistencias", "id (INT AUTO_INCREMENT)", "Registro diario del estado de asistencia por estudiante y fecha", "N:1 con estudiantes, N:1 con asignaciones"]
        ],
        note="Estructura relacional implementada en el motor MySQL 8.x de la institución."
    )

    doc.add_heading2("4.3. Seguridad, Cifrado y Control de Acceso Basado en Roles (RBAC)")
    doc.add_paragraph(
        "Para salvaguardar la información sensible y cumplir con la normativa legal de protección de datos, la plataforma integra "
        "un riguroso mecanismo de Control de Acceso Basado en Roles (RBAC) gestionado a nivel de middleware en el servidor. "
        "Las contraseñas se almacenan mediante algoritmos de derivación de claves con sales criptográficas seguras (bcrypt). "
        "Asimismo, se mitigan vulnerabilidades del OWASP Top 10 empleando consultas preparadas contra inyección SQL, encabezados "
        "de seguridad HTTP y sanitización de entradas.",
        align='both'
    )

    doc.add_apa_table(
        6,
        "Matriz de Control de Acceso Basado en Roles (RBAC)",
        ["Módulo / Funcionalidad del Sistema", "Administrador / Dirección", "Docente / Profesor", "Estudiante / Apoderado"],
        [
            ["Configuración Institucional y Parámetros", "Acceso Total (Crear, Editar, Eliminar)", "Sin Acceso", "Sin Acceso"],
            ["Gestión y Aprobación de Matrículas", "Acceso Total", "Solo Lectura de Nóminas", "Consulta de Ficha Propia"],
            ["Asignación de Carga y Horarios Docentes", "Acceso Total", "Consulta de Carga Asignada", "Sin Acceso"],
            ["Registro y Control de Asistencia", "Supervisión Global", "Registro en sus Asignaturas", "Visualización de Récord Propio"],
            ["Registro de Calificaciones y Evaluaciones", "Supervisión y Cierre de Actas", "Registro en sus Secciones", "Consulta de Boleta de Notas"],
            ["Generación de Constancias y Fichas en PDF", "Emisión Oficial", "Reportes de su Curso", "Descarga de Constancia Propia"]
        ],
        note="Matriz de privilegios aplicada por el middleware de seguridad de Next.js."
    )

    # =========================================================================
    # CAPÍTULO V: ESPECIFICACIÓN E IMPLEMENTACIÓN DE MÓDULOS DEL SISTEMA
    # =========================================================================
    doc.add_heading1("Capítulo V: Especificación e Implementación de Módulos del Sistema", page_break_before=True)

    doc.add_heading2("5.1. Portal Informativo y Landing Page Institucional")
    doc.add_paragraph(
        "La interfaz pública institucional fue diseñada para consolidar la presencia digital del Colegio y Academia Excelencia "
        "Seruna. El diseño incorpora la heráldica institucional (granate y dorado), proporcionando a los postulantes y apoderados "
        "información clara sobre la propuesta pedagógica, sedes, ciclos formativos y el acceso directo al portal de autenticación.",
        align='both'
    )

    doc.add_apa_figure_placeholder(5, "Interfaz Principal (Landing Page) Institucional de Excelencia Seruna",
                       "Pegar aquí la captura de pantalla de la Landing Page institucional con la imagen de portada, información institucional y colores granate/dorado.",
                       "Interfaz principal desarrollada con Next.js y Tailwind CSS.")

    doc.add_heading2("5.2. Módulo de Autenticación y Control de Sesión")
    doc.add_paragraph(
        "El módulo de ingreso unificado provee una experiencia limpia y protegida para todos los miembros de la comunidad escolar. "
        "El sistema valida las credenciales contra la base de datos, inicializa la sesión segura mediante tokens de autenticación "
        "y redirecciona al usuario al panel correspondiente según su rol asignado.",
        align='both'
    )

    doc.add_apa_figure_placeholder(6, "Pantalla de Autenticación y Control de Acceso Unificado",
                       "Pegar aquí la captura de pantalla del formulario de Login con validación y logotipo institucional.",
                       "Módulo de autenticación con control de roles.")

    doc.add_heading2("5.3. Módulo de Admisión y Matrícula Digital")
    doc.add_paragraph(
        "Este módulo constituye el núcleo de la automatización operativa de la institución. Permite a los operadores registrar de forma "
        "intuitiva los datos del estudiante, asociar su apoderado, seleccionar el nivel educativo (colegio o academia), asignar grado "
        "y sección, y formalizar la matrícula en la base de datos relacional con validación de requisitos en tiempo real.",
        align='both'
    )

    doc.add_apa_figure_placeholder(7, "Interfaz del Módulo de Registro y Formalización de Matrícula Digital",
                       "Pegar aquí la captura de pantalla del formulario de matrícula de alumnos mostrando los campos de grado, sección y datos de apoderado.",
                       "Módulo de matrícula desarrollado en el sistema.")

    doc.add_heading2("5.4. Panel de Gestión Docente y Asignación de Cursos")
    doc.add_paragraph(
        "El panel de administración académica permite coordinar la carga lectiva docente, vinculando a los profesores con los "
        "cursos curriculares y secciones asignadas. Por su parte, los docentes cuentan con un entorno donde visualizan sus asignaturas, "
        "acceden a la lista oficial de matriculados y gestionan el avance curricular.",
        align='both'
    )

    doc.add_apa_figure_placeholder(8, "Panel de Asignación Académica y Gestión de Cursos para Docentes",
                       "Pegar aquí la captura de pantalla del panel de asignación de cursos y docentes por sección y grado.",
                       "Panel de gestión académica del sistema.")

    doc.add_heading2("5.5. Módulo de Control y Registro de Asistencia Escolar")
    doc.add_paragraph(
        "La gestión de la asistencia se estructuró a través de un módulo centralizado que permite a los docentes y auxiliares "
        "registrar diariamente el estado de asistencia de los estudiantes (Presente, Tarde, Falta o Justificado) de manera ágil "
        "por aula y fecha lectiva. Los registros se almacenan inmediatamente en la base de datos relacional, facilitando la generación "
        "de reportes acumulados de puntualidad y permanencia escolar.",
        align='both'
    )

    doc.add_apa_figure_placeholder(9, "Interfaz de Registro y Control de Asistencia Institucional",
                       "Pegar aquí la captura de pantalla de la tabla de control de asistencia de estudiantes con los estados de asistencia y fecha.",
                       "Módulo de control de asistencia escolar.")

    doc.add_heading2("5.6. Motor de Generación de Reportes y Documentos Oficiales en PDF")
    doc.add_paragraph(
        "Para responder a las exigencias normativas del Ministerio de Educación y la UGEL San Román, la plataforma integra un motor "
        "de renderizado documental en PDF. Este componente compila dinámicamente los datos almacenados en MySQL para generar la Ficha "
        "Oficial de Matrícula, constancias de estudios y boletas de calificaciones institucionales con formato oficial y sellos gráficos.",
        align='both'
    )

    doc.add_apa_figure_placeholder(10, "Ficha Oficial de Matrícula y Reporte Académico en Formato PDF",
                       "Pegar aquí la captura de pantalla de la Ficha Oficial de Matrícula generada en PDF con el membrete institucional.",
                       "Motor de reportes documentales en formato PDF.")

    # =========================================================================
    # CAPÍTULO VI: CONCLUSIONES Y RECOMENDACIONES
    # =========================================================================
    doc.add_heading1("Capítulo VI: Conclusiones y Recomendaciones", page_break_before=True)

    doc.add_heading2("6.1. Conclusiones")
    doc.add_bullet_item("Modernización Integral de la Gestión:", "El diseño e implementación del sistema ERP especializado para el Colegio y Academia Excelencia Seruna S.R.L. moderniza de manera sustantiva sus procesos administrativos y académicos, sustituyendo el flujo manual tradicional por una plataforma centralizada y eficiente.")
    doc.add_bullet_item("Arquitectura Robusta y Escalable:", "La selección de Next.js 15, TypeScript y MySQL 8.x proporciona una base tecnológica desacoplada, segura y con tiempos de respuesta óptimos, capaz de soportar la concurrencia de usuarios en las sedes de Juliaca y Puno.")
    doc.add_bullet_item("Soberanía de Datos y Eficiencia Presupuestaria:", "El despliegue en un servidor Cloud VPS administrado mediante FastPanel garantiza soberanía absoluta sobre la base de datos institucional y optimiza sustancialmente los costos frente a suscripciones privativas externas.")
    doc.add_bullet_item("Seguridad y Protección Normativa:", "La implementación del control de acceso basado en roles (RBAC) y las medidas de cifrado resguardan la confidencialidad e integridad de la información escolar en estricto cumplimiento de la Ley N.º 29733.")

    doc.add_heading2("6.2. Recomendaciones")
    doc.add_bullet_item("Capacitación del Personal:", "Se recomienda realizar jornadas de inducción y capacitación continua para el personal administrativo y docente de ambas sedes, asegurando un uso óptimo y uniforme de las funcionalidades de la plataforma.")
    doc.add_bullet_item("Políticas de Respaldo Automatizado:", "Establecer rutinas automáticas de copia de seguridad (backups) diarios para la base de datos MySQL y los documentos generados en el servidor, configurando réplicas seguras en almacenamiento secundario.")
    doc.add_bullet_item("Mantenimiento y Monitoreo del Servidor:", "Supervisar periódicamente los recursos de memoria y almacenamiento en el entorno FastPanel para anticipar incrementos de carga durante los periodos pico de matrícula y evaluación.")

    # =========================================================================
    # REFERENCIAS BIBLIOGRÁFICAS (APA 7MA EDICIÓN)
    # =========================================================================
    doc.add_heading1("Referencias", page_break_before=True)

    referencias = [
        ("Congreso de la República del Perú. (2011). ", "Ley N.º 29733: Ley de Protección de Datos Personales. ", "Diario Oficial El Peruano."),
        ("Date, C. J. (2004). ", "An Introduction to Database Systems ", "(8va ed.). Addison-Wesley."),
        ("Elmasri, R., & Navathe, S. B. (2017). ", "Fundamentals of Database Systems ", "(7ma ed.). Pearson Education."),
        ("ISO/IEC. (2011). ", "ISO/IEC 25010: Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — System and software quality models. ", "International Organization for Standardization."),
        ("Martin, R. C. (2018). ", "Clean Architecture: A Craftsman's Guide to Software Structure and Design. ", "Prentice Hall."),
        ("Ministerio de Educación del Perú. (2020). ", "Resolución Viceministerial N.º 273-2020-MINEDU: Disposiciones para la prestación del servicio educativo en las instituciones educativas públicas y privadas. ", "MINEDU."),
        ("Object Management Group. (2011). ", "Business Process Model and Notation (BPMN), Version 2.0. ", "OMG Specification Document."),
        ("Open Web Application Security Project. (2021). ", "OWASP Top 10: The Ten Most Critical Web Application Security Risks. ", "OWASP Foundation. https://owasp.org/Top10/"),
        ("Pressman, R. S., & Maxim, B. R. (2020). ", "Software Engineering: A Practitioner's Approach ", "(9na ed.). McGraw-Hill Education."),
        ("Schwaber, K., & Sutherland, J. (2020). ", "The Scrum Guide: The Definitive Guide to Scrum: The Rules of the Game. ", "Scrum.org."),
        ("Silberschatz, A., Korth, H. F., & Sudarshan, S. (2019). ", "Database System Concepts ", "(7ma ed.). McGraw-Hill Education."),
        ("Sommerville, I. (2016). ", "Software Engineering ", "(10ma ed.). Pearson Education."),
        ("Vercel. (2024). ", "Next.js 15 Documentation: The React Framework for the Web. ", "Vercel Inc. https://nextjs.org/docs")
    ]

    for autor, titulo_obra, fuente in referencias:
        p_pr = '<w:pPr><w:ind w:left="720" w:hanging="720"/><w:spacing w:after="160" w:line="360" w:lineRule="auto"/></w:pPr>'
        autor_xml = doc.escape_xml(autor) if hasattr(doc, 'escape_xml') else autor
        from docx_builder import escape_xml
        autor_xml = escape_xml(autor)
        titulo_xml = escape_xml(titulo_obra)
        fuente_xml = escape_xml(fuente)
        
        item_xml = (f'<w:p>{p_pr}'
                    f'<w:r><w:rPr><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t xml:space="preserve">{autor_xml}</w:t></w:r>'
                    f'<w:r><w:rPr><w:i/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t xml:space="preserve">{titulo_xml}</w:t></w:r>'
                    f'<w:r><w:rPr><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t xml:space="preserve">{fuente_xml}</w:t></w:r>'
                    f'</w:p>')
        doc.body_elements.append(item_xml)

    # =========================================================================
    # ANEXOS TÉCNICOS
    # =========================================================================
    doc.add_heading1("Anexos", page_break_before=True)

    doc.add_heading2("Anexo A: Guía Técnica de Configuración del Entorno de Servidor (FastPanel)")
    doc.add_paragraph(
        "Para el despliegue del sistema en el servidor Cloud VPS, se configuró el panel FastPanel siguiendo los siguientes parámetros:",
        align='both'
    )
    doc.add_bullet_item("Entorno de Ejecución:", "Node.js v20.x LTS con gestor de paquetes npm y soporte de TypeScript.")
    doc.add_bullet_item("Servidor Web Inverso:", "Nginx como proxy inverso para enrutar el tráfico HTTP/HTTPS al puerto local 3000 donde corre la instancia de Next.js.")
    doc.add_bullet_item("Seguridad de Tráfico:", "Emisión de certificado SSL/TLS gratuito mediante Let's Encrypt con renovación automática de 90 días y forzado de HTTPS.")
    doc.add_bullet_item("Base de Datos:", "Instancia de MySQL Server 8.0 vinculada a FastPanel con usuario de acceso restringido por IP local (`localhost`).")

    doc.add_heading2("Anexo B: Matriz de Trazabilidad de Requerimientos Funcionales")
    doc.add_paragraph(
        "La Tabla B1 presenta la matriz de trazabilidad entre los requerimientos funcionales definidos y los componentes desarrollados.",
        align='both'
    )

    doc.add_apa_table(
        7,
        "Matriz de Trazabilidad de Requerimientos Funcionales del Sistema",
        ["Código", "Descripción del Requerimiento Funcional", "Módulo del Sistema", "Estado de Implementación"],
        [
            ["RF-01", "Registro y consulta de datos personales de alumnos y apoderados", "Módulo de Admisión", "Implementado y Funcional"],
            ["RF-02", "Formalización y validación de matrícula escolar por periodo y grado", "Módulo de Matrícula", "Implementado y Funcional"],
            ["RF-03", "Asignación de carga lectiva y cursos a la planta docente", "Gestión Académica", "Implementado y Funcional"],
            ["RF-04", "Registro y seguimiento de asistencia diaria de estudiantes", "Control de Asistencia", "Implementado y Funcional"],
            ["RF-05", "Autenticación segura con control de acceso por roles (RBAC)", "Seguridad y Sesión", "Implementado y Funcional"],
            ["RF-06", "Generación de fichas y boletas oficiales en formato PDF", "Motor de Reportes", "Implementado y Funcional"]
        ],
        note="Matriz de verificación funcional de los módulos del sistema."
    )

    # GUARDAR DOCUMENTO
    output_dir = "output"
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)

    output_path = os.path.join(output_dir, "INFORME_FINAL_EXCELENCIA_SERUNA_APA7.docx")
    output_path_alt = os.path.join(output_dir, "INFORME_FINAL_EXCELENCIA_SERUNA_APA7_REVISADO.docx")
    try:
        doc.save(output_path)
        print(f"[OK] Documento guardado como: {output_path}")
    except PermissionError:
        doc.save(output_path_alt)
        print(f"[AVISO] Archivo en uso por Word. Se guardo como: {output_path_alt}")

if __name__ == "__main__":
    generate_report()

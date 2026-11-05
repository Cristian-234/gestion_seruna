# -*- coding: utf-8 -*-
"""
Generador del Informe Técnico Completo - Evidencia 01: Diseño de Base de Datos
Asignatura: Tópicos en Sistemas de Información II (Semestre 2026-II)
Universidad Nacional del Altiplano - Puno (UNAP)
Docente: Ing. Alodia Flores Arnao
Autores: Roy Cristian Puma Apaza, José Antonio Laurente Colorado, Leo Mael Chacca Charca
Institución: Colegio y Academia Excelencia Seruna S.R.L. (Juliaca - Puno)
"""

import os
import sys
from docx_builder import DocxReportBuilder

def build_evidencia1_report():
    doc = DocxReportBuilder()

    # =========================================================================
    # PORTADA OFICIAL (ESTILO PROFESIONAL APA 7MA EDICIÓN)
    # =========================================================================
    doc.add_paragraph("UNIVERSIDAD NACIONAL DEL ALTIPLANO - PUNO", bold=True, size=28, align='center', space_before=100, space_after=60, first_line_indent=0)
    doc.add_paragraph("FACULTAD DE INGENIERÍA MECÁNICA ELÉCTRICA, ELECTRÓNICA Y SISTEMAS", bold=True, size=22, align='center', space_before=0, space_after=50, first_line_indent=0)
    doc.add_paragraph("ESCUELA PROFESIONAL DE INGENIERÍA DE SISTEMAS", bold=True, size=22, align='center', space_before=0, space_after=400, first_line_indent=0)

    doc.add_paragraph("EVIDENCIA 01: ARQUITECTURA Y DISEÑO DE BASE DE DATOS OBJETO-RELACIONAL PARA LA INTEGRACIÓN DE PLATAFORMAS ERP Y CRM", 
                      bold=True, size=26, align='center', space_before=200, space_after=300, first_line_indent=0)

    doc.add_paragraph("CASO DE ESTUDIO: COLEGIO Y ACADEMIA EXCELENCIA SERUNA S.R.L. (SEDES JULIACA Y PUNO)", 
                      bold=False, italic=True, size=22, align='center', space_before=0, space_after=450, first_line_indent=0)

    doc.add_paragraph("ASIGNATURA:", bold=True, size=22, align='center', space_before=0, space_after=40, first_line_indent=0)
    doc.add_paragraph("Tópicos en Sistemas de Información II (Semestre 2026-II)", size=22, align='center', space_before=0, space_after=200, first_line_indent=0)

    doc.add_paragraph("DOCENTE:", bold=True, size=22, align='center', space_before=0, space_after=40, first_line_indent=0)
    doc.add_paragraph("Ing. Alodia Flores Arnao", size=22, align='center', space_before=0, space_after=200, first_line_indent=0)

    doc.add_paragraph("AUTORES / INTEGRANTES:", bold=True, size=22, align='center', space_before=0, space_after=50, first_line_indent=0)
    doc.add_paragraph("Puma Apaza, Roy Cristian", size=22, align='center', space_before=0, space_after=30, first_line_indent=0)
    doc.add_paragraph("Laurente Colorado, José Antonio", size=22, align='center', space_before=0, space_after=30, first_line_indent=0)
    doc.add_paragraph("Chacca Charca, Leo Mael", size=22, align='center', space_before=0, space_after=350, first_line_indent=0)

    doc.add_paragraph("Puno – Perú", size=22, align='center', space_before=150, space_after=40, first_line_indent=0)
    doc.add_paragraph("Noviembre, 2026", size=22, align='center', space_before=0, space_after=100, first_line_indent=0)

    # =========================================================================
    # RESUMEN Y PRESENTACIÓN EJECUTIVA
    # =========================================================================
    doc.add_heading1("Resumen Ejecutivo", page_break_before=True)
    doc.add_paragraph(
        "El presente informe técnico responde formalmente al requerimiento académico de la Evidencia 01 de la asignatura "
        "Tópicos en Sistemas de Información II, enfocado en el diseño, documentación y justificación del modelo de base de datos "
        "Objeto-Relacional que articula de manera integral los subsistemas de Planificación de Recursos Empresariales (ERP) y de Gestión "
        "de Relaciones con Clientes (CRM) para el Colegio y Academia Excelencia Seruna S.R.L. La gestión institucional, con sede principal "
        "en la ciudad de Juliaca y subsede operativa en Puno, requiere una arquitectura de datos robusta capaz de conectar el ciclo "
        "comercial de captación de prospectos y seguimiento de admisiones con el ciclo operativo escolar de formalización de matrícula, "
        "control de vacantes por aula, asignación curricular y control de inventario de materiales educativos. "
        "El documento se estructura obligatoriamente en tres bloques cardinales: primero, el modelo de datos formal y diccionario "
        "exhaustivo de tablas organizado por módulos (CRM y ERP), especificando atributos, tipos de datos, restricciones y relaciones PK/FK; "
        "segundo, el comportamiento activo de la base de datos mediante la especificación de tres componentes programables "
        "(un procedimiento almacenado de proyección de ventas en el CRM, un disparador de control y alerta de quiebre de vacantes en el ERP, "
        "y un procedimiento transaccional atómico de integración cruzada CRM-ERP); y tercero, la justificación técnica rigurosa de la trazabilidad "
        "extremo a extremo entre procesos y la aplicación de las propiedades ACID frente a condiciones de alta concurrencia.",
        align='both', first_line_indent=720
    )
    doc.add_paragraph("Palabras clave: Arquitectura de datos, base de datos objeto-relacional, integración CRM-ERP, modelo entidad-relación, procedimientos almacenados, disparadores (triggers), propiedades ACID, Excelencia Seruna.", bold=True, italic=True, first_line_indent=720)

    # =========================================================================
    # INTRODUCCIÓN Y CONTEXTO DE LA ARQUITECTURA DE DATOS
    # =========================================================================
    doc.add_heading1("Introducción y Contexto Institucional", page_break_before=True)
    doc.add_paragraph(
        "En el contexto de la gestión de sistemas de información empresariales modernos, la disociación entre los procesos comerciales "
        "y los procesos operativos constituye una de las principales fuentes de ineficiencia, asimetría de información y sobrecostos. "
        "En el sector educativo privado, y particularmente en la dinámica operativa del Colegio y Academia Excelencia Seruna S.R.L., "
        "esta desconexión se manifestaba tradicionalmente en la pérdida de prospectos calificados, la sobreventa o subutilización de "
        "vacantes en aulas de Juliaca y Puno, y la necesidad de redigitar manualmente los datos de los estudiantes admitidos desde registros "
        "de captación hacia planillas académicas aisladas.",
        align='both'
    )
    doc.add_paragraph(
        "Para subsanar esta problemática, el presente diseño de base de datos trasciende el paradigma del repositorio pasivo de registros "
        "para consolidar una arquitectura activa de datos. Se implementa un esquema relacional con extensiones objeto-relacionales sobre el motor "
        "MySQL Server 8.x (motor transaccional InnoDB), en el cual se definen tipos estructurados, restricciones declarativas de dominio, "
        "mecanismos de integridad referencial estricta y lógica procedimental embebida mediante Stored Procedures y Triggers. "
        "Este diseño garantiza que cada interacción comercial en el CRM conduzca de manera transparente, trazable y atómica a la ejecución "
        "de los flujos administrativos del ERP, blindando las reglas del negocio ante fallos del sistema o condiciones de carrera.",
        align='both'
    )

    # =========================================================================
    # BLOQUE 1: MODELO DE DATOS Y DICCIONARIO DE TABLAS
    # =========================================================================
    doc.add_heading1("Bloque 1: Modelo de Datos y Diccionario de Tablas", page_break_before=True)
    doc.add_paragraph(
        "La arquitectura de datos de la solución integrada se estructura en dos módulos claramente diferenciados por su alcance funcional, "
        "pero fuertemente cohesionados a nivel de modelo de datos mediante claves foráneas explícitas: el Módulo CRM (Gestión Comercial y "
        "Captación de Alumnos) y el Módulo ERP (Gestión Operativa Escolar, Matrícula, Carga Curricular e Inventario).",
        align='both'
    )

    doc.add_heading2("1.1. Arquitectura Modular del Esquema Integrado")
    doc.add_paragraph(
        "La integración entre el CRM y el ERP se articula a través de una entidad puente de transición de estado: la tabla de oportunidades "
        "comerciales (`crm_oportunidades`) y el registro unificado del postulante/estudiante (`erp_estudiantes`). A continuación se "
        "describe detalladamente cada una de las tablas del esquema maestro.",
        align='both'
    )

    # -------------------------------------------------------------------------
    # TABLAS DEL MÓDULO CRM
    # -------------------------------------------------------------------------
    doc.add_heading2("1.2. Diccionario de Tablas: Módulo CRM (Gestión Comercial)")
    doc.add_paragraph(
        "El Módulo CRM tiene como propósito gestionar el ciclo de vida del prospecto desde la primera atracción publicitaria, pasando "
        "por el contacto comercial, hasta el cierre exitoso de la matrícula. Se compone de cuatro entidades principales:",
        align='both'
    )

    # Tabla 1: crm_campanas
    headers_camp = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_camp = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador único de la campaña comercial."],
        ["codigo_campana", "VARCHAR(30)", "NOT NULL, UNIQUE", "Código institucional de control (ej. 'CAMP-2026-VERANO-JUL')."],
        ["nombre", "VARCHAR(100)", "NOT NULL", "Nombre descriptivo de la campaña de captación o ciclo formativo."],
        ["tipo_medio", "ENUM", "NOT NULL", "Canal publicitario: 'REDES_SOCIALES', 'RADIO', 'VOLANTEO', 'CONVENIO', 'FERIA'."],
        ["fecha_inicio", "DATE", "NOT NULL", "Fecha formal de inicio de la pauta publicitaria o difusión."],
        ["fecha_fin", "DATE", "NOT NULL", "Fecha de culminación programada de la campaña comercial."],
        ["presupuesto_asignado", "DECIMAL(10,2)", "NOT NULL, DEFAULT 0.00", "Presupuesto en soles asignado para la campaña."],
        ["estado", "ENUM", "NOT NULL, DEFAULT 'ACTIVA'", "Estado operativo: 'PLANIFICADA', 'ACTIVA', 'FINALIZADA', 'CANCELADA'."],
        ["fecha_creacion", "TIMESTAMP", "DEFAULT CURRENT_TIMESTAMP", "Auditoría de fecha y hora de creación del registro."]
    ]
    doc.add_apa_table(
        1, "Estructura de la Tabla crm_campanas (Módulo CRM)", 
        headers_camp, rows_camp, 
        note="Entidad encargada de registrar las iniciativas comerciales y medir el retorno de inversión publicitaria.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # Tabla 2: crm_leads_prospectos
    headers_leads = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_leads = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador unívoco del prospecto en el CRM."],
        ["campana_id", "INT", "NULL", "Clave Foránea (FK). Se conecta con `crm_campanas.id` (ON DELETE SET NULL)."],
        ["dni", "VARCHAR(12)", "NOT NULL, UNIQUE", "Documento de identidad del postulante o alumno interesado."],
        ["nombres", "VARCHAR(80)", "NOT NULL", "Nombres de pila del postulante."],
        ["apellidos", "VARCHAR(80)", "NOT NULL", "Apellidos paterno y materno del postulante."],
        ["telefono_contacto", "VARCHAR(20)", "NOT NULL", "Número de WhatsApp o teléfono principal de contacto."],
        ["correo_electronico", "VARCHAR(120)", "NULL", "Correo electrónico del postulante o de su apoderado."],
        ["colegio_procedencia", "VARCHAR(120)", "NULL", "Institución educativa previa del postulante."],
        ["sede_interes", "ENUM", "NOT NULL", "Sede institucional de interés: 'JULIACA' o 'PUNO'."],
        ["nivel_interes", "ENUM", "NOT NULL", "Programa formativo: 'COLEGIO_PRIMARIA', 'COLEGIO_SECUNDARIA', 'ACADEMIA_PRE'."],
        ["score_calificacion", "INT", "DEFAULT 0, CHECK (score BETWEEN 0 AND 100)", "Puntaje algorítmico de propensión a matricularse."],
        ["estado_lead", "ENUM", "NOT NULL, DEFAULT 'NUEVO'", "Etapa del lead: 'NUEVO', 'CONTACTADO', 'CALIFICADO', 'CONVERTIDO', 'DESCARTADO'."],
        ["fecha_registro", "TIMESTAMP", "DEFAULT CURRENT_TIMESTAMP", "Fecha y hora de captación del prospecto."]
    ]
    doc.add_apa_table(
        2, "Estructura de la Tabla crm_leads_prospectos (Módulo CRM)", 
        headers_leads, rows_leads, 
        note="Almacena a los postulantes captados con su nivel de scoring y procedencia de campaña.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # Tabla 3: crm_interacciones
    headers_inter = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_inter = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador único del evento de contacto."],
        ["lead_id", "INT", "NOT NULL", "Clave Foránea (FK). Se conecta con `crm_leads_prospectos.id` (ON DELETE CASCADE)."],
        ["canal_contacto", "ENUM", "NOT NULL", "Canal utilizado: 'WHATSAPP', 'LLAMADA_VOZ', 'PRESENCIAL_SEDE', 'CORREO'."],
        ["asesor_contacto", "VARCHAR(80)", "NOT NULL", "Nombre o identificador del asesor de admisión que atendió."],
        ["resumen_gestion", "TEXT", "NOT NULL", "Bitácora detallada de lo conversado y acuerdos pactados."],
        ["resultado_contacto", "ENUM", "NOT NULL", "Estatus: 'INTERESADO', 'REQUIERE_SEGUIMIENTO', 'NO_CONTESTA', 'DESISTE'."],
        ["fecha_proximo_contacto", "DATETIME", "NULL", "Fecha agendada para el siguiente contacto de seguimiento."],
        ["fecha_interaccion", "TIMESTAMP", "DEFAULT CURRENT_TIMESTAMP", "Marca temporal exacta en que se ejecutó la interacción."]
    ]
    doc.add_apa_table(
        3, "Estructura de la Tabla crm_interacciones (Módulo CRM)", 
        headers_inter, rows_inter, 
        note="Historial cronológico de interacciones de soporte y venta para garantizar el seguimiento de admisión.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # Tabla 4: crm_oportunidades
    headers_oport = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_oport = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador de la oportunidad de negocio."],
        ["lead_id", "INT", "NOT NULL", "Clave Foránea (FK). Se conecta con `crm_leads_prospectos.id` (ON DELETE RESTRICT)."],
        ["codigo_oportunidad", "VARCHAR(30)", "NOT NULL, UNIQUE", "Código correlativo de oportunidad (ej. 'OPP-2026-00452')."],
        ["monto_estimado", "DECIMAL(10,2)", "NOT NULL", "Monto proyectado de la matrícula y primera cuota/pensión."],
        ["probabilidad_cierre", "DECIMAL(5,2)", "NOT NULL, CHECK (prob BETWEEN 0 AND 100)", "Porcentaje estimado de probabilidad de cierre comercial."],
        ["etapa", "ENUM", "NOT NULL, DEFAULT 'PROSPECCION'", "Fase del pipeline: 'PROSPECCION', 'EVALUACION', 'COTIZACION', 'GANADA', 'PERDIDA'."],
        ["motivo_perdida", "VARCHAR(150)", "NULL", "Justificación en caso de descarte (ej. 'Preferencia por otro turno')."],
        ["fecha_cierre_esperada", "DATE", "NOT NULL", "Fecha límite calculada para la toma de decisión del cliente."],
        ["fecha_cierre_real", "DATETIME", "NULL", "Fecha exacta en que la oportunidad fue ganada o perdida."],
        ["fecha_creacion", "TIMESTAMP", "DEFAULT CURRENT_TIMESTAMP", "Registro temporal de alta de la oportunidad en el sistema."]
    ]
    doc.add_apa_table(
        4, "Estructura de la Tabla crm_oportunidades (Módulo CRM)", 
        headers_oport, rows_oport, 
        note="Entidad cardinal de conversión comercial; el estado 'GANADA' dispara la integración directa con el ERP.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # -------------------------------------------------------------------------
    # TABLAS DEL MÓDULO ERP
    # -------------------------------------------------------------------------
    doc.add_heading2("1.3. Diccionario de Tablas: Módulo ERP (Gestión Operativa y Académica)")
    doc.add_paragraph(
        "El Módulo ERP gestiona la infraestructura académica, la asignación de aulas físicas, la formalización documental "
        "de matrículas, la cobranza de derechos de estudio y el control de inventarios de materiales pedagógicos. "
        "Se compone de las siguientes entidades estructurales:",
        align='both'
    )

    # Tabla 5: erp_periodos_lectivos
    headers_per = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_per = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador del año o ciclo lectivo."],
        ["codigo_periodo", "VARCHAR(20)", "NOT NULL, UNIQUE", "Código institucional único (ej. '2026-II', 'VERANO-2026')."],
        ["denominacion", "VARCHAR(80)", "NOT NULL", "Nombre oficial del ciclo escolar o preuniversitario."],
        ["fecha_apertura", "DATE", "NOT NULL", "Fecha de inicio oficial de clases y actividades académicas."],
        ["fecha_clausura", "DATE", "NOT NULL", "Fecha de cierre y entrega de actas finales consolidadas."],
        ["estado", "ENUM", "NOT NULL, DEFAULT 'APERTURADO'", "Estado del periodo: 'PLANIFICADO', 'APERTURADO', 'CERRADO'."]
    ]
    doc.add_apa_table(
        5, "Estructura de la Tabla erp_periodos_lectivos (Módulo ERP)", 
        headers_per, rows_per, 
        note="Parámetro maestro para organizar el calendario académico y las vigencias de matrícula.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # Tabla 6: erp_grados
    headers_gra = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_gra = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador del grado o ciclo académico."],
        ["nivel_educativo", "ENUM", "NOT NULL", "Nivel formativo: 'PRIMARIA', 'SECUNDARIA', 'ACADEMIA'."],
        ["numero_grado", "TINYINT", "NOT NULL", "Grado escolar (1 al 6 en Primaria, 1 al 5 en Secundaria; 0 para Academia)."],
        ["nombre_comercial", "VARCHAR(60)", "NOT NULL", "Denominación pública (ej. '5to de Secundaria', 'Ciclo UNAP Medicina')."],
        ["costo_matricula_base", "DECIMAL(10,2)", "NOT NULL", "Tarifa oficial base de matrícula para este grado."],
        ["costo_pension_base", "DECIMAL(10,2)", "NOT NULL", "Tarifa oficial mensual de pensión de enseñanza."]
    ]
    doc.add_apa_table(
        6, "Estructura de la Tabla erp_grados (Módulo ERP)", 
        headers_gra, rows_gra, 
        note="Catálogo curricular de grados y costos parametrizados para la facturación institucional.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # Tabla 7: erp_secciones (Vacantes e Inventario de Capacidad)
    headers_sec = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_sec = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador del aula o sección."],
        ["periodo_id", "INT", "NOT NULL", "Clave Foránea (FK). Conecta con `erp_periodos_lectivos.id`."],
        ["grado_id", "INT", "NOT NULL", "Clave Foránea (FK). Conecta con `erp_grados.id`."],
        ["letra_seccion", "CHAR(2)", "NOT NULL", "Sección asignada (ej. 'A', 'B', 'C', 'U1')."],
        ["turno", "ENUM", "NOT NULL", "Turno de estudio: 'MANANA', 'TARDE'."],
        ["sede", "ENUM", "NOT NULL", "Sede física: 'JULIACA' (Jr. 2 de Mayo 374) o 'PUNO'."],
        ["aula_pabellon", "VARCHAR(40)", "NOT NULL", "Ubicación del aula física (ej. 'Pabellón A - Aula 204')."],
        ["vacantes_totales", "INT", "NOT NULL, CHECK (vacantes_totales > 0)", "Capacidad máxima autorizada de estudiantes para el aula."],
        ["vacantes_ocupadas", "INT", "NOT NULL, DEFAULT 0", "Número de alumnos formalmente matriculados a la fecha."],
        ["vacantes_disponibles", "INT", "NOT NULL, CHECK (vacantes_disponibles >= 0)", "Cupos disponibles en tiempo real (`totales - ocupadas`)."],
        ["punto_alerta_quiebre", "INT", "NOT NULL, DEFAULT 5", "Umbral mínimo de cupos para disparar alerta de agotamiento."]
    ]
    doc.add_apa_table(
        7, "Estructura de la Tabla erp_secciones (Módulo ERP)", 
        headers_sec, rows_sec, 
        note="Entidad crítica de control de inventario de vacantes físicas por aula en ambas sedes.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # Tabla 8: erp_estudiantes (Maestro Unificado de Alumnos)
    headers_est = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_est = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador único permanente del estudiante."],
        ["codigo_estudiante", "VARCHAR(20)", "NOT NULL, UNIQUE", "Código institucional de matrícula (ej. 'EST-2026-00812')."],
        ["dni", "VARCHAR(12)", "NOT NULL, UNIQUE", "Documento Nacional de Identidad con restricción de unicidad."],
        ["nombres", "VARCHAR(80)", "NOT NULL", "Nombres de pila del alumno registrado."],
        ["apellido_paterno", "VARCHAR(50)", "NOT NULL", "Apellido paterno del alumno."],
        ["apellido_materno", "VARCHAR(50)", "NOT NULL", "Apellido materno del alumno."],
        ["fecha_nacimiento", "DATE", "NOT NULL", "Fecha de nacimiento para verificación etaria legal."],
        ["genero", "ENUM", "NOT NULL", "Género del alumno: 'MASCULINO', 'FEMENINO'."],
        ["direccion_residencia", "VARCHAR(150)", "NOT NULL", "Dirección domiciliaria registrada."],
        ["telefono_emergencia", "VARCHAR(20)", "NOT NULL", "Teléfono de contacto ante cualquier contingencia escolar."],
        ["estado_estudiante", "ENUM", "NOT NULL, DEFAULT 'REGISTRADO'", "Estado actual: 'REGISTRADO', 'ACTIVO', 'EGRESADO', 'RETIRADO'."],
        ["fecha_alta", "TIMESTAMP", "DEFAULT CURRENT_TIMESTAMP", "Fecha y hora de alta en la base de datos institucional."]
    ]
    doc.add_apa_table(
        8, "Estructura de la Tabla erp_estudiantes (Módulo ERP)", 
        headers_est, rows_est, 
        note="Padrón maestro de estudiantes; hereda la identidad desde el lead comercial evitando duplicidad.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # Tabla 9: erp_apoderados
    headers_apod = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_apod = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador del tutor legal."],
        ["estudiante_id", "INT", "NOT NULL", "Clave Foránea (FK). Conecta con `erp_estudiantes.id` (ON DELETE RESTRICT)."],
        ["dni_apoderado", "VARCHAR(12)", "NOT NULL", "Documento Nacional de Identidad del tutor legal."],
        ["nombres_apoderado", "VARCHAR(80)", "NOT NULL", "Nombres completos del apoderado financiero o tutor."],
        ["apellidos_apoderado", "VARCHAR(80)", "NOT NULL", "Apellidos del apoderado."],
        ["parentesco", "ENUM", "NOT NULL", "Vínculo familiar: 'PADRE', 'MADRE', 'TUTOR_LEGAL', 'HERMANO_MAYOR'."],
        ["telefono_principal", "VARCHAR(20)", "NOT NULL", "Teléfono celular principal de coordinación y cobranzas."],
        ["ocupacion_laboral", "VARCHAR(100)", "NULL", "Ocupación o centro laboral del apoderado responsable."]
    ]
    doc.add_apa_table(
        9, "Estructura de la Tabla erp_apoderados (Módulo ERP)", 
        headers_apod, rows_apod, 
        note="Datos del tutor legal y responsable económico del estudiante conforme a directivas educativas.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # Tabla 10: erp_matriculas (Transacción Núcleo)
    headers_mat = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_mat = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador de la matrícula formal."],
        ["numero_matricula", "VARCHAR(30)", "NOT NULL, UNIQUE", "Número correlativo de matrícula oficial (ej. 'MAT-2026-00431')."],
        ["oportunidad_origen_id", "INT", "NULL", "Clave Foránea (FK) de Integración. Conecta con `crm_oportunidades.id`."],
        ["estudiante_id", "INT", "NOT NULL", "Clave Foránea (FK). Conecta con `erp_estudiantes.id`."],
        ["seccion_id", "INT", "NOT NULL", "Clave Foránea (FK). Conecta con `erp_secciones.id`."],
        ["periodo_id", "INT", "NOT NULL", "Clave Foránea (FK). Conecta con `erp_periodos_lectivos.id`."],
        ["fecha_formalizacion", "DATETIME", "NOT NULL", "Fecha y hora exacta en que se cerró la matrícula."],
        ["estado_matricula", "ENUM", "NOT NULL, DEFAULT 'REGISTRADA'", "Estado: 'REGISTRADA', 'PAGADA', 'CONDICIONADA', 'ANULADA'."],
        ["observaciones", "TEXT", "NULL", "Anotaciones sobre convenios, becas de estudio o traslados."]
    ]
    doc.add_apa_table(
        10, "Estructura de la Tabla erp_matriculas (Módulo ERP - Transaccional)", 
        headers_mat, rows_mat, 
        note="Tabla pivote de integración; vincula la oportunidad del CRM con el expediente escolar y el aula.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # Tabla 11: erp_comprobantes_pago
    headers_pago = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_pago = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador de la transacción de pago."],
        ["matricula_id", "INT", "NOT NULL", "Clave Foránea (FK). Conecta con `erp_matriculas.id` (ON DELETE RESTRICT)."],
        ["serie_comprobante", "VARCHAR(10)", "NOT NULL", "Serie contable (ej. 'B001', 'F001', 'RC01')."],
        ["correlativo_numero", "VARCHAR(15)", "NOT NULL", "Número correlativo impreso en el recibo de caja."],
        ["concepto_pago", "ENUM", "NOT NULL", "Concepto: 'DERECHO_MATRICULA', 'PENSION_MENSUAL', 'MATERIAL_ACADEMICO'."],
        ["monto_total", "DECIMAL(10,2)", "NOT NULL, CHECK (monto_total > 0)", "Importe económico recaudado en soles."],
        ["metodo_pago", "ENUM", "NOT NULL", "Forma de pago: 'EFECTIVO', 'TRANSFERENCIA_BCP', 'YAPE_PLIN', 'POS_TARJETA'."],
        ["numero_operacion_bancaria", "VARCHAR(40)", "NULL", "Número de operación bancaria para validación contable."],
        ["fecha_emision", "TIMESTAMP", "DEFAULT CURRENT_TIMESTAMP", "Fecha y hora de emisión del comprobante."],
        ["estado_pago", "ENUM", "NOT NULL, DEFAULT 'CANCELADO'", "Estado: 'CANCELADO', 'ANULADO', 'PENDIENTE_VALIDACION'."]
    ]
    doc.add_apa_table(
        11, "Estructura de la Tabla erp_comprobantes_pago (Módulo ERP - Caja)", 
        headers_pago, rows_pago, 
        note="Registro contable y fiscal de los ingresos económicos derivados del proceso de matrícula.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # Tabla 12: erp_inventario_recursos (Control de Stock de Materiales)
    headers_inv = ["Nombre del Campo", "Tipo de Dato", "Restricciones", "Descripción y Relaciones (PK/FK)"]
    rows_inv = [
        ["id", "INT AUTO_INCREMENT", "NOT NULL", "Clave Primaria (PK). Identificador del artículo de inventario."],
        ["codigo_sku", "VARCHAR(30)", "NOT NULL, UNIQUE", "Código de barra o referencia interna (ej. 'GUI-MEDICINA-2026')."],
        ["descripcion_articulo", "VARCHAR(120)", "NOT NULL", "Nombre del recurso (ej. 'Kit Guías Teóricas Ciclo Biomédicas')."],
        ["grado_aplicable_id", "INT", "NULL", "Clave Foránea (FK). Conecta con `erp_grados.id`."],
        ["stock_actual", "INT", "NOT NULL, CHECK (stock_actual >= 0)", "Existencias físicas disponibles en almacén de la sede."],
        ["punto_reorden_minimo", "INT", "NOT NULL, DEFAULT 10", "Umbral de seguridad que dispara orden de reimpresión/compra."],
        ["costo_unitario_soles", "DECIMAL(10,2)", "NOT NULL", "Costo de producción o adquisición institucional."],
        ["sede_almacen", "ENUM", "NOT NULL", "Almacén físico: 'JULIACA' o 'PUNO'."]
    ]
    doc.add_apa_table(
        12, "Estructura de la Tabla erp_inventario_recursos (Módulo ERP - Almacén)", 
        headers_inv, rows_inv, 
        note="Gestión de existencias de kits de libros, guías académicas y credenciales entregadas a los matriculados.",
        col_widths=[1800, 1600, 2000, 3960]
    )

    # Espacio para el Diagrama Entidad-Relación
    doc.add_apa_figure_placeholder(
        1, 
        "Diagrama Entidad-Relación (DER) del Esquema Integrado CRM-ERP", 
        "Pegar aquí la captura de pantalla del Diagrama Entidad-Relación mostrando la interconexión entre las tablas del CRM (campañas, leads, oportunidades) y del ERP (estudiantes, secciones, matrículas, pagos e inventario).",
        "Elaboración propia generada a partir del esquema relacional en MySQL Server 8.x."
    )

    # =========================================================================
    # BLOQUE 2: COMPORTAMIENTO Y MÉTODOS (LÓGICA DE NEGOCIO ACTIVA)
    # =========================================================================
    doc.add_heading1("Bloque 2: Comportamiento y Métodos (Lógica de Negocio)", page_break_before=True)
    doc.add_paragraph(
        "En una arquitectura empresarial de vanguardia, la base de datos no debe concebirse como un repositorio estático o pasivo "
        "de tuplas. Por el contrario, debe operar como el garante perimetral de las reglas críticas del negocio. "
        "Para dar cumplimiento estricto a las directivas de la actividad, se han desarrollado e implementado tres componentes "
        "programables de lógica procedimental activa: un procedimiento almacenado de proyección de ventas (CRM), un disparador "
        "de alerta y control de quiebre de vacantes (ERP), y un procedimiento almacenado transaccional que materializa la unión "
        "atómica entre ambos subsistemas.",
        align='both'
    )

    # -------------------------------------------------------------------------
    # MÉTODO 1: CRM - FORECAST DE VENTAS
    # -------------------------------------------------------------------------
    doc.add_heading2("2.1. Método en el CRM: Procedimiento Almacenado de Proyección de Ventas (Forecast de Admisiones)")
    doc.add_paragraph(
        "El procedimiento `sp_crm_calcular_forecast_ciclo` permite a la Dirección General y a la Oficina de Administración "
        "proyectar los ingresos económicos brutos y ponderados derivados del embudo de captación comercial por ciclo y sede. "
        "El algoritmo multiplica el monto estimado de cada oportunidad abierta por su probabilidad porcentual de conversión, "
        "generando una métrica estadística formal del flujo de caja esperado antes del inicio de clases:",
        align='both'
    )

    sql_sp_crm = """-- ========================================================================
-- PROCEDIMIENTO ALMACENADO: PROYECCIÓN Y FORECAST DE VENTAS (CRM)
-- Autor: Equipo de Sistemas - Excelencia Seruna S.R.L.
-- Propósito: Calcular el valor esperado del embudo comercial por sede y ciclo.
-- ========================================================================
DELIMITER $$

CREATE PROCEDURE `sp_crm_calcular_forecast_ciclo`(
    IN  p_sede_filtro VARCHAR(20),     -- 'JULIACA', 'PUNO' o 'TODAS'
    IN  p_fecha_corte DATE,            -- Fecha límite para considerar oportunidades
    OUT p_total_oportunidades_activas INT,
    OUT p_monto_bruto_potencial DECIMAL(12,2),
    OUT p_monto_ponderado_forecast DECIMAL(12,2)
)
BEGIN
    -- Manejador de error estándar
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        SET p_total_oportunidades_activas = 0;
        SET p_monto_bruto_potencial = 0.00;
        SET p_monto_ponderado_forecast = 0.00;
        RESIGNAL;
    END;

    -- Cálculo agregado del pipeline activo (excluyendo ganadas y perdidas)
    SELECT 
        COUNT(o.id),
        COALESCE(SUM(o.monto_estimado), 0.00),
        COALESCE(SUM(o.monto_estimado * (o.probabilidad_cierre / 100.0)), 0.00)
    INTO 
        p_total_oportunidades_activas,
        p_monto_bruto_potencial,
        p_monto_ponderado_forecast
    FROM crm_oportunidades o
    INNER JOIN crm_leads_prospectos l ON o.lead_id = l.id
    WHERE o.etapa IN ('PROSPECCION', 'EVALUACION', 'COTIZACION')
      AND o.fecha_cierre_esperada <= p_fecha_corte
      AND (p_sede_filtro = 'TODAS' OR l.sede_interes = p_sede_filtro);

    -- Salida tabular detallada para la visualización del dashboard gerencial
    SELECT 
        l.sede_interes AS Sede,
        l.nivel_interes AS Nivel_Formativo,
        o.etapa AS Etapa_Pipeline,
        COUNT(o.id) AS Cantidad_Prospectos,
        SUM(o.monto_estimado) AS Monto_Bruto_Soles,
        AVG(o.probabilidad_cierre) AS Probabilidad_Promedio_Pct,
        ROUND(SUM(o.monto_estimado * (o.probabilidad_cierre / 100.0)), 2) AS Forecast_Ponderado_Soles
    FROM crm_oportunidades o
    INNER JOIN crm_leads_prospectos l ON o.lead_id = l.id
    WHERE o.etapa IN ('PROSPECCION', 'EVALUACION', 'COTIZACION')
      AND o.fecha_cierre_esperada <= p_fecha_corte
      AND (p_sede_filtro = 'TODAS' OR l.sede_interes = p_sede_filtro)
    GROUP BY l.sede_interes, l.nivel_interes, o.etapa
    ORDER BY l.sede_interes, Forecast_Ponderado_Soles DESC;

END$$

DELIMITER ;"""
    doc.add_code_block(sql_sp_crm, "Script SQL 1: Procedimiento Almacenado de Forecast Comercial en el CRM")

    # -------------------------------------------------------------------------
    # MÉTODO 2: ERP - TRIGGER DE QUIEBRE DE STOCK / VACANTES
    # -------------------------------------------------------------------------
    doc.add_heading2("2.2. Método en el ERP: Disparador (Trigger) de Alerta y Control de Quiebre de Vacantes")
    doc.add_paragraph(
        "El disparador `trg_erp_verificar_vacantes_seccion` opera como una regla de negocio reactiva e inviolable a nivel de motor. "
        "Se ejecuta de forma previa a la inserción de cualquier matrícula (`BEFORE INSERT ON erp_matriculas`). "
        "Si el aula no dispone de vacantes (`vacantes_disponibles <= 0`), aborta la operación arrojando un error personalizado "
        "con `SIGNAL SQLSTATE '45000'`. Asimismo, descuenta el cupo disponible y, si las vacantes caen por debajo del umbral de seguridad, "
        "inserta automáticamente una alerta administrativa para que la dirección proceda con la apertura de una nueva sección paralela:",
        align='both'
    )

    sql_trg_erp = """-- ========================================================================
-- DISPARADOR: CONTROL ESTRICTO DE VACANTES Y ALERTA DE QUIEBRE (ERP)
-- Evento: BEFORE INSERT ON erp_matriculas
-- Propósito: Impedir la sobreventa de aulas y auditar alertas de quiebre.
-- ========================================================================
DELIMITER $$

CREATE TRIGGER `trg_erp_verificar_vacantes_seccion`
BEFORE INSERT ON `erp_matriculas`
FOR EACH ROW
BEGIN
    DECLARE v_disponibles INT DEFAULT 0;
    DECLARE v_totales INT DEFAULT 0;
    DECLARE v_alerta_umbral INT DEFAULT 5;
    DECLARE v_nombre_aula VARCHAR(100);

    -- Consultar la disponibilidad física de cupos en la sección destino
    SELECT 
        vacantes_disponibles, 
        vacantes_totales, 
        punto_alerta_quiebre,
        CONCAT('Sede: ', sede, ' - Grado ID: ', grado_id, ' - Sec: ', letra_seccion)
    INTO 
        v_disponibles, 
        v_totales, 
        v_alerta_umbral,
        v_nombre_aula
    FROM erp_secciones
    WHERE id = NEW.seccion_id;

    -- REGLA 1: VALIDACIÓN INFRANQUEABLE DE DISPONIBILIDAD
    IF v_disponibles <= 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'ERROR OPERATIVO ERP: Quiebre de capacidad. La sección seleccionada no cuenta con vacantes disponibles.';
    END IF;

    -- REGLA 2: ACTUALIZACIÓN ATÓMICA DE CAPACIDAD DE LA SECCIÓN
    UPDATE erp_secciones
    SET 
        vacantes_ocupadas = vacantes_ocupadas + 1,
        vacantes_disponibles = vacantes_disponibles - 1
    WHERE id = NEW.seccion_id;

    -- REGLA 3: DISPARO DE ALERTA TEMPRANA DE QUIEBRE DE STOCK (UMBRAL MÍNIMO)
    IF (v_disponibles - 1) <= v_alerta_umbral THEN
        -- Se registra evento en la tabla de auditoría y notificaciones internas
        INSERT INTO erp_alertas_sistema (
            modulo_origen,
            tipo_alerta,
            descripcion_evento,
            nivel_severidad,
            fecha_registro
        ) VALUES (
            'ERP_MATRICULAS',
            'ALERTA_QUIEBRE_VACANTES',
            CONCAT('Atención Dirección: El aula ', v_nombre_aula, ' ha alcanzado el umbral crítico. Vacantes restantes: ', (v_disponibles - 1)),
            'ALTA',
            NOW()
        );
    END IF;

END$$

DELIMITER ;"""
    doc.add_code_block(sql_trg_erp, "Script SQL 2: Disparador (Trigger) de Control y Alerta de Quiebre de Vacantes en el ERP")

    # -------------------------------------------------------------------------
    # MÉTODO 3: TRANSACCIONAL CRUZADO (CRM A ERP) - OBLIGATORIO
    # -------------------------------------------------------------------------
    doc.add_heading2("2.3. Método Transaccional de Integración Cruzada: Formalización de Matrícula (CRM a ERP)")
    doc.add_paragraph(
        "El procedimiento almacenado `sp_transaccional_crm_a_erp_formalizar_matricula` representa el puente de integración fundamental "
        "entre el mundo comercial del CRM y el mundo operativo del ERP. Cuando un asesor de admisiones aprueba una oportunidad "
        "comercial tras la recepción conforme del pago, este método orquesta una transacción multi-tabla indivisible:",
        align='both'
    )
    doc.add_bullet_item("Paso 1 (Aislamiento Pesimista):", "Aplica un bloqueo exclusivo mediante `SELECT ... FOR UPDATE` sobre el registro del aula en `erp_secciones` para evitar condiciones de carrera si dos cajeros matriculan al mismo tiempo en el último cupo.")
    doc.add_bullet_item("Paso 2 (Promoción de Lead a Estudiante):", "Valida si el prospecto ya existe en `erp_estudiantes` por DNI. De ser un alumno nuevo, crea su expediente maestro oficial conservando trazabilidad histórica.")
    doc.add_bullet_item("Paso 3 (Formalización de Matrícula):", "Inserta la matrícula oficial en `erp_matriculas`, ligándola explícitamente a la oportunidad del CRM (`oportunidad_origen_id`).")
    doc.add_bullet_item("Paso 4 (Registro Contable y Descuento de Inventario):", "Registra el comprobante en `erp_comprobantes_pago`, descuenta el kit de guías/libros en `erp_inventario_recursos` y actualiza la oportunidad del CRM a estado 'GANADA'.")
    doc.add_bullet_item("Paso 5 (Control de Fallos ACID):", "Todo el proceso se encierra en una transacción atómica protegida por un manejador `DECLARE EXIT HANDLER FOR SQLEXCEPTION` que ejecuta `ROLLBACK` total ante cualquier contingencia.")

    sql_sp_cross = """-- ========================================================================
-- PROCEDIMIENTO ALMACENADO TRANSACCIONAL: INTEGRACIÓN CRM -> ERP
-- Autor: Equipo de Sistemas - Excelencia Seruna S.R.L.
-- Propósito: Cierre de Oportunidad CRM, Alta de Estudiante, Matrícula formal,
--            Emisión de Comprobante y Descuento de Kit de Estudios en Almacén.
-- ========================================================================
DELIMITER $$

CREATE PROCEDURE `sp_transaccional_crm_a_erp_formalizar_matricula`(
    IN  p_oportunidad_id        INT,
    IN  p_seccion_id            INT,
    IN  p_periodo_id            INT,
    IN  p_monto_pago            DECIMAL(10,2),
    IN  p_metodo_pago           VARCHAR(30),
    IN  p_num_operacion_bancaria VARCHAR(40),
    IN  p_sku_kit_academico     VARCHAR(30),
    OUT p_codigo_matricula_gen  VARCHAR(30),
    OUT p_mensaje_resultado     VARCHAR(200)
)
SP_BLOQUE: BEGIN
    -- Variables de control interno
    DECLARE v_lead_id INT;
    DECLARE v_dni_postulante VARCHAR(12);
    DECLARE v_nombres VARCHAR(80);
    DECLARE v_apellidos VARCHAR(80);
    DECLARE v_telefono VARCHAR(20);
    DECLARE v_estudiante_id INT;
    DECLARE v_matricula_id INT;
    DECLARE v_vacantes_disponibles INT;
    DECLARE v_stock_kit INT;
    DECLARE v_etapa_actual VARCHAR(30);

    -- MANEJADOR TRANSACCIONAL ANTE CUALQUIER EXCEPCIÓN O FALLO
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK; -- Deshace todas las operaciones previas garantizando Atomicidad
        SET p_codigo_matricula_gen = NULL;
        SET p_mensaje_resultado = 'ERROR FATAL: Transacción cancelada por fallo en BD. Se ejecutó Rollback automático.';
    END;

    -- 1. INICIO FORMAL DE LA TRANSACCIÓN ACID
    START TRANSACTION;

    -- 2. VERIFICACIÓN Y LECTURA BLOQUEANTE DE LA OPORTUNIDAD EN CRM
    SELECT lead_id, etapa 
    INTO v_lead_id, v_etapa_actual
    FROM crm_oportunidades 
    WHERE id = p_oportunidad_id 
    FOR UPDATE;

    IF v_lead_id IS NULL THEN
        ROLLBACK;
        SET p_mensaje_resultado = 'ERROR: La oportunidad comercial especificada no existe en el CRM.';
        LEAVE SP_BLOQUE;
    END IF;

    IF v_etapa_actual = 'GANADA' THEN
        ROLLBACK;
        SET p_mensaje_resultado = 'ERROR: Esta oportunidad ya fue cerrada y formalizada previamente.';
        LEAVE SP_BLOQUE;
    END IF;

    -- 3. CONTROL DE CONCURRENCIA: BLOQUEO PESIMISTA DEL AULA EN EL ERP
    SELECT vacantes_disponibles 
    INTO v_vacantes_disponibles
    FROM erp_secciones 
    WHERE id = p_seccion_id 
    FOR UPDATE;

    IF v_vacantes_disponibles <= 0 THEN
        ROLLBACK;
        SET p_mensaje_resultado = 'ERROR: No existen vacantes disponibles en la sección seleccionada.';
        LEAVE SP_BLOQUE;
    END IF;

    -- 4. OBTENER DATOS DEL LEAD COMERCIAL
    SELECT dni, nombres, apellidos, telefono_contacto
    INTO v_dni_postulante, v_nombres, v_apellidos, v_telefono
    FROM crm_leads_prospectos
    WHERE id = v_lead_id;

    -- 5. VERIFICAR O CREAR AL ESTUDIANTE EN EL MAESTRO DE ALUMNOS (ERP)
    SELECT id INTO v_estudiante_id 
    FROM erp_estudiantes 
    WHERE dni = v_dni_postulante;

    IF v_estudiante_id IS NULL THEN
        -- Alumno nuevo: se le da de alta formal en el padrón ERP
        INSERT INTO erp_estudiantes (
            codigo_estudiante, dni, nombres, apellido_paterno, apellido_materno,
            fecha_nacimiento, genero, direccion_residencia, telefono_emergencia
        ) VALUES (
            CONCAT('EST-', YEAR(NOW()), '-', LPAD(FLOOR(RAND()*99999), 5, '0')),
            v_dni_postulante, v_nombres, SUBSTRING_INDEX(v_apellidos, ' ', 1),
            SUBSTRING_INDEX(v_apellidos, ' ', -1), '2008-05-15', 'MASCULINO',
            'Registrado vía Admisión Digital', v_telefono
        );
        SET v_estudiante_id = LAST_INSERT_ID();
    END IF;

    -- 6. GENERAR CÓDIGO DE MATRÍCULA E INSERTAR REGISTRO EN ERP
    SET p_codigo_matricula_gen = CONCAT('MAT-', YEAR(NOW()), '-', LPAD(v_estudiante_id, 5, '0'));

    INSERT INTO erp_matriculas (
        numero_matricula, oportunidad_origen_id, estudiante_id,
        seccion_id, periodo_id, fecha_formalizacion, estado_matricula
    ) VALUES (
        p_codigo_matricula_gen, p_oportunidad_id, v_estudiante_id,
        p_seccion_id, p_periodo_id, NOW(), 'PAGADA'
    );
    SET v_matricula_id = LAST_INSERT_ID();

    -- (Nota: El trigger trg_erp_verificar_vacantes_seccion se disparará automáticamente aquí,
    -- descontando la vacante y generando alertas si aplica).

    -- 7. EMISIÓN DEL COMPROBANTE DE PAGO EN CAJA ERP
    INSERT INTO erp_comprobantes_pago (
        matricula_id, serie_comprobante, correlativo_numero, concepto_pago,
        monto_total, metodo_pago, numero_operacion_bancaria, estado_pago
    ) VALUES (
        v_matricula_id, 'B001', LPAD(v_matricula_id, 8, '0'), 'DERECHO_MATRICULA',
        p_monto_pago, p_metodo_pago, p_num_operacion_bancaria, 'CANCELADO'
    );

    -- 8. DESCUENTO DE MATERIAL EDUCATIVO EN ALMACÉN (ERP INVENTARIO)
    IF p_sku_kit_academico IS NOT NULL THEN
        SELECT stock_actual INTO v_stock_kit
        FROM erp_inventario_recursos
        WHERE codigo_sku = p_sku_kit_academico
        FOR UPDATE;

        IF v_stock_kit > 0 THEN
            UPDATE erp_inventario_recursos
            SET stock_actual = stock_actual - 1
            WHERE codigo_sku = p_sku_kit_academico;
        END IF;
    END IF;

    -- 9. CIERRE FORMAL DE LA ETAPA COMERCIAL EN EL CRM
    UPDATE crm_oportunidades
    SET 
        etapa = 'GANADA',
        probabilidad_cierre = 100.00,
        fecha_cierre_real = NOW()
    WHERE id = p_oportunidad_id;

    UPDATE crm_leads_prospectos
    SET estado_lead = 'CONVERTIDO'
    WHERE id = v_lead_id;

    -- 10. CONFIRMACIÓN Y PERMANENCIA DEFINITIVA EN DISCO
    COMMIT;
    SET p_mensaje_resultado = CONCAT('ÉXITO: Matrícula formalizada correctamente con código ', p_codigo_matricula_gen);

END SP_BLOQUE$$

DELIMITER ;"""
    doc.add_code_block(sql_sp_cross, "Script SQL 3: Procedimiento Almacenado Transaccional de Integración Cruzada CRM a ERP")

    # =========================================================================
    # BLOQUE 3: SUSTENTO Y JUSTIFICACIÓN TÉCNICA
    # =========================================================================
    doc.add_heading1("Bloque 3: Sustento y Justificación Técnica", page_break_before=True)
    doc.add_paragraph(
        "A continuación se presenta la fundamentación teórica y técnica que respalda las decisiones de diseño adoptadas en la arquitectura "
        "de datos, respondiendo con rigurosidad ingenieril a las dos interrogantes centrales formuladas en la guía de la actividad.",
        align='both'
    )

    doc.add_heading2("3.1. Justificación de la Trazabilidad e Integración de los Procesos Core")
    doc.add_paragraph(
        "¿Cómo se garantiza la trazabilidad y la integración de los procesos core del sistema? "
        "En la arquitectura propuesta para Excelencia Seruna, la trazabilidad se garantiza mediante una cadena ininterrumpida de "
        "Claves Primarias (PK) y Claves Foráneas (FK) fuertemente tipadas que vinculan el ciclo de vida completo del estudiante, "
        "desde su primera interacción comercial como prospecto anónimo hasta su consolidación académica como alumno matriculado.",
        align='both'
    )
    doc.add_paragraph(
        "El ciclo se articula a través de las siguientes etapas secuenciales integradas:",
        align='both'
    )
    doc.add_bullet_item("1. Fase de Atracción Publicitaria:", "La campaña comercial (`crm_campanas.id`) atrae a un prospecto, cuyo registro se almacena en `crm_leads_prospectos` con la clave foránea `campana_id`. Esto permite calcular con precisión el Costo de Adquisición de Clientes (CAC) y el Retorno de Inversión (ROI).")
    doc.add_bullet_item("2. Fase de Interacción Comercial:", "Cada llamada o mensaje de asesoría genera una tupla en `crm_interacciones` ligada a través de `lead_id`. Esto garantiza que cualquier asesor de Juliaca o Puno consulte en tiempo real el historial de acuerdos.")
    doc.add_bullet_item("3. Fase de Oportunidad y Pipeline:", "Al manifestar interés formal, se crea una tupla en `crm_oportunidades` vinculada mediante `lead_id`. La probabilidad de cierre y el monto proyectado alimentan el forecast financiero del colegio.")
    doc.add_bullet_item("4. Fase de Transición y Promoción a Estudiante:", "Al ganarse la oportunidad, el procedimiento transaccional hereda el DNI y datos biográficos hacia `erp_estudiantes`. El DNI opera como clave natural única de validación (`UNIQUE`), impidiendo que un alumno sea registrado por duplicado.")
    doc.add_bullet_item("5. Fase de Formalización Operativa (ERP):", "Se genera la matrícula en `erp_matriculas`, la cual contiene una clave foránea explícita de integración denominada `oportunidad_origen_id` apuntando a `crm_oportunidades.id`, además de `estudiante_id`, `seccion_id` y `periodo_id`.")
    doc.add_bullet_item("6. Fase de Conciliación Contable y Almacén:", "La matrícula formalizada se enlaza con `erp_comprobantes_pago` mediante `matricula_id`, y con `erp_inventario_recursos` para descontar el kit de libros o guías académicas entregadas.")

    doc.add_paragraph(
        "En la Tabla 13 se resume la matriz de trazabilidad y claves foráneas que aseguran la integración sin datos aislados.",
        align='both'
    )

    headers_traz = ["Etapa del Proceso", "Tabla Origen", "Clave Foránea (FK)", "Tabla Destino (PK Conectada)", "Impacto en Integración y Anti-Silo"]
    rows_traz = [
        ["Captación Inicial", "crm_leads_prospectos", "campana_id", "crm_campanas (id)", "Atribución comercial directa del origen del postulante."],
        ["Seguimiento", "crm_interacciones", "lead_id", "crm_leads_prospectos (id)", "Historial completo de contactos; evita atenciones duplicadas."],
        ["Prospección", "crm_oportunidades", "lead_id", "crm_leads_prospectos (id)", "Seguimiento económico de probabilidad de matrícula."],
        ["Transición Core", "erp_matriculas", "oportunidad_origen_id", "crm_oportunidades (id)", "Conexión indeleble entre venta comercial y servicio escolar."],
        ["Asignación Aula", "erp_matriculas", "seccion_id", "erp_secciones (id)", "Garantiza cupo físico y previene sobreventa en aula."],
        ["Cobranza Formal", "erp_comprobantes_pago", "matricula_id", "erp_matriculas (id)", "Conciliación contable exacta sin desvío de fondos."],
        ["Entrega Material", "erp_inventario_recursos", "grado_aplicable_id", "erp_grados (id)", "Control físico de guías entregadas por plan de estudios."]
    ]
    doc.add_apa_table(
        13, "Matriz de Trazabilidad e Integración Relacional de Procesos Core", 
        headers_traz, rows_traz, 
        note="Mapeo de integridad referencial que elimina silos de información y datos huérfanos entre CRM y ERP.",
        col_widths=[1400, 1800, 1800, 1900, 2460]
    )

    doc.add_paragraph(
        "¿Cómo este diseño evita la existencia de datos aislados o la duplicidad de información? "
        "Tradicionalmente, las instituciones que adquieren un software CRM comercial separado de su sistema de notas o ERP sufren "
        "del fenómeno de los 'Silos de Datos' (Data Silos), donde el asesor de admisiones registra al alumno en una plataforma externa "
        "y luego la secretaria vuelve a tipear su nombre en un Excel escolar. "
        "El diseño propuesto erradica este problema mediante tres pilares de ingeniería:",
        align='both'
    )
    doc.add_bullet_item("Identificador Natural Único (DNI):", "El DNI del estudiante posee restricción de unicidad estricta en ambas tablas maestras (`crm_leads_prospectos.dni` y `erp_estudiantes.dni`). El procedimiento transaccional valida la existencia previa antes de crear duplicados, asegurando que un mismo estudiante conserve un expediente histórico único a lo largo de los años.")
    doc.add_bullet_item("Base de Datos Transaccional Unificada (Single Source of Truth):", "Al compartir el mismo motor relacional MySQL 8.x bajo un catálogo normalizado, no existen procesos de sincronización asíncrona ni copias intermedias de datos. La matrícula lee los datos validados del prospecto en la misma transacción en que se emite la boleta.")
    doc.add_bullet_item("Políticas de Integridad Referencial Restrictiva:", "Todas las relaciones maestras implementan `ON DELETE RESTRICT`, impidiendo que un usuario elimine a un estudiante si este posee matrículas activas, o que se elimine una sección si tiene alumnos asignados, garantizando la consistencia histórica del archivo institucional.")

    doc.add_heading2("3.2. Justificación de la Integridad y Consistencia (Propiedades ACID)")
    doc.add_paragraph(
        "¿Cómo se aplica la integridad y consistencia bajo las propiedades ACID? "
        "El modelo relacional diseñado para el Colegio y Academia Excelencia Seruna asegura que las transacciones escolares críticas "
        "—como la formalización de matrícula, el cobro de derechos y el descuento de vacantes— se ejecuten con confiabilidad absoluta. "
        "A continuación se fundamenta detalladamente cómo se garantizan las cuatro propiedades del estándar ACID en el motor InnoDB:",
        align='both'
    )

    # 1. Atomicidad
    doc.add_paragraph("A - Atomicidad (Atomicity): Principio del Todo o Nada", bold=True, first_line_indent=720)
    doc.add_paragraph(
        "La atomicidad establece que una transacción compleja debe ejecutarse en su totalidad o no ejecutarse en absoluto. "
        "En el procedimiento `sp_transaccional_crm_a_erp_formalizar_matricula`, el alta del estudiante, el registro de matrícula, "
        "la emisión de la boleta de pago, la actualización de la oportunidad comercial y el descuento de vacantes conforman una "
        "única unidad lógica de trabajo indivisible delimitada por `START TRANSACTION` y `COMMIT`. "
        "Si durante el proceso sobreviene una caída de energía, una falla de red o un error en la tabla de comprobantes, se activa "
        "automáticamente el manejador de excepciones `DECLARE EXIT HANDLER FOR SQLEXCEPTION`, el cual ejecuta una instrucción `ROLLBACK`. "
        "Esto revierte cualquier cambio intermedio, garantizando que jamás existirá un alumno matriculado sin comprobante de pago, "
        "ni una oportunidad comercial ganada sin vacante asignada.",
        align='both', first_line_indent=720
    )

    # 2. Consistencia
    doc.add_paragraph("C - Consistencia (Consistency): Cumplimiento Estricto de Reglas e Invariantes", bold=True, first_line_indent=720)
    doc.add_paragraph(
        "La consistencia asegura que una transacción únicamente transforme la base de datos desde un estado válido hacia otro estado "
        "válido, respetando todas las invariantes y restricciones declaradas. "
        "En este diseño, la consistencia se respalda a nivel del motor relacional mediante:",
        align='both', first_line_indent=720
    )
    doc.add_bullet_item("Restricciones CHECK Declarativas:", "En la tabla `erp_secciones`, la restricción `CHECK (vacantes_disponibles >= 0)` hace físicamente imposible que un aula albergue más alumnos de su capacidad máxima autorizada por Defensa Civil o el MINEDU.")
    doc.add_bullet_item("Restricciones de Dominio y Unicidad:", "El campo `numero_matricula` y el `dni` cuentan con índices `UNIQUE`, impidiendo la duplicidad de carnés o expedientes bajo cualquier circunstancia.")
    doc.add_bullet_item("Disparadores de Validación Previa (Triggers):", "El disparador `trg_erp_verificar_vacantes_seccion` valida el inventario de cupos antes de permitir la persistencia en disco, bloqueando cualquier intento de manipulación manual indebida desde el backend.")

    # 3. Aislamiento
    doc.add_paragraph("I - Aislamiento (Isolation): Control Concurrente en Épocas de Matrícula", bold=True, first_line_indent=720)
    doc.add_paragraph(
        "El aislamiento garantiza que múltiples transacciones concurrentes se ejecuten sin interferir entre sí, como si operaran "
        "de manera secuencial. Durante los meses de febrero y marzo en Juliaca y Puno, decenas de usuarios (recepcionistas, cajeros y padres "
        "desde el portal web) intentan matricular simultáneamente en las mismas secciones con cupos limitados. "
        "Para evitar anomalías clásicas de concurrencia como Lecturas Sucias (*Dirty Reads*), Actualizaciones Perdidas (*Lost Updates*) "
        "o Condiciones de Carrera (*Race Conditions*), la base de datos implementa:",
        align='both', first_line_indent=720
    )
    doc.add_bullet_item("Nivel de Aislamiento REPEATABLE READ:", "Nivel estándar por defecto de MySQL InnoDB con soporte de lectura consistente no bloqueante mediante control de concurrencia multiversión (MVCC).")
    doc.add_bullet_item("Bloqueo Pesimista Exclusivo (Pessimistic Row Locking):", "Al evaluar la sección, el procedimiento ejecuta la instrucción `SELECT vacantes_disponibles FROM erp_secciones WHERE id = ... FOR UPDATE;`. Esto bloquea a nivel de fila (*Exclusive Row Lock*) el registro del aula específica. Si un segundo usuario intenta matricularse en el mismo instante, su transacción queda temporalmente en cola de espera hasta que la primera confirme su `COMMIT` o `ROLLBACK`, impidiendo de forma matemática que dos estudiantes reserven el último cupo disponible.")

    # 4. Durabilidad
    doc.add_paragraph("D - Durabilidad (Durability): Persistencia Indeleble y Tolerancia a Fallos", bold=True, first_line_indent=720)
    doc.add_paragraph(
        "La durabilidad asegura que una vez que una transacción ha ejecutado un `COMMIT` exitoso, sus efectos son permanentes "
        "y perduran en el tiempo, resistiendo caídas abruptas del sistema operativo o fallos eléctricos en el servidor Cloud VPS. "
        "Esto se logra mediante la tecnología del motor transaccional InnoDB de MySQL:",
        align='both', first_line_indent=720
    )
    doc.add_bullet_item("Write-Ahead Logging (WAL) y Redo Log:", "Antes de escribir los bloques de datos definitivos en las tablas (`ibdata` o `.ibd`), el motor escribe secuencialmente los cambios en el archivo de registro `redo log` en disco de estado sólido NVMe.")
    doc.add_bullet_item("Sincronización Estricta (Flush on Commit):", "El servidor se encuentra configurado con el parámetro `innodb_flush_log_at_trx_commit = 1`, lo que obliga a vaciar el búfer de registro a disco físico en cada confirmación de matrícula.")
    doc.add_bullet_item("Buffer de Doble Escritura (Doublewrite Buffer):", "Mecanismo que previene la corrupción de páginas de datos a nivel de sistema operativo en caso de corte intempestivo de energía durante la escritura física.")

    # =========================================================================
    # CONCLUSIONES Y RECOMENDACIONES
    # =========================================================================
    doc.add_heading1("Conclusiones y Recomendaciones", page_break_before=True)
    doc.add_heading2("Conclusiones")
    doc.add_bullet_item("Integración Funcional y Cohesión de Datos:", "Se ha diseñado un modelo de base de datos Objeto-Relacional integral que articula armónicamente las fases de captación comercial (CRM) con la gestión operativa escolar (ERP) para el Colegio y Academia Excelencia Seruna S.R.L., erradicando los cuellos de botella y la fragmentación documental histórica.")
    doc.add_bullet_item("Base de Datos Activa y Automatizada:", "Mediante la implementación de Stored Procedures y Triggers, la base de datos asume un rol proactivo en el cumplimiento de las reglas del negocio, automatizando el forecast de ventas, el control estricto de vacantes y la formalización transaccional de matrículas.")
    doc.add_bullet_item("Blindaje Transaccional ACID:", "La inclusión de transacciones atómicas con manejo de excepciones `SQLEXCEPTION`, bloqueos pesimistas `SELECT ... FOR UPDATE` y restricciones declarativas `CHECK` garantiza la consistencia e integridad absoluta de los datos institucionales bajo alta concurrencia.")

    doc.add_heading2("Recomendaciones")
    doc.add_bullet_item("Plan de Mantenimiento e Indexación:", "Se sugiere programar rutinas de mantenimiento periódico sobre los índices B-Tree de las claves foráneas y columnas de filtrado frecuente (`dni`, `seccion_id`, `etapa`) para mantener tiempos de respuesta sub-segundo a medida que crezca el padrón histórico.")
    doc.add_bullet_item("Política de Copias de Respaldo Automatizadas:", "Configurar mediante el panel FastPanel copias de seguridad automáticas diarias (`mysqldump` con volcado consistente `--single-transaction`) y replicación hacia almacenamiento seguro externo.")

    # =========================================================================
    # REFERENCIAS BIBLIOGRÁFICAS (APA 7MA EDICIÓN)
    # =========================================================================
    doc.add_heading1("Referencias", page_break_before=True)

    referencias = [
        ("Date, C. J. (2004). ", "An Introduction to Database Systems ", "(8va ed.). Addison-Wesley."),
        ("Elmasri, R., & Navathe, S. B. (2017). ", "Fundamentals of Database Systems ", "(7ma ed.). Pearson Education."),
        ("Garcia-Molina, H., Ullman, J. D., & Widom, J. (2008). ", "Database Systems: The Complete Book ", "(2da ed.). Prentice Hall."),
        ("Oracle Corporation. (2024). ", "MySQL 8.0 Reference Manual: InnoDB Storage Engine and Transaction Model. ", "Oracle Documentation. https://dev.mysql.com/doc/refman/8.0/en/innodb-storage-engine.html"),
        ("Pressman, R. S., & Maxim, B. R. (2020). ", "Software Engineering: A Practitioner's Approach ", "(9na ed.). McGraw-Hill Education."),
        ("Silberschatz, A., Korth, H. F., & Sudarshan, S. (2019). ", "Database System Concepts ", "(7ma ed.). McGraw-Hill Education.")
    ]

    for autor, titulo_obra, fuente in referencias:
        from docx_builder import escape_xml
        p_pr = '<w:pPr><w:ind w:left="720" w:hanging="720"/><w:spacing w:after="160" w:line="360" w:lineRule="auto"/></w:pPr>'
        autor_xml = escape_xml(autor)
        titulo_xml = escape_xml(titulo_obra)
        fuente_xml = escape_xml(fuente)
        
        item_xml = (f'<w:p>{p_pr}'
                    f'<w:r><w:rPr><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t xml:space="preserve">{autor_xml}</w:t></w:r>'
                    f'<w:r><w:rPr><w:i/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t xml:space="preserve">{titulo_xml}</w:t></w:r>'
                    f'<w:r><w:rPr><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t xml:space="preserve">{fuente_xml}</w:t></w:r>'
                    f'</w:p>')
        doc.body_elements.append(item_xml)

    # GUARDAR DOCUMENTO FINAL
    output_dir = "output"
    os.makedirs(output_dir, exist_ok=True)
    out_file = os.path.join(output_dir, "EVIDENCIA_01_DISENO_BASE_DE_DATOS_APA7.docx")
    saved_path = doc.save(out_file)
    print(f"[EXITO TOTAL] Documento de Evidencia 01 guardado en: {saved_path}")

if __name__ == "__main__":
    build_evidencia1_report()

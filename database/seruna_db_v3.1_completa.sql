-- ================================================================
--  SERUNA DB v3.1  —  Colegio Particular Excelencia Seruna S.R.L.
--  Sede Juliaca  |  Niveles: Primaria y Secundaria
--  Motor: MySQL 8.0  |  Charset: utf8mb4_unicode_ci
--
--  CHANGELOG v3.1 (sobre v3.0):
--    + configuracion_colegio      (mejora #3  — datos institucionales para PDFs)
--    + deleted_at en 4 tablas     (mejora #4  — soft delete)
--    + auditoria_financiera        (mejora #2  — trazabilidad financiera)
--    + historial_cuotas           (mejora #5  — cambios en cuotas)
--    + historial_calificaciones   (mejora #12 — cambios en notas)
--    + documentos_estudiante      (mejora #6  — expediente digital)
--    + incidencias_estudiantes    (mejora #7  — libro disciplinario)
--    + notificaciones             (mejora #14 — portal apoderado)
--    + capacidad_max en grados_secciones  (datamart KPI-2)
--    + índices adicionales        (mejora #10)
--    + triggers para auditoría y historial de calificaciones
--    + vistas soft-delete para usuarios activos
--    + sp_procesar_cuotas_vencidas (reemplaza EVENTS para compatibilidad phpMyAdmin/hosting)
-- ================================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION';

-- ================================================================
-- 1. BASE DE DATOS
-- ================================================================
DROP DATABASE IF EXISTS seruna_db;
CREATE DATABASE seruna_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE seruna_db;

-- ================================================================
-- 2. CONFIGURACIÓN INSTITUCIONAL  [NUEVA v3.1 — mejora #3]
--    Datos del colegio usados en PDFs, certificados y recibos.
-- ================================================================
CREATE TABLE configuracion_colegio (
    id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    razon_social        VARCHAR(200) NOT NULL,
    ruc                 VARCHAR(11)  NOT NULL,
    codigo_modular      VARCHAR(15)  NULL COMMENT 'Código modular MINEDU',
    ugel                VARCHAR(100) NULL COMMENT 'UGEL a la que pertenece',
    dre                 VARCHAR(100) NULL COMMENT 'Dirección Regional de Educación',
    nivel_educativo     VARCHAR(100) NOT NULL DEFAULT 'Educación Básica Regular - Primaria y Secundaria',
    direccion           VARCHAR(300) NOT NULL,
    distrito            VARCHAR(100) NULL,
    provincia           VARCHAR(100) NULL,
    departamento        VARCHAR(100) NULL DEFAULT 'Puno',
    telefono            VARCHAR(20)  NULL,
    email               VARCHAR(150) NULL,
    sitio_web           VARCHAR(200) NULL,
    logo_url            VARCHAR(500) NULL COMMENT 'URL del logo en almacenamiento externo',
    nombre_director     VARCHAR(200) NULL,
    dni_director        VARCHAR(12)  NULL,
    firma_director_url  VARCHAR(500) NULL COMMENT 'URL de imagen de firma',
    sello_url           VARCHAR(500) NULL COMMENT 'URL de imagen del sello institucional',
    resolucion_autorizacion VARCHAR(100) NULL COMMENT 'N° resolución de autorización MINEDU',
    updated_at          TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='Datos institucionales del colegio para documentos y PDFs';

-- ================================================================
-- 3. CONFIGURACIÓN ANUAL ESCOLAR
--    Regla legal: matrícula ≤ pensión (D.S. N.° 004-98-ED)
-- ================================================================
CREATE TABLE anio_escolar_config (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    anio            YEAR        NOT NULL UNIQUE,
    monto_cuota_ingreso_primaria   DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_matricula_primaria       DECIMAL(8,2) NOT NULL,
    monto_pension_primaria         DECIMAL(8,2) NOT NULL,
    monto_cuota_ingreso_secundaria DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_matricula_secundaria     DECIMAL(8,2) NOT NULL,
    monto_pension_secundaria       DECIMAL(8,2) NOT NULL,
    dias_mora                      TINYINT UNSIGNED NOT NULL DEFAULT 5,
    porcentaje_mora                DECIMAL(5,2)     NOT NULL DEFAULT 0.00,
    fecha_inicio_anio              DATE NOT NULL,
    fecha_fin_anio                 DATE NOT NULL,
    activo                         TINYINT(1) NOT NULL DEFAULT 0,
    created_at                     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at                     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_matricula_primaria   CHECK (monto_matricula_primaria   <= monto_pension_primaria),
    CONSTRAINT chk_matricula_secundaria CHECK (monto_matricula_secundaria <= monto_pension_secundaria)
) ENGINE=InnoDB COMMENT='Configuración económica anual del colegio';

-- ================================================================
-- 4. USUARIOS  [modificada v3.1: agrega deleted_at — mejora #4]
-- ================================================================
CREATE TABLE usuarios (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre        VARCHAR(100) NOT NULL,
    apellidos     VARCHAR(150) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol           ENUM('admin','docente','estudiante','apoderado') NOT NULL DEFAULT 'estudiante',
    avatar_url    VARCHAR(500)  NULL,
    activo        TINYINT(1)   NOT NULL DEFAULT 1,
    ultimo_login  DATETIME      NULL,
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at    DATETIME      NULL COMMENT 'Soft delete — NULL = activo',
    INDEX idx_rol        (rol),
    INDEX idx_activo     (activo),
    INDEX idx_deleted_at (deleted_at)
) ENGINE=InnoDB COMMENT='Tabla central de autenticación y roles';

-- ================================================================
-- 5. ESTUDIANTES  [modificada v3.1: agrega DNI, SIAGIE, deleted_at]
-- ================================================================
CREATE TABLE estudiantes (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario       INT UNSIGNED NOT NULL UNIQUE,
    dni              VARCHAR(20)  NOT NULL UNIQUE,
    codigo_siagie    VARCHAR(20)  NULL UNIQUE,
    nombre           VARCHAR(100) NOT NULL,
    apellido_paterno VARCHAR(100) NOT NULL,
    apellido_materno VARCHAR(100) NOT NULL,
    fecha_nacimiento DATE         NOT NULL,
    genero           ENUM('M','F','Otro') NOT NULL DEFAULT 'M',
    direccion        VARCHAR(300)  NULL,
    telefono         VARCHAR(20)   NULL,
    foto_url         VARCHAR(500)  NULL,
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at       DATETIME      NULL COMMENT 'Soft delete',
    CONSTRAINT fk_est_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_dni         (dni),
    INDEX idx_cod_siagie  (codigo_siagie),
    INDEX idx_est_deleted (deleted_at)
) ENGINE=InnoDB COMMENT='Perfil académico del estudiante';

-- ================================================================
-- 6. PROFESORES  [modificada v3.1: agrega DNI, deleted_at]
-- ================================================================
CREATE TABLE profesores (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario       INT UNSIGNED NOT NULL UNIQUE,
    dni              VARCHAR(20)  NOT NULL UNIQUE,
    nombre           VARCHAR(100) NOT NULL,
    apellido_paterno VARCHAR(100) NOT NULL,
    apellido_materno VARCHAR(100) NOT NULL,
    especialidad     VARCHAR(200)  NULL,
    telefono         VARCHAR(20)   NULL,
    fecha_ingreso    DATE          NULL,
    activo           TINYINT(1)   NOT NULL DEFAULT 1,
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at       DATETIME      NULL COMMENT 'Soft delete',
    CONSTRAINT fk_prof_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_dni_prof    (dni),
    INDEX idx_prof_deleted (deleted_at)
) ENGINE=InnoDB COMMENT='Perfil del docente';

-- ================================================================
-- 7. APODERADOS  [modificada v3.1: agrega deleted_at]
-- ================================================================
CREATE TABLE apoderados (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario       INT UNSIGNED NOT NULL UNIQUE,
    dni              VARCHAR(20)  NOT NULL UNIQUE,
    nombre           VARCHAR(100) NOT NULL,
    apellido_paterno VARCHAR(100) NOT NULL,
    apellido_materno VARCHAR(100) NOT NULL,
    telefono_celular VARCHAR(20)   NULL,
    telefono_fijo    VARCHAR(20)   NULL,
    email_contacto   VARCHAR(150)  NULL,
    ocupacion        VARCHAR(150)  NULL,
    direccion        VARCHAR(300)  NULL,
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at       DATETIME      NULL COMMENT 'Soft delete',
    CONSTRAINT fk_apo_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_dni_apo    (dni),
    INDEX idx_apo_deleted (deleted_at)
) ENGINE=InnoDB COMMENT='Apoderado / padre / tutor del estudiante';

-- ================================================================
-- 8. APODERADO_ESTUDIANTE  (relación M:N con permisos de visibilidad)
-- ================================================================
CREATE TABLE apoderado_estudiante (
    id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_apoderado         INT UNSIGNED NOT NULL,
    id_estudiante        INT UNSIGNED NOT NULL,
    parentesco           ENUM('padre','madre','abuelo','abuela','tio','tia','tutor','otro') NOT NULL DEFAULT 'tutor',
    es_apoderado_legal   TINYINT(1)  NOT NULL DEFAULT 0,
    puede_ver_pagos      TINYINT(1)  NOT NULL DEFAULT 1,
    puede_ver_notas      TINYINT(1)  NOT NULL DEFAULT 1,
    puede_ver_asistencia TINYINT(1)  NOT NULL DEFAULT 1,
    puede_ver_obs        TINYINT(1)  NOT NULL DEFAULT 1,
    activo               TINYINT(1)  NOT NULL DEFAULT 1,
    created_at           TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_apo_est (id_apoderado, id_estudiante),
    CONSTRAINT fk_ae_apoderado  FOREIGN KEY (id_apoderado)  REFERENCES apoderados(id)  ON DELETE CASCADE,
    CONSTRAINT fk_ae_estudiante FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Vinculo apoderado-estudiante con control de visibilidad';

-- ================================================================
-- 9. ÁREAS CURRICULARES  (según SIAGIE/MINEDU)
-- ================================================================
CREATE TABLE areas_curriculares (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    codigo_siagie   VARCHAR(10)  NOT NULL UNIQUE,
    nombre          VARCHAR(150) NOT NULL,
    nivel           ENUM('primaria','secundaria','ambos') NOT NULL DEFAULT 'ambos',
    activo          TINYINT(1)  NOT NULL DEFAULT 1,
    orden_display   TINYINT UNSIGNED NOT NULL DEFAULT 0,
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='Áreas curriculares del CNEB/SIAGIE';

-- ================================================================
-- 10. CAPACIDADES POR ÁREA  (1-4 capacidades por área)
-- ================================================================
CREATE TABLE capacidades_area (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_area         INT UNSIGNED NOT NULL,
    codigo          VARCHAR(10)  NOT NULL,
    nombre          VARCHAR(200) NOT NULL,
    orden           TINYINT UNSIGNED NOT NULL DEFAULT 1,
    activo          TINYINT(1)  NOT NULL DEFAULT 1,
    UNIQUE KEY uk_area_orden (id_area, orden),
    CONSTRAINT fk_cap_area FOREIGN KEY (id_area) REFERENCES areas_curriculares(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Capacidades evaluables por área curricular';

-- ================================================================
-- 11. GRADOS Y SECCIONES  [modificada v3.1: agrega capacidad_max]
--     capacidad_max necesario para KPI 2 del Data Mart (% vacantes)
-- ================================================================
CREATE TABLE grados_secciones (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nivel          ENUM('primaria','secundaria') NOT NULL,
    grado          TINYINT UNSIGNED NOT NULL COMMENT '1-6 primaria, 1-5 secundaria',
    seccion        CHAR(2) NOT NULL DEFAULT 'A',
    turno          ENUM('mañana','tarde','noche') NOT NULL DEFAULT 'mañana',
    capacidad_max  TINYINT UNSIGNED NOT NULL DEFAULT 30 COMMENT 'Aforo máximo autorizado por aula (KPI vacantes)',
    activo         TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uk_nivel_grado_sec (nivel, grado, seccion)
) ENGINE=InnoDB COMMENT='Grados y secciones del colegio con aforo máximo';

-- ================================================================
-- 12. ASIGNACIONES DE ÁREA
--     Qué docente dicta qué área en qué grado/sección y año
-- ================================================================
CREATE TABLE asignaciones_area (
    id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_profesor         INT UNSIGNED NOT NULL,
    id_area             INT UNSIGNED NOT NULL,
    id_grado_seccion    INT UNSIGNED NOT NULL,
    anio                YEAR        NOT NULL,
    activo              TINYINT(1)  NOT NULL DEFAULT 1,
    created_at          TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_asign (id_area, id_grado_seccion, anio),
    CONSTRAINT fk_asign_prof  FOREIGN KEY (id_profesor)      REFERENCES profesores(id)         ON DELETE RESTRICT,
    CONSTRAINT fk_asign_area  FOREIGN KEY (id_area)          REFERENCES areas_curriculares(id)  ON DELETE RESTRICT,
    CONSTRAINT fk_asign_grado FOREIGN KEY (id_grado_seccion) REFERENCES grados_secciones(id)   ON DELETE RESTRICT
) ENGINE=InnoDB COMMENT='Asignación docente por área, grado, sección y año';

-- ================================================================
-- 13. MATRÍCULAS  (incluye soporte para traslados)
-- ================================================================
CREATE TABLE matriculas (
    id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_estudiante           INT UNSIGNED NOT NULL,
    id_grado_seccion        INT UNSIGNED NOT NULL,
    anio                    YEAR        NOT NULL,
    tipo_ingreso            ENUM('nuevo','traslado_entrada','reingreso','promocion') NOT NULL DEFAULT 'promocion',
    fecha_matricula         DATE        NOT NULL,
    colegio_origen          VARCHAR(200) NULL,
    codigo_modular_origen   VARCHAR(20)  NULL,
    bimestre_ingreso        TINYINT UNSIGNED NULL,
    mes_inicio_cobro        TINYINT UNSIGNED NULL,
    notas_bimestres_ant     JSON         NULL,
    cuota_ingreso_aplicada  TINYINT(1)  NOT NULL DEFAULT 0,
    estado                  ENUM('activo','retirado','trasladado_salida','egresado','promovido') NOT NULL DEFAULT 'activo',
    fecha_retiro            DATE         NULL,
    motivo_retiro           VARCHAR(300) NULL,
    observaciones           TEXT         NULL,
    created_at              TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_estudiante_anio (id_estudiante, anio),
    CONSTRAINT fk_mat_estudiante FOREIGN KEY (id_estudiante)    REFERENCES estudiantes(id)      ON DELETE RESTRICT,
    CONSTRAINT fk_mat_grado      FOREIGN KEY (id_grado_seccion) REFERENCES grados_secciones(id) ON DELETE RESTRICT,
    INDEX idx_anio_estado (anio, estado)
) ENGINE=InnoDB COMMENT='Matrícula anual del estudiante';

-- ================================================================
-- 14. CALIFICACIONES  (escala CNEB: C/B/A/AD)
-- ================================================================
CREATE TABLE calificaciones (
    id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_matricula         INT UNSIGNED NOT NULL,
    id_capacidad         INT UNSIGNED NOT NULL,
    bimestre             TINYINT UNSIGNED NOT NULL,
    nota                 ENUM('C','B','A','AD') NULL,
    conclusion_desc      TEXT         NULL,
    id_docente_registro  INT UNSIGNED NULL,
    fecha_registro       DATETIME    DEFAULT CURRENT_TIMESTAMP,
    fecha_modificacion   DATETIME    NULL ON UPDATE CURRENT_TIMESTAMP,
    observacion_interna  VARCHAR(300) NULL,
    UNIQUE KEY uk_calif (id_matricula, id_capacidad, bimestre),
    CONSTRAINT fk_cal_matricula FOREIGN KEY (id_matricula)        REFERENCES matriculas(id)       ON DELETE CASCADE,
    CONSTRAINT fk_cal_capacidad FOREIGN KEY (id_capacidad)        REFERENCES capacidades_area(id) ON DELETE RESTRICT,
    CONSTRAINT fk_cal_docente   FOREIGN KEY (id_docente_registro) REFERENCES profesores(id)       ON DELETE SET NULL,
    CONSTRAINT chk_bimestre     CHECK (bimestre BETWEEN 1 AND 4),
    -- Índice adicional (mejora #10 — consulta frecuente por matrícula + bimestre)
    INDEX idx_cal_mat_bim (id_matricula, bimestre)
) ENGINE=InnoDB COMMENT='Calificaciones por capacidad, bimestre y estudiante (escala CNEB)';

-- ================================================================
-- 15. HISTORIAL DE CALIFICACIONES  [NUEVA v3.1 — mejora #12]
--     Registra cada modificación de nota para auditoría.
--     Alimentado por trigger tr_historial_calificacion.
-- ================================================================
CREATE TABLE historial_calificaciones (
    id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_calificacion  INT UNSIGNED NOT NULL,
    nota_anterior    ENUM('C','B','A','AD') NULL,
    nota_nueva       ENUM('C','B','A','AD') NULL,
    conclusion_ant   TEXT         NULL,
    conclusion_nueva TEXT         NULL,
    id_docente       INT UNSIGNED NULL COMMENT 'Docente que realizó el cambio',
    motivo_cambio    VARCHAR(300) NULL,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_hcal_calif  (id_calificacion),
    INDEX idx_hcal_fecha  (created_at),
    CONSTRAINT fk_hcal_cal FOREIGN KEY (id_calificacion) REFERENCES calificaciones(id) ON DELETE CASCADE,
    CONSTRAINT fk_hcal_doc FOREIGN KEY (id_docente)       REFERENCES profesores(id)    ON DELETE SET NULL
) ENGINE=InnoDB COMMENT='Historial de modificaciones de calificaciones (auditoría)';

-- ================================================================
-- 16. CUOTAS DEL ESTUDIANTE
-- ================================================================
CREATE TABLE cuotas_estudiante (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_matricula     INT UNSIGNED NOT NULL,
    tipo_cuota       ENUM('cuota_ingreso','matricula','pension') NOT NULL,
    mes              TINYINT UNSIGNED NULL,
    anio             YEAR        NOT NULL,
    monto_original   DECIMAL(8,2) NOT NULL,
    descuento        DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    recargo_mora     DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_final      DECIMAL(8,2) GENERATED ALWAYS AS (monto_original - descuento + recargo_mora) STORED,
    fecha_vencimiento DATE        NOT NULL,
    estado           ENUM('pendiente','pagado_parcial','pagado','vencido','anulado') NOT NULL DEFAULT 'pendiente',
    observacion      VARCHAR(300) NULL,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_cuota_matricula FOREIGN KEY (id_matricula) REFERENCES matriculas(id) ON DELETE RESTRICT,
    -- Índices adicionales (mejora #10)
    INDEX idx_cuota_estado    (estado),
    INDEX idx_cuota_mes_anio  (anio, mes),
    INDEX idx_cuota_vencim    (fecha_vencimiento),
    INDEX idx_cuota_est_venc  (estado, fecha_vencimiento)
) ENGINE=InnoDB COMMENT='Cuotas individuales (ingreso/matrícula/pensión) por estudiante';

-- ================================================================
-- 17. HISTORIAL DE CUOTAS  [NUEVA v3.1 — mejora #5]
--     Trazabilidad de descuentos, recargos, anulaciones y reprogramaciones.
-- ================================================================
CREATE TABLE historial_cuotas (
    id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_cuota         INT UNSIGNED NOT NULL,
    campo_modificado VARCHAR(60)  NOT NULL COMMENT 'Nombre del campo que cambió',
    valor_anterior   VARCHAR(200) NULL,
    valor_nuevo      VARCHAR(200) NULL,
    motivo           VARCHAR(300) NULL,
    id_usuario       INT UNSIGNED NULL COMMENT 'Usuario que realizó el cambio',
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_hcuota_id    (id_cuota),
    INDEX idx_hcuota_fecha (created_at),
    CONSTRAINT fk_hcuota_cuota FOREIGN KEY (id_cuota)   REFERENCES cuotas_estudiante(id) ON DELETE CASCADE,
    CONSTRAINT fk_hcuota_usr   FOREIGN KEY (id_usuario) REFERENCES usuarios(id)          ON DELETE SET NULL
) ENGINE=InnoDB COMMENT='Historial de modificaciones de cuotas (descuentos, recargos, anulaciones)';

-- ================================================================
-- 18. PAGOS DE ESTUDIANTES
-- ================================================================
CREATE TABLE pagos_estudiantes (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_cuota         INT UNSIGNED NOT NULL,
    recibo_numero    VARCHAR(30)  NOT NULL UNIQUE,
    fecha_pago       DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    monto_pagado     DECIMAL(8,2) NOT NULL,
    metodo_pago      ENUM('efectivo','transferencia','yape','plin','otro') NOT NULL DEFAULT 'efectivo',
    numero_operacion VARCHAR(50)  NULL,
    id_usuario_cajero INT UNSIGNED NULL,
    observacion      VARCHAR(300) NULL,
    anulado          TINYINT(1)  NOT NULL DEFAULT 0,
    motivo_anulacion VARCHAR(300) NULL,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pago_cuota  FOREIGN KEY (id_cuota)          REFERENCES cuotas_estudiante(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pago_cajero FOREIGN KEY (id_usuario_cajero) REFERENCES usuarios(id)          ON DELETE SET NULL,
    -- Índices adicionales (mejora #10)
    INDEX idx_pago_fecha        (fecha_pago),
    INDEX idx_pago_recibo       (recibo_numero),
    INDEX idx_pago_cuota_fecha  (id_cuota, fecha_pago)
) ENGINE=InnoDB COMMENT='Pagos realizados contra cuotas de estudiantes';

-- ================================================================
-- 19. AUDITORÍA FINANCIERA  [NUEVA v3.1 — mejora #2]
--     Registra automáticamente cambios en cuotas y pagos.
--     Alimentada por triggers sobre cuotas_estudiante y pagos_estudiantes.
-- ================================================================
CREATE TABLE auditoria_financiera (
    id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tabla_afectada    VARCHAR(60)  NOT NULL COMMENT 'Tabla que fue modificada',
    accion            ENUM('INSERT','UPDATE','DELETE') NOT NULL,
    id_registro       BIGINT UNSIGNED NOT NULL COMMENT 'PK del registro afectado',
    valor_anterior    JSON         NULL COMMENT 'Estado antes del cambio',
    valor_nuevo       JSON         NULL COMMENT 'Estado después del cambio',
    id_usuario        INT UNSIGNED NULL COMMENT 'Usuario responsable (si se conoce)',
    ip_origen         VARCHAR(45)  NULL,
    created_at        TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_aud_tabla  (tabla_afectada, id_registro),
    INDEX idx_aud_fecha  (created_at),
    INDEX idx_aud_accion (accion),
    CONSTRAINT fk_aud_usr FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB COMMENT='Auditoría completa de operaciones financieras (cuotas y pagos)';

-- ================================================================
-- 20. CONTRATOS DOCENTES
-- ================================================================
CREATE TABLE contratos_docentes (
    id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_profesor       INT UNSIGNED NOT NULL,
    anio              YEAR        NOT NULL,
    tipo_contrato     ENUM('sueldo_fijo','por_horas') NOT NULL,
    sueldo_mensual    DECIMAL(8,2) NULL,
    tarifa_hora       DECIMAL(8,2) NULL,
    horas_max_mes     DECIMAL(5,1) NULL,
    fecha_inicio      DATE        NOT NULL,
    fecha_fin         DATE        NULL,
    activo            TINYINT(1)  NOT NULL DEFAULT 1,
    observaciones     TEXT        NULL,
    created_at        TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_contrato_anio (id_profesor, anio),
    CONSTRAINT fk_cont_prof FOREIGN KEY (id_profesor) REFERENCES profesores(id) ON DELETE RESTRICT,
    CONSTRAINT chk_sueldo_o_tarifa CHECK (
        (tipo_contrato = 'sueldo_fijo' AND sueldo_mensual IS NOT NULL) OR
        (tipo_contrato = 'por_horas'   AND tarifa_hora    IS NOT NULL)
    )
) ENGINE=InnoDB COMMENT='Contrato económico anual del docente';

-- ================================================================
-- 21. HORAS DOCENTES  (para contratos por_horas)
-- ================================================================
CREATE TABLE horas_docentes (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_contrato      INT UNSIGNED NOT NULL,
    mes              TINYINT UNSIGNED NOT NULL,
    anio             YEAR        NOT NULL,
    horas_trabajadas DECIMAL(5,1) NOT NULL DEFAULT 0.0,
    estado           ENUM('borrador','enviado','aprobado','rechazado') NOT NULL DEFAULT 'borrador',
    id_aprobador     INT UNSIGNED NULL,
    fecha_aprobacion DATETIME    NULL,
    observacion      VARCHAR(300) NULL,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_horas_mes (id_contrato, mes, anio),
    CONSTRAINT fk_horas_contrato  FOREIGN KEY (id_contrato)  REFERENCES contratos_docentes(id) ON DELETE CASCADE,
    CONSTRAINT fk_horas_aprobador FOREIGN KEY (id_aprobador) REFERENCES usuarios(id)           ON DELETE SET NULL,
    CONSTRAINT chk_mes_horas CHECK (mes BETWEEN 1 AND 12)
) ENGINE=InnoDB COMMENT='Registro mensual de horas trabajadas para docentes por horas';

-- ================================================================
-- 22. PAGOS DOCENTES
-- ================================================================
CREATE TABLE pagos_docentes (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_profesor      INT UNSIGNED NOT NULL,
    id_contrato      INT UNSIGNED NOT NULL,
    mes              TINYINT UNSIGNED NOT NULL,
    anio             YEAR        NOT NULL,
    monto_base       DECIMAL(8,2) NOT NULL,
    descuentos       DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    bonificaciones   DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_neto       DECIMAL(8,2) GENERATED ALWAYS AS (monto_base - descuentos + bonificaciones) STORED,
    fecha_pago       DATE        NOT NULL,
    metodo_pago      ENUM('efectivo','transferencia','otro') NOT NULL DEFAULT 'transferencia',
    numero_operacion VARCHAR(50)  NULL,
    comprobante_url  VARCHAR(500) NULL,
    id_usuario_reg   INT UNSIGNED NULL,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_pago_doc_mes (id_contrato, mes, anio),
    CONSTRAINT fk_pdo_profesor FOREIGN KEY (id_profesor)    REFERENCES profesores(id)         ON DELETE RESTRICT,
    CONSTRAINT fk_pdo_contrato FOREIGN KEY (id_contrato)    REFERENCES contratos_docentes(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pdo_usuario  FOREIGN KEY (id_usuario_reg) REFERENCES usuarios(id)           ON DELETE SET NULL,
    CONSTRAINT chk_mes_pdo CHECK (mes BETWEEN 1 AND 12)
) ENGINE=InnoDB COMMENT='Pagos mensuales realizados a docentes';

-- ================================================================
-- 23. TOKENS QR  (para asistencia por QR)
-- ================================================================
CREATE TABLE tokens_qr (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tipo_usuario  ENUM('estudiante','docente') NOT NULL,
    id_ref        INT UNSIGNED NOT NULL,
    token_hash    VARCHAR(255) NOT NULL UNIQUE COMMENT 'SHA-256 del QR',
    fecha_emision DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_exp     DATETIME    NULL,
    activo        TINYINT(1)  NOT NULL DEFAULT 1,
    created_at    TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_token_hash (token_hash),
    INDEX idx_token_ref  (tipo_usuario, id_ref)
) ENGINE=InnoDB COMMENT='Tokens QR para control de asistencia';

-- ================================================================
-- 24. REGISTROS DE ASISTENCIA ESTUDIANTES
--     [Índices adicionales — mejora #10]
-- ================================================================
CREATE TABLE registros_asistencia (
    id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_estudiante      INT UNSIGNED NOT NULL,
    id_grado_seccion   INT UNSIGNED NULL,
    fecha              DATE        NOT NULL,
    tipo               ENUM('entrada','salida','clase') NOT NULL DEFAULT 'entrada',
    hora_marcacion     DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado             ENUM('presente','tardanza','ausente','justificado') NOT NULL DEFAULT 'presente',
    id_token_qr        INT UNSIGNED NULL,
    id_registro_manual INT UNSIGNED NULL,
    observacion        VARCHAR(300) NULL,
    created_at         TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_asist_est (id_estudiante, fecha, tipo),
    CONSTRAINT fk_asist_est    FOREIGN KEY (id_estudiante)     REFERENCES estudiantes(id)      ON DELETE CASCADE,
    CONSTRAINT fk_asist_grado  FOREIGN KEY (id_grado_seccion)  REFERENCES grados_secciones(id) ON DELETE SET NULL,
    CONSTRAINT fk_asist_token  FOREIGN KEY (id_token_qr)       REFERENCES tokens_qr(id)        ON DELETE SET NULL,
    CONSTRAINT fk_asist_manual FOREIGN KEY (id_registro_manual) REFERENCES usuarios(id)        ON DELETE SET NULL,
    -- Índices (mejora #10 — consulta frecuente: fecha + estudiante)
    INDEX idx_asist_fecha      (fecha),
    INDEX idx_asist_estado     (estado),
    INDEX idx_asist_fecha_est  (fecha, id_estudiante)
) ENGINE=InnoDB COMMENT='Asistencia diaria de estudiantes (entrada/salida/clase)';

-- ================================================================
-- 25. ASISTENCIA DOCENTES
--     [Índices adicionales — mejora #10]
-- ================================================================
CREATE TABLE asistencia_docentes (
    id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_profesor        INT UNSIGNED NOT NULL,
    fecha              DATE        NOT NULL,
    tipo               ENUM('entrada','salida') NOT NULL DEFAULT 'entrada',
    hora_marcacion     DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado             ENUM('presente','tardanza','ausente','justificado') NOT NULL DEFAULT 'presente',
    id_token_qr        INT UNSIGNED NULL,
    id_registro_manual INT UNSIGNED NULL,
    observacion        VARCHAR(300) NULL,
    created_at         TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_asist_doc (id_profesor, fecha, tipo),
    CONSTRAINT fk_adoc_prof   FOREIGN KEY (id_profesor)       REFERENCES profesores(id) ON DELETE CASCADE,
    CONSTRAINT fk_adoc_token  FOREIGN KEY (id_token_qr)        REFERENCES tokens_qr(id) ON DELETE SET NULL,
    CONSTRAINT fk_adoc_manual FOREIGN KEY (id_registro_manual) REFERENCES usuarios(id)  ON DELETE SET NULL,
    INDEX idx_adoc_fecha      (fecha),
    INDEX idx_adoc_fecha_prof (fecha, id_profesor)
) ENGINE=InnoDB COMMENT='Asistencia diaria de docentes';

-- ================================================================
-- 26. PERFILES BIOMÉTRICOS  (facial recognition — FUTURO)
-- ================================================================
CREATE TABLE perfiles_biometricos (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tipo_usuario    ENUM('estudiante','docente') NOT NULL,
    id_ref          INT UNSIGNED NOT NULL,
    vector_facial   JSON         NULL COMMENT 'Vector embedding del rostro',
    foto_registro   VARCHAR(500) NULL,
    fecha_registro  DATETIME    NULL,
    activo          TINYINT(1)  NOT NULL DEFAULT 0 COMMENT 'FALSE hasta implementar facial',
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_bio_ref (tipo_usuario, id_ref)
) ENGINE=InnoDB COMMENT='Almacenamiento futuro de vectores faciales';

-- ================================================================
-- 27. DOCUMENTOS DEL ESTUDIANTE  [NUEVA v3.1 — mejora #6]
--     Expediente digital: documentos recibidos/escaneados del alumno.
--     (Diferente de documentos_generados que son los que crea el sistema)
-- ================================================================
CREATE TABLE documentos_estudiante (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_estudiante   INT UNSIGNED NOT NULL,
    tipo            ENUM('dni','partida_nacimiento','certificado_estudios',
                         'constancia_traslado','ficha_matricula','foto_carnet',
                         'informe_medico','autorizacion_apoderado','otros') NOT NULL,
    nombre_archivo  VARCHAR(200) NOT NULL COMMENT 'Nombre descriptivo del documento',
    url_archivo     VARCHAR(500) NOT NULL COMMENT 'URL en almacenamiento externo (S3/MinIO/R2)',
    anio_escolar    YEAR         NULL COMMENT 'Año al que corresponde el documento',
    fecha_subida    DATETIME    DEFAULT CURRENT_TIMESTAMP,
    id_subido_por   INT UNSIGNED NULL,
    observacion     VARCHAR(300) NULL,
    CONSTRAINT fk_doce_est FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id) ON DELETE CASCADE,
    CONSTRAINT fk_doce_usr FOREIGN KEY (id_subido_por) REFERENCES usuarios(id)    ON DELETE SET NULL,
    INDEX idx_doce_est  (id_estudiante),
    INDEX idx_doce_tipo (tipo)
) ENGINE=InnoDB COMMENT='Expediente digital: documentos recibidos/escaneados del estudiante';

-- ================================================================
-- 28. INCIDENCIAS DISCIPLINARIAS  [NUEVA v3.1 — mejora #7]
--     Libro de incidencias digital por estudiante.
-- ================================================================
CREATE TABLE incidencias_estudiantes (
    id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_matricula         INT UNSIGNED NOT NULL,
    fecha_incidencia     DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    tipo                 ENUM('comportamiento','agresion_verbal','agresion_fisica',
                              'inasistencia_injustificada','falta_uniforme',
                              'uso_celular','dano_material','plagio','otro') NOT NULL,
    descripcion          TEXT        NOT NULL,
    nivel_gravedad       ENUM('leve','moderado','grave') NOT NULL DEFAULT 'leve',
    medida_tomada        TEXT        NULL COMMENT 'Acción disciplinaria aplicada',
    id_docente           INT UNSIGNED NULL COMMENT 'Docente que reporta la incidencia',
    notificado_apoderado TINYINT(1)  NOT NULL DEFAULT 0,
    fecha_notif_apo      DATETIME    NULL,
    observacion_seguim   TEXT        NULL COMMENT 'Seguimiento posterior',
    created_at           TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_inc_mat FOREIGN KEY (id_matricula) REFERENCES matriculas(id)  ON DELETE CASCADE,
    CONSTRAINT fk_inc_doc FOREIGN KEY (id_docente)   REFERENCES profesores(id)  ON DELETE SET NULL,
    INDEX idx_inc_mat      (id_matricula),
    INDEX idx_inc_gravedad (nivel_gravedad),
    INDEX idx_inc_fecha    (fecha_incidencia)
) ENGINE=InnoDB COMMENT='Libro de incidencias disciplinarias digital';

-- ================================================================
-- 29. NOTIFICACIONES  [NUEVA v3.1 — mejora #14]
--     Alertas para apoderados, docentes y admin.
-- ================================================================
CREATE TABLE notificaciones (
    id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario      INT UNSIGNED NOT NULL COMMENT 'Usuario destinatario',
    tipo            ENUM('pago_vencido','nota_publicada','comunicado',
                         'asistencia_ausente','incidencia','recordatorio',
                         'matricula_pendiente','otro') NOT NULL,
    titulo          VARCHAR(200) NOT NULL,
    mensaje         TEXT        NOT NULL,
    url_accion      VARCHAR(300) NULL COMMENT 'Deep link en el frontend Next.js',
    leida           TINYINT(1)  NOT NULL DEFAULT 0,
    fecha_lectura   DATETIME    NULL,
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notif_usr FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_notif_usr_leida  (id_usuario, leida),
    INDEX idx_notif_fecha      (created_at)
) ENGINE=InnoDB COMMENT='Notificaciones del sistema para apoderados, docentes y admin';

-- ================================================================
-- 30. CURSOS  (LMS — sin cambios)
-- ================================================================
CREATE TABLE cursos (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre           VARCHAR(150) NOT NULL,
    descripcion      TEXT         NULL,
    id_profesor      INT UNSIGNED NULL,
    id_grado_seccion INT UNSIGNED NULL,
    anio             YEAR        NULL,
    activo           TINYINT(1)  NOT NULL DEFAULT 1,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_cur_prof  FOREIGN KEY (id_profesor)      REFERENCES profesores(id)       ON DELETE SET NULL,
    CONSTRAINT fk_cur_grado FOREIGN KEY (id_grado_seccion) REFERENCES grados_secciones(id) ON DELETE SET NULL
) ENGINE=InnoDB COMMENT='Cursos/aulas virtuales del LMS';

-- ================================================================
-- 31. ESTUDIANTES_CURSOS  (LMS)
-- ================================================================
CREATE TABLE estudiantes_cursos (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_estudiante INT UNSIGNED NOT NULL,
    id_curso      INT UNSIGNED NOT NULL,
    fecha_enroll  TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    activo        TINYINT(1)  NOT NULL DEFAULT 1,
    UNIQUE KEY uk_est_cur (id_estudiante, id_curso),
    CONSTRAINT fk_ec_est FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id) ON DELETE CASCADE,
    CONSTRAINT fk_ec_cur FOREIGN KEY (id_curso)      REFERENCES cursos(id)      ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Inscripción de estudiantes a cursos del LMS';

-- ================================================================
-- 32. TAREAS  (LMS)
-- ================================================================
CREATE TABLE tareas (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_curso      INT UNSIGNED NOT NULL,
    titulo        VARCHAR(200) NOT NULL,
    descripcion   TEXT         NULL,
    fecha_entrega DATETIME    NOT NULL,
    max_puntos    DECIMAL(5,2) NOT NULL DEFAULT 100.00,
    activo        TINYINT(1)  NOT NULL DEFAULT 1,
    created_at    TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_tar_cur FOREIGN KEY (id_curso) REFERENCES cursos(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Tareas asignadas en cursos del LMS';

-- ================================================================
-- 33. ENTREGAS  (LMS)
-- ================================================================
CREATE TABLE entregas (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_tarea         INT UNSIGNED NOT NULL,
    id_estudiante    INT UNSIGNED NOT NULL,
    fecha_entrega    DATETIME    NULL,
    archivo_url      VARCHAR(500) NULL,
    comentario       TEXT         NULL,
    puntos_obtenidos DECIMAL(5,2) NULL,
    estado           ENUM('pendiente','entregado','calificado','tardio') NOT NULL DEFAULT 'pendiente',
    retroaliment     TEXT         NULL,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_ent (id_tarea, id_estudiante),
    CONSTRAINT fk_ent_tarea FOREIGN KEY (id_tarea)      REFERENCES tareas(id)      ON DELETE CASCADE,
    CONSTRAINT fk_ent_est   FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Entregas de tareas por estudiante';

-- ================================================================
-- 34. COMUNICADOS
-- ================================================================
CREATE TABLE comunicados (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    titulo           VARCHAR(200) NOT NULL,
    contenido        TEXT         NOT NULL,
    id_autor         INT UNSIGNED NOT NULL,
    publico_objetivo ENUM('todos','docentes','estudiantes','apoderados','admin') NOT NULL DEFAULT 'todos',
    fecha_pub        DATETIME    DEFAULT CURRENT_TIMESTAMP,
    fecha_exp        DATETIME    NULL,
    activo           TINYINT(1)  NOT NULL DEFAULT 1,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_com_autor FOREIGN KEY (id_autor) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB COMMENT='Comunicados institucionales';

-- ================================================================
-- 35. EVENTOS ESCOLARES
-- ================================================================
CREATE TABLE eventos_escolares (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    titulo       VARCHAR(200) NOT NULL,
    descripcion  TEXT         NULL,
    fecha_inicio DATETIME    NOT NULL,
    fecha_fin    DATETIME    NULL,
    lugar        VARCHAR(200) NULL,
    tipo         ENUM('academico','cultural','deportivo','administrativo','feriado','otro') NOT NULL DEFAULT 'academico',
    id_creador   INT UNSIGNED NULL,
    created_at   TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ev_creador FOREIGN KEY (id_creador) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB COMMENT='Calendario de eventos escolares';

-- ================================================================
-- 36. SOLICITUDES LICENCIA ESTUDIANTES
-- ================================================================
CREATE TABLE solicitudes_licencia_estudiantes (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_estudiante  INT UNSIGNED NOT NULL,
    fecha_inicio   DATE        NOT NULL,
    fecha_fin      DATE        NOT NULL,
    motivo         TEXT        NOT NULL,
    estado         ENUM('pendiente','aprobada','rechazada') NOT NULL DEFAULT 'pendiente',
    id_revisor     INT UNSIGNED NULL,
    fecha_revision DATETIME   NULL,
    observacion    VARCHAR(300) NULL,
    created_at     TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lic_est     FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id) ON DELETE CASCADE,
    CONSTRAINT fk_lic_revisor FOREIGN KEY (id_revisor)    REFERENCES usuarios(id)   ON DELETE SET NULL
) ENGINE=InnoDB COMMENT='Solicitudes de licencia/permiso de estudiantes';

-- ================================================================
-- 37. PERMISOS RBAC
-- ================================================================
CREATE TABLE permisos (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario    INT UNSIGNED NOT NULL,
    modulo        VARCHAR(60)  NOT NULL,
    puede_leer    TINYINT(1)  NOT NULL DEFAULT 1,
    puede_crear   TINYINT(1)  NOT NULL DEFAULT 0,
    puede_editar  TINYINT(1)  NOT NULL DEFAULT 0,
    puede_borrar  TINYINT(1)  NOT NULL DEFAULT 0,
    created_at    TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_perm (id_usuario, modulo),
    CONSTRAINT fk_perm_usr FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Permisos granulares por usuario y módulo';

-- ================================================================
-- 38. AVISOS
-- ================================================================
CREATE TABLE avisos (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_autor     INT UNSIGNED NOT NULL,
    titulo       VARCHAR(200) NOT NULL,
    contenido    TEXT         NOT NULL,
    tipo         ENUM('informativo','urgente','tarea','recordatorio') NOT NULL DEFAULT 'informativo',
    visible_para ENUM('todos','docentes','estudiantes','apoderados') NOT NULL DEFAULT 'todos',
    fecha_pub    DATETIME    DEFAULT CURRENT_TIMESTAMP,
    activo       TINYINT(1)  NOT NULL DEFAULT 1,
    created_at   TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_av_autor FOREIGN KEY (id_autor) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB COMMENT='Avisos del panel de inicio';

-- ================================================================
-- 39. ANUNCIOS DE CURSOS
-- ================================================================
CREATE TABLE anuncios_cursos (
    id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_curso   INT UNSIGNED NOT NULL,
    id_autor   INT UNSIGNED NOT NULL,
    titulo     VARCHAR(200) NOT NULL,
    contenido  TEXT         NOT NULL,
    created_at TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ac_curso FOREIGN KEY (id_curso) REFERENCES cursos(id)   ON DELETE CASCADE,
    CONSTRAINT fk_ac_autor FOREIGN KEY (id_autor)  REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB COMMENT='Anuncios dentro de un curso LMS';

-- ================================================================
-- 40. RECORDATORIOS
-- ================================================================
CREATE TABLE recordatorios (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario     INT UNSIGNED NOT NULL,
    titulo         VARCHAR(200) NOT NULL,
    descripcion    TEXT         NULL,
    fecha_recordar DATETIME    NOT NULL,
    completado     TINYINT(1)  NOT NULL DEFAULT 0,
    created_at     TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rec_usr FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Recordatorios personales de usuarios';

-- ================================================================
-- 41. ACTIVIDADES RECIENTES
-- ================================================================
CREATE TABLE actividades_recientes (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario  INT UNSIGNED NOT NULL,
    tipo        VARCHAR(60)  NOT NULL,
    descripcion VARCHAR(300) NOT NULL,
    entidad     VARCHAR(60)  NULL,
    entidad_id  INT UNSIGNED NULL,
    created_at  TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_act_usr FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_act_fecha (created_at)
) ENGINE=InnoDB COMMENT='Feed de actividad reciente por usuario';

-- ================================================================
-- 42. BITÁCORA DE USUARIOS  (gestión admin de cuentas)
-- ================================================================
CREATE TABLE bitacora_usuarios (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_admin        INT UNSIGNED NOT NULL,
    id_usuario_obj  INT UNSIGNED NULL,
    accion          ENUM(
                        'reset_password','cambio_rol','activar_cuenta','desactivar_cuenta',
                        'crear_usuario','editar_usuario','eliminar_usuario',
                        'forzar_logout','vincular_apoderado','desvincular_apoderado',
                        'soft_delete','restaurar_cuenta'
                    ) NOT NULL,
    detalle         VARCHAR(500) NULL,
    ip_origen       VARCHAR(45)  NULL,
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bit_admin FOREIGN KEY (id_admin)       REFERENCES usuarios(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bit_obj   FOREIGN KEY (id_usuario_obj) REFERENCES usuarios(id) ON DELETE SET NULL,
    INDEX idx_bit_fecha  (created_at),
    INDEX idx_bit_accion (accion)
) ENGINE=InnoDB COMMENT='Bitácora de acciones administrativas sobre cuentas de usuario';

-- ================================================================
-- 43. DOCUMENTOS GENERADOS  (historial de PDF/Excel del sistema)
-- ================================================================
CREATE TABLE documentos_generados (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario      INT UNSIGNED NOT NULL,
    tipo_doc        ENUM(
                        'boleta_notas','reporte_notas','certificado_matricula',
                        'constancia_estudios','reporte_asistencia','reporte_pagos',
                        'recibo_pago','planilla_docentes','otro'
                    ) NOT NULL,
    nombre_archivo  VARCHAR(200) NOT NULL,
    formato         ENUM('pdf','excel','csv') NOT NULL DEFAULT 'pdf',
    url_archivo     VARCHAR(500) NULL,
    parametros      JSON         NULL,
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_doc_usr FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE RESTRICT,
    INDEX idx_doc_tipo  (tipo_doc),
    INDEX idx_doc_fecha (created_at)
) ENGINE=InnoDB COMMENT='Historial de documentos PDF/Excel generados por el sistema';

-- ================================================================
-- 44. OBSERVACIONES Y RETROALIMENTACIÓN A ESTUDIANTES
-- ================================================================
CREATE TABLE observaciones_estudiantes (
    id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_matricula      INT UNSIGNED NOT NULL,
    id_docente        INT UNSIGNED NULL,
    bimestre          TINYINT UNSIGNED NULL,
    tipo              ENUM('comportamiento','academico','asistencia','logro','mejora','otro') NOT NULL DEFAULT 'academico',
    contenido         TEXT        NOT NULL,
    visible_apoderado TINYINT(1)  NOT NULL DEFAULT 1,
    created_at        TIMESTAMP  DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP  DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_obs_mat    FOREIGN KEY (id_matricula) REFERENCES matriculas(id) ON DELETE CASCADE,
    CONSTRAINT fk_obs_docente FOREIGN KEY (id_docente)  REFERENCES profesores(id) ON DELETE SET NULL,
    INDEX idx_obs_bim (bimestre)
) ENGINE=InnoDB COMMENT='Observaciones y retroalimentación docente hacia el estudiante/apoderado';

-- ================================================================
-- ================================================================
--  STORED PROCEDURES
-- ================================================================
-- ================================================================

DELIMITER $$

-- ----------------------------------------------------------------
-- sp_generar_cuotas_matricula
-- Genera automáticamente todas las cuotas al matricular un alumno.
-- ----------------------------------------------------------------
CREATE PROCEDURE sp_generar_cuotas_matricula(
    IN p_id_matricula INT UNSIGNED,
    IN p_anio         YEAR
)
BEGIN
    DECLARE v_nivel           VARCHAR(20);
    DECLARE v_tipo_ingreso    VARCHAR(30);
    DECLARE v_cuota_ing_aplic TINYINT;
    DECLARE v_mes_inicio      TINYINT UNSIGNED;
    DECLARE v_monto_cuota_ing DECIMAL(8,2);
    DECLARE v_monto_matricula DECIMAL(8,2);
    DECLARE v_monto_pension   DECIMAL(8,2);
    DECLARE v_mes_iter        TINYINT UNSIGNED;
    DECLARE v_fecha_venc      DATE;
    DECLARE v_id_gs           INT UNSIGNED;

    SELECT  m.tipo_ingreso,
            m.cuota_ingreso_aplicada,
            COALESCE(m.mes_inicio_cobro, 3),
            m.id_grado_seccion
    INTO    v_tipo_ingreso, v_cuota_ing_aplic, v_mes_inicio, v_id_gs
    FROM    matriculas m
    WHERE   m.id = p_id_matricula;

    SELECT nivel INTO v_nivel FROM grados_secciones WHERE id = v_id_gs;

    IF v_nivel = 'primaria' THEN
        SELECT monto_cuota_ingreso_primaria,
               monto_matricula_primaria,
               monto_pension_primaria
        INTO   v_monto_cuota_ing, v_monto_matricula, v_monto_pension
        FROM   anio_escolar_config
        WHERE  anio = p_anio;
    ELSE
        SELECT monto_cuota_ingreso_secundaria,
               monto_matricula_secundaria,
               monto_pension_secundaria
        INTO   v_monto_cuota_ing, v_monto_matricula, v_monto_pension
        FROM   anio_escolar_config
        WHERE  anio = p_anio;
    END IF;

    -- 1. Cuota de ingreso (solo alumnos nuevos con flag activado)
    IF v_tipo_ingreso = 'nuevo' AND v_cuota_ing_aplic = 1 THEN
        INSERT INTO cuotas_estudiante
            (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento, estado)
        VALUES
            (p_id_matricula, 'cuota_ingreso', NULL, p_anio,
             v_monto_cuota_ing, CURDATE(), 'pendiente');
    END IF;

    -- 2. Matrícula
    SET v_fecha_venc = DATE(CONCAT(p_anio, '-01-31'));
    INSERT INTO cuotas_estudiante
        (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento, estado)
    VALUES
        (p_id_matricula, 'matricula', NULL, p_anio,
         v_monto_matricula, v_fecha_venc, 'pendiente');

    -- 3. Pensiones mensuales desde mes_inicio hasta diciembre
    SET v_mes_iter = v_mes_inicio;
    WHILE v_mes_iter <= 12 DO
        SET v_fecha_venc = DATE(CONCAT(p_anio, '-',
                                       LPAD(v_mes_iter, 2, '0'), '-10'));
        INSERT INTO cuotas_estudiante
            (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento, estado)
        VALUES
            (p_id_matricula, 'pension', v_mes_iter, p_anio,
             v_monto_pension, v_fecha_venc, 'pendiente');
        SET v_mes_iter = v_mes_iter + 1;
    END WHILE;

END$$

-- ----------------------------------------------------------------
-- sp_registrar_pago_estudiante
-- ----------------------------------------------------------------
CREATE PROCEDURE sp_registrar_pago_estudiante(
    IN p_id_cuota      INT UNSIGNED,
    IN p_monto_pagado  DECIMAL(8,2),
    IN p_metodo        VARCHAR(20),
    IN p_id_cajero     INT UNSIGNED,
    IN p_num_operacion VARCHAR(50)
)
BEGIN
    DECLARE v_recibo VARCHAR(30);
    SET v_recibo = CONCAT('REC-', DATE_FORMAT(NOW(), '%Y%m%d%H%i'), '-',
                          LPAD(p_id_cuota, 5, '0'));

    INSERT INTO pagos_estudiantes
        (id_cuota, recibo_numero, fecha_pago, monto_pagado,
         metodo_pago, numero_operacion, id_usuario_cajero)
    VALUES
        (p_id_cuota, v_recibo, NOW(), p_monto_pagado,
         p_metodo, p_num_operacion, p_id_cajero);

    SELECT v_recibo AS recibo_generado;
END$$

-- ----------------------------------------------------------------
-- sp_registrar_asistencia_qr
-- ----------------------------------------------------------------
CREATE PROCEDURE sp_registrar_asistencia_qr(
    IN p_token_hash VARCHAR(255),
    IN p_tipo       ENUM('entrada','salida')
)
BEGIN
    DECLARE v_tipo_usr  VARCHAR(20);
    DECLARE v_id_ref    INT UNSIGNED;
    DECLARE v_id_token  INT UNSIGNED;
    DECLARE v_ya_marc   INT;

    SELECT id, tipo_usuario, id_ref
    INTO   v_id_token, v_tipo_usr, v_id_ref
    FROM   tokens_qr
    WHERE  token_hash = p_token_hash
      AND  activo = 1
      AND  (fecha_exp IS NULL OR fecha_exp > NOW());

    IF v_id_token IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Token QR inválido o expirado';
    END IF;

    IF v_tipo_usr = 'estudiante' THEN
        SELECT COUNT(*) INTO v_ya_marc
        FROM registros_asistencia
        WHERE id_estudiante = v_id_ref AND fecha = CURDATE() AND tipo = p_tipo;

        IF v_ya_marc > 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Asistencia ya registrada para hoy';
        END IF;

        INSERT INTO registros_asistencia
            (id_estudiante, fecha, tipo, hora_marcacion, estado, id_token_qr)
        VALUES (v_id_ref, CURDATE(), p_tipo, NOW(), 'presente', v_id_token);

    ELSEIF v_tipo_usr = 'docente' THEN
        SELECT COUNT(*) INTO v_ya_marc
        FROM asistencia_docentes
        WHERE id_profesor = v_id_ref AND fecha = CURDATE() AND tipo = p_tipo;

        IF v_ya_marc > 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Asistencia ya registrada para hoy';
        END IF;

        INSERT INTO asistencia_docentes
            (id_profesor, fecha, tipo, hora_marcacion, estado, id_token_qr)
        VALUES (v_id_ref, CURDATE(), p_tipo, NOW(), 'presente', v_id_token);
    END IF;

    SELECT 'OK' AS resultado, v_tipo_usr AS tipo_usuario, v_id_ref AS id_ref;
END$$

-- ----------------------------------------------------------------
-- sp_soft_delete_usuario
-- Marca como eliminado en cascada: usuario + perfil + notificaciones.
-- Registra en bitacora_usuarios.
-- ----------------------------------------------------------------
CREATE PROCEDURE sp_soft_delete_usuario(
    IN p_id_usuario    INT UNSIGNED,
    IN p_id_admin      INT UNSIGNED,
    IN p_motivo        VARCHAR(300)
)
BEGIN
    DECLARE v_rol VARCHAR(20);
    SELECT rol INTO v_rol FROM usuarios WHERE id = p_id_usuario;

    UPDATE usuarios    SET deleted_at = NOW() WHERE id = p_id_usuario;

    IF v_rol = 'estudiante' THEN
        UPDATE estudiantes SET deleted_at = NOW() WHERE id_usuario = p_id_usuario;
    ELSEIF v_rol = 'docente' THEN
        UPDATE profesores  SET deleted_at = NOW() WHERE id_usuario = p_id_usuario;
    ELSEIF v_rol = 'apoderado' THEN
        UPDATE apoderados  SET deleted_at = NOW() WHERE id_usuario = p_id_usuario;
    END IF;

    INSERT INTO bitacora_usuarios (id_admin, id_usuario_obj, accion, detalle)
    VALUES (p_id_admin, p_id_usuario, 'soft_delete', p_motivo);
END$$

DELIMITER ;

-- ================================================================
-- ================================================================
--  TRIGGERS
-- ================================================================
-- ================================================================

DELIMITER $$

-- ----------------------------------------------------------------
-- Trigger 1: Anular pensiones futuras al retirar/trasladar alumno
-- ----------------------------------------------------------------
CREATE TRIGGER tr_anular_cuotas_al_retirar
AFTER UPDATE ON matriculas
FOR EACH ROW
BEGIN
    IF (NEW.estado IN ('retirado', 'trasladado_salida'))
       AND (OLD.estado NOT IN ('retirado', 'trasladado_salida')) THEN

        UPDATE cuotas_estudiante
        SET    estado = 'anulado',
               observacion = CONCAT('Anulado por retiro/traslado. Fecha: ', CURDATE())
        WHERE  id_matricula = NEW.id
          AND  tipo_cuota   = 'pension'
          AND  estado       IN ('pendiente', 'vencido')
          AND  mes          > MONTH(COALESCE(NEW.fecha_retiro, CURDATE()));
    END IF;
END$$

-- ----------------------------------------------------------------
-- Trigger 2: Actualizar estado de cuota al registrar un pago
-- ----------------------------------------------------------------
CREATE TRIGGER tr_actualizar_estado_cuota
AFTER INSERT ON pagos_estudiantes
FOR EACH ROW
BEGIN
    DECLARE v_monto_final  DECIMAL(8,2);
    DECLARE v_total_pagado DECIMAL(8,2);

    IF NEW.anulado = 0 THEN
        SELECT monto_final INTO v_monto_final
        FROM   cuotas_estudiante WHERE id = NEW.id_cuota;

        SELECT COALESCE(SUM(monto_pagado), 0) INTO v_total_pagado
        FROM   pagos_estudiantes
        WHERE  id_cuota = NEW.id_cuota AND anulado = 0;

        IF v_total_pagado >= v_monto_final THEN
            UPDATE cuotas_estudiante SET estado = 'pagado'         WHERE id = NEW.id_cuota;
        ELSEIF v_total_pagado > 0 THEN
            UPDATE cuotas_estudiante SET estado = 'pagado_parcial' WHERE id = NEW.id_cuota;
        END IF;
    END IF;
END$$

-- ----------------------------------------------------------------
-- Trigger 3: Auditoría financiera — cambios en cuotas_estudiante
-- [NUEVA v3.1 — mejora #2]
-- ----------------------------------------------------------------
CREATE TRIGGER tr_audit_cuota_update
BEFORE UPDATE ON cuotas_estudiante
FOR EACH ROW
BEGIN
    IF OLD.monto_original <> NEW.monto_original
       OR OLD.descuento   <> NEW.descuento
       OR OLD.recargo_mora <> NEW.recargo_mora
       OR OLD.estado      <> NEW.estado THEN

        INSERT INTO auditoria_financiera
            (tabla_afectada, accion, id_registro, valor_anterior, valor_nuevo)
        VALUES (
            'cuotas_estudiante', 'UPDATE', OLD.id,
            JSON_OBJECT(
                'monto_original', OLD.monto_original,
                'descuento',      OLD.descuento,
                'recargo_mora',   OLD.recargo_mora,
                'estado',         OLD.estado
            ),
            JSON_OBJECT(
                'monto_original', NEW.monto_original,
                'descuento',      NEW.descuento,
                'recargo_mora',   NEW.recargo_mora,
                'estado',         NEW.estado
            )
        );

        -- También registrar en historial_cuotas si hubo cambio financiero
        IF OLD.descuento <> NEW.descuento THEN
            INSERT INTO historial_cuotas (id_cuota, campo_modificado, valor_anterior, valor_nuevo)
            VALUES (OLD.id, 'descuento', OLD.descuento, NEW.descuento);
        END IF;

        IF OLD.recargo_mora <> NEW.recargo_mora THEN
            INSERT INTO historial_cuotas (id_cuota, campo_modificado, valor_anterior, valor_nuevo)
            VALUES (OLD.id, 'recargo_mora', OLD.recargo_mora, NEW.recargo_mora);
        END IF;

        IF OLD.estado <> NEW.estado THEN
            INSERT INTO historial_cuotas (id_cuota, campo_modificado, valor_anterior, valor_nuevo)
            VALUES (OLD.id, 'estado', OLD.estado, NEW.estado);
        END IF;
    END IF;
END$$

-- ----------------------------------------------------------------
-- Trigger 4: Auditoría financiera — anulación de pagos
-- [NUEVA v3.1 — mejora #2]
-- ----------------------------------------------------------------
CREATE TRIGGER tr_audit_pago_anulado
BEFORE UPDATE ON pagos_estudiantes
FOR EACH ROW
BEGIN
    IF OLD.anulado = 0 AND NEW.anulado = 1 THEN
        INSERT INTO auditoria_financiera
            (tabla_afectada, accion, id_registro, valor_anterior, valor_nuevo)
        VALUES (
            'pagos_estudiantes', 'UPDATE', OLD.id,
            JSON_OBJECT('anulado', 0, 'monto_pagado', OLD.monto_pagado,
                        'recibo_numero', OLD.recibo_numero),
            JSON_OBJECT('anulado', 1, 'motivo_anulacion', NEW.motivo_anulacion)
        );
    END IF;
END$$

-- ----------------------------------------------------------------
-- Trigger 5: Historial de calificaciones — BEFORE UPDATE
-- [NUEVA v3.1 — mejora #12]
-- ----------------------------------------------------------------
CREATE TRIGGER tr_historial_calificacion
BEFORE UPDATE ON calificaciones
FOR EACH ROW
BEGIN
    IF (OLD.nota IS NULL AND NEW.nota IS NOT NULL)
       OR (OLD.nota IS NOT NULL AND NEW.nota <> OLD.nota)
       OR (COALESCE(OLD.conclusion_desc,'') <> COALESCE(NEW.conclusion_desc,'')) THEN

        INSERT INTO historial_calificaciones
            (id_calificacion, nota_anterior, nota_nueva,
             conclusion_ant, conclusion_nueva, id_docente)
        VALUES
            (OLD.id, OLD.nota, NEW.nota,
             OLD.conclusion_desc, NEW.conclusion_desc,
             NEW.id_docente_registro);
    END IF;
END$$

-- ----------------------------------------------------------------
-- Trigger 6: Log de cambio de contraseña
-- ----------------------------------------------------------------
CREATE TRIGGER tr_log_password_change
AFTER UPDATE ON usuarios
FOR EACH ROW
BEGIN
    IF NEW.password_hash <> OLD.password_hash THEN
        INSERT INTO actividades_recientes
            (id_usuario, tipo, descripcion, entidad, entidad_id)
        VALUES (NEW.id, 'seguridad', 'Contraseña actualizada', 'usuarios', NEW.id);
    END IF;
END$$

DELIMITER ;

-- ================================================================
-- ================================================================
-- ================================================================
--  PROCESO PROGRAMABLE DE CUOTAS VENCIDAS (Stored Procedure)
--  Reemplaza a los EVENTs para evitar errores #130 en XAMPP/phpMyAdmin
--  y problemas de privilegios SUPER en hostings compartidos.
--  Ejecutar desde el backend (cron / endpoint Next.js):
--      CALL sp_procesar_cuotas_vencidas();
-- ================================================================
-- ================================================================

DELIMITER $$

CREATE PROCEDURE sp_procesar_cuotas_vencidas()
BEGIN
    DECLARE v_cuotas_marcadas INT DEFAULT 0;
    DECLARE v_notif_creadas   INT DEFAULT 0;

    -- 1. Marcar como vencidas las cuotas pendientes cuya fecha ya pasó
    UPDATE cuotas_estudiante
    SET    estado = 'vencido'
    WHERE  estado IN ('pendiente', 'pagado_parcial')
      AND  fecha_vencimiento < CURDATE();

    SET v_cuotas_marcadas = ROW_COUNT();

    -- 2. Generar notificaciones para apoderados con cuotas vencidas
    --    Evita duplicar notificaciones en el mismo día
    INSERT INTO notificaciones (id_usuario, tipo, titulo, mensaje, url_accion)
    SELECT DISTINCT
        u.id,
        'pago_vencido',
        'Cuota vencida pendiente de pago',
        CONCAT('Tiene una cuota de tipo "', ce.tipo_cuota,
               '" con saldo pendiente vencida desde ', ce.fecha_vencimiento),
        '/apoderado/pagos'
    FROM cuotas_estudiante ce
    JOIN matriculas m            ON m.id  = ce.id_matricula
    JOIN apoderado_estudiante ae ON ae.id_estudiante = m.id_estudiante
                                AND ae.puede_ver_pagos = 1
                                AND ae.activo = 1
    JOIN apoderados ap           ON ap.id = ae.id_apoderado
                                AND ap.deleted_at IS NULL
    JOIN usuarios u              ON u.id  = ap.id_usuario
                                AND u.deleted_at IS NULL
    WHERE ce.estado = 'vencido'
      AND m.estado  = 'activo'
      AND NOT EXISTS (
          SELECT 1 FROM notificaciones n2
          WHERE n2.id_usuario       = u.id
            AND n2.tipo             = 'pago_vencido'
            AND DATE(n2.created_at) = CURDATE()
      );

    SET v_notif_creadas = ROW_COUNT();

    SELECT v_cuotas_marcadas AS cuotas_marcadas_vencidas,
           v_notif_creadas   AS notificaciones_generadas;
END$$

DELIMITER ;

-- ================================================================
-- ================================================================
--  VIEWS
-- ================================================================
-- ================================================================

-- ----------------------------------------------------------------
-- Vistas Soft Delete  [NUEVA v3.1 — mejora #4]
-- Estas vistas filtran automáticamente los registros eliminados.
-- El backend Next.js puede usar estas vistas en lugar de las tablas.
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW v_usuarios_activos AS
    SELECT * FROM usuarios WHERE deleted_at IS NULL;

CREATE OR REPLACE VIEW v_estudiantes_activos AS
    SELECT * FROM estudiantes WHERE deleted_at IS NULL;

CREATE OR REPLACE VIEW v_profesores_activos AS
    SELECT * FROM profesores WHERE deleted_at IS NULL;

CREATE OR REPLACE VIEW v_apoderados_activos AS
    SELECT * FROM apoderados WHERE deleted_at IS NULL;

-- ----------------------------------------------------------------
-- v_historial_escolar
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW v_historial_escolar AS
SELECT
    e.id                                                              AS id_estudiante,
    e.dni,
    CONCAT(e.nombre,' ',e.apellido_paterno,' ',e.apellido_materno)   AS nombre_completo,
    m.anio,
    gs.nivel,
    gs.grado,
    gs.seccion,
    m.tipo_ingreso,
    m.estado                                                          AS estado_matricula,
    m.fecha_matricula,
    m.fecha_retiro,
    m.colegio_origen,
    m.bimestre_ingreso
FROM matriculas m
JOIN estudiantes e       ON e.id  = m.id_estudiante  AND e.deleted_at IS NULL
JOIN grados_secciones gs ON gs.id = m.id_grado_seccion
ORDER BY e.apellido_paterno, e.apellido_materno, m.anio;

-- ----------------------------------------------------------------
-- v_cobros_mes_actual
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW v_cobros_mes_actual AS
SELECT
    gs.nivel,
    gs.grado,
    gs.seccion,
    COUNT(DISTINCT ce.id_matricula)                                              AS total_estudiantes,
    SUM(ce.monto_final)                                                           AS total_esperado,
    SUM(CASE WHEN ce.estado = 'pagado'         THEN ce.monto_final ELSE 0 END)   AS total_cobrado,
    SUM(CASE WHEN ce.estado = 'pagado_parcial' THEN ce.monto_final ELSE 0 END)   AS total_parcial,
    SUM(CASE WHEN ce.estado IN ('pendiente','vencido') THEN ce.monto_final ELSE 0 END) AS total_pendiente
FROM cuotas_estudiante ce
JOIN matriculas m         ON m.id  = ce.id_matricula AND m.estado = 'activo'
JOIN grados_secciones gs  ON gs.id = m.id_grado_seccion
WHERE ce.tipo_cuota = 'pension'
  AND ce.mes        = MONTH(CURDATE())
  AND ce.anio       = YEAR(CURDATE())
  AND ce.estado    <> 'anulado'
GROUP BY gs.nivel, gs.grado, gs.seccion;

-- ----------------------------------------------------------------
-- v_morosos  (estudiantes con deuda vencida)
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW v_morosos AS
SELECT
    e.id                                                               AS id_estudiante,
    CONCAT(e.apellido_paterno,' ',e.apellido_materno,' ',e.nombre)    AS nombre_completo,
    e.dni,
    gs.nivel,
    gs.grado,
    gs.seccion,
    ce.tipo_cuota,
    ce.mes,
    ce.anio,
    ce.monto_final                                                     AS deuda_total,
    COALESCE(SUM(pe.monto_pagado), 0)                                  AS pagado,
    ce.monto_final - COALESCE(SUM(pe.monto_pagado), 0)                AS saldo_pendiente,
    DATEDIFF(CURDATE(), ce.fecha_vencimiento)                          AS dias_mora,
    ce.fecha_vencimiento
FROM cuotas_estudiante ce
JOIN matriculas m           ON m.id  = ce.id_matricula AND m.estado = 'activo'
JOIN estudiantes e          ON e.id  = m.id_estudiante AND e.deleted_at IS NULL
JOIN grados_secciones gs    ON gs.id = m.id_grado_seccion
LEFT JOIN pagos_estudiantes pe ON pe.id_cuota = ce.id AND pe.anulado = 0
WHERE ce.estado IN ('vencido','pagado_parcial')
GROUP BY ce.id, e.id, gs.id
HAVING saldo_pendiente > 0
ORDER BY dias_mora DESC, e.apellido_paterno;

-- ----------------------------------------------------------------
-- v_boleta_notas  (para generación de boleta por estudiante/bimestre)
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW v_boleta_notas AS
SELECT
    m.anio,
    m.id                                                               AS id_matricula,
    e.id                                                               AS id_estudiante,
    e.dni,
    e.codigo_siagie,
    CONCAT(e.apellido_paterno,' ',e.apellido_materno,' ',e.nombre)    AS nombre_completo,
    gs.nivel,
    gs.grado,
    gs.seccion,
    ac.codigo_siagie                                                   AS cod_area,
    ac.nombre                                                          AS area,
    cap.codigo                                                         AS cod_capacidad,
    cap.nombre                                                         AS capacidad,
    cal.bimestre,
    cal.nota,
    cal.conclusion_desc
FROM calificaciones cal
JOIN capacidades_area cap    ON cap.id = cal.id_capacidad
JOIN areas_curriculares ac   ON ac.id  = cap.id_area
JOIN matriculas m            ON m.id   = cal.id_matricula
JOIN estudiantes e           ON e.id   = m.id_estudiante AND e.deleted_at IS NULL
JOIN grados_secciones gs     ON gs.id  = m.id_grado_seccion
ORDER BY e.apellido_paterno, ac.orden_display, cap.orden, cal.bimestre;

-- ----------------------------------------------------------------
-- v_dashboard_kpi  (KPIs principales para el admin)
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW v_dashboard_kpi AS
SELECT
    (SELECT COUNT(*) FROM matriculas
     WHERE anio = YEAR(CURDATE()) AND estado = 'activo')                AS estudiantes_activos,

    (SELECT COUNT(*) FROM profesores
     WHERE activo = 1 AND deleted_at IS NULL)                           AS docentes_activos,

    (SELECT COUNT(DISTINCT id_estudiante) FROM registros_asistencia
     WHERE fecha = CURDATE() AND tipo = 'entrada' AND estado = 'presente') AS presentes_hoy,

    (SELECT COUNT(DISTINCT id_estudiante) FROM registros_asistencia
     WHERE fecha = CURDATE() AND tipo = 'entrada' AND estado = 'tardanza') AS tardanzas_hoy,

    (SELECT COALESCE(SUM(monto_pagado), 0)
     FROM pagos_estudiantes
     WHERE MONTH(fecha_pago) = MONTH(CURDATE())
       AND YEAR(fecha_pago)  = YEAR(CURDATE())
       AND anulado = 0)                                                 AS ingresos_mes_actual,

    (SELECT COUNT(*) FROM cuotas_estudiante ce
     JOIN matriculas m ON m.id = ce.id_matricula
     WHERE ce.estado = 'vencido' AND m.estado = 'activo')              AS cuotas_vencidas,

    (SELECT COUNT(*) FROM matriculas
     WHERE anio = YEAR(CURDATE())
       AND tipo_ingreso IN ('nuevo','traslado_entrada'))                AS ingresos_nuevos_anio;

-- ----------------------------------------------------------------
-- v_ocupacion_aulas  [NUEVA v3.1 — KPI 2 del Data Mart]
-- Muestra el porcentaje de vacantes ocupadas por aula.
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW v_ocupacion_aulas AS
SELECT
    gs.id                                                              AS id_grado_seccion,
    gs.nivel,
    gs.grado,
    gs.seccion,
    gs.turno,
    gs.capacidad_max,
    COUNT(m.id)                                                        AS matriculados,
    gs.capacidad_max - COUNT(m.id)                                     AS vacantes_disponibles,
    ROUND(COUNT(m.id) / gs.capacidad_max * 100, 1)                    AS pct_ocupacion
FROM grados_secciones gs
LEFT JOIN matriculas m ON m.id_grado_seccion = gs.id
                      AND m.estado = 'activo'
                      AND m.anio   = YEAR(CURDATE())
WHERE gs.activo = 1
GROUP BY gs.id
ORDER BY gs.nivel, gs.grado, gs.seccion;

-- ----------------------------------------------------------------
-- v_rendimiento_academico  [NUEVA v3.1 — KPI 4 del Data Mart]
-- Distribución de notas por área, bimestre y grado.
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW v_rendimiento_academico AS
SELECT
    m.anio,
    gs.nivel,
    gs.grado,
    gs.seccion,
    ac.nombre                                                          AS area,
    cap.nombre                                                         AS capacidad,
    cal.bimestre,
    COUNT(CASE WHEN cal.nota = 'AD' THEN 1 END)                       AS logro_destacado,
    COUNT(CASE WHEN cal.nota = 'A'  THEN 1 END)                       AS logro_esperado,
    COUNT(CASE WHEN cal.nota = 'B'  THEN 1 END)                       AS en_proceso,
    COUNT(CASE WHEN cal.nota = 'C'  THEN 1 END)                       AS en_inicio,
    COUNT(*)                                                           AS total_calificados,
    ROUND(COUNT(CASE WHEN cal.nota IN ('A','AD') THEN 1 END)
          / COUNT(*) * 100, 1)                                        AS pct_logro
FROM calificaciones cal
JOIN capacidades_area cap    ON cap.id = cal.id_capacidad
JOIN areas_curriculares ac   ON ac.id  = cap.id_area
JOIN matriculas m            ON m.id   = cal.id_matricula
JOIN grados_secciones gs     ON gs.id  = m.id_grado_seccion
GROUP BY m.anio, gs.nivel, gs.grado, gs.seccion, ac.id, cap.id, cal.bimestre
ORDER BY m.anio, gs.nivel, gs.grado, ac.orden_display, cap.orden, cal.bimestre;

-- ================================================================
-- ================================================================
--  DATOS SEMILLA (SEED DATA)
-- ================================================================
-- ================================================================

-- ----------------------------------------------------------------
-- Configuración del colegio
-- ----------------------------------------------------------------
INSERT INTO configuracion_colegio (
    razon_social, ruc, codigo_modular, ugel, dre,
    direccion, distrito, provincia, departamento,
    telefono, email, nombre_director
) VALUES (
    'Colegio Particular Excelencia Seruna S.R.L.',
    '20601234567',
    '0123456',
    'UGEL San Román',
    'Dirección Regional de Educación Puno',
    'Jr. 2 de Mayo N.° 374',
    'Juliaca',
    'San Román',
    'Puno',
    '051-123456',
    'colegio@seruna.edu.pe',
    'Director General'
);

-- ----------------------------------------------------------------
-- Configuración año escolar 2026
-- ----------------------------------------------------------------
INSERT INTO anio_escolar_config (
    anio,
    monto_cuota_ingreso_primaria,   monto_matricula_primaria,   monto_pension_primaria,
    monto_cuota_ingreso_secundaria, monto_matricula_secundaria, monto_pension_secundaria,
    dias_mora, porcentaje_mora,
    fecha_inicio_anio, fecha_fin_anio, activo
) VALUES (
    2026,
    100.00, 150.00, 200.00,
    120.00, 180.00, 250.00,
    5, 2.00,
    '2026-03-10', '2026-12-19', 1
);

-- ----------------------------------------------------------------
-- Áreas curriculares SIAGIE / CNEB
-- ----------------------------------------------------------------
INSERT INTO areas_curriculares (codigo_siagie, nombre, nivel, orden_display) VALUES
('0001', 'Arte y Cultura',                           'ambos',      1),
('0002', 'Castellano Segunda Lengua',                'ambos',      2),
('0004', 'Ciencia y Tecnología',                     'ambos',      3),
('0006', 'Desempeño en Entornos TIC',                'ambos',      4),
('0007', 'Gestión Autónoma del Aprendizaje',         'ambos',      5),
('0010', 'Desarrollo Personal, Ciudadanía y Cívica', 'ambos',      6),
('014',  'Ciencias Sociales',                        'secundaria', 7),
('017',  'Comunicación',                             'ambos',      8),
('031',  'Educación Física',                         'ambos',      9),
('032',  'Educación para el Trabajo',                'secundaria', 10),
('035',  'Educación Religiosa',                      'ambos',      11),
('057',  'Inglés',                                   'ambos',      12),
('063',  'Matemática',                               'ambos',      13);

-- ----------------------------------------------------------------
-- Capacidades por área (según Excel SIAGIE del colegio)
-- ----------------------------------------------------------------
SET @id_arte  = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0001');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_arte, 'C1', 'Aprecia de manera crítica manifestaciones artístico-culturales', 1),
(@id_arte, 'C2', 'Crea proyectos desde los lenguajes artísticos', 2);

SET @id_cast = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0002');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_cast, 'C1', 'Se comunica oralmente en Castellano como segunda lengua', 1),
(@id_cast, 'C2', 'Lee diversos tipos de textos en Castellano como segunda lengua', 2),
(@id_cast, 'C3', 'Escribe diversos tipos de textos en Castellano como segunda lengua', 3);

SET @id_cyt = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0004');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_cyt, 'C1', 'Indaga mediante métodos científicos para construir conocimientos', 1),
(@id_cyt, 'C2', 'Explica el mundo físico basándose en conocimientos sobre seres vivos, materia y energía', 2),
(@id_cyt, 'C3', 'Diseña y construye soluciones tecnológicas para resolver problemas de su entorno', 3);

SET @id_tic = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0006');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_tic, 'C1', 'Se desenvuelve en entornos virtuales generados por las TIC', 1);

SET @id_gaa = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0007');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_gaa, 'C1', 'Gestiona su aprendizaje de manera autónoma', 1);

SET @id_dpcc = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0010');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_dpcc, 'C1', 'Construye su identidad', 1),
(@id_dpcc, 'C2', 'Convive y participa democráticamente en la búsqueda del bien común', 2);

SET @id_cs = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '014');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_cs, 'C1', 'Construye interpretaciones históricas', 1),
(@id_cs, 'C2', 'Gestiona responsablemente el espacio y el ambiente', 2);

SET @id_com = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '017');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_com, 'C1', 'Se comunica oralmente en su lengua materna', 1),
(@id_com, 'C2', 'Lee diversos tipos de textos escritos en su lengua materna', 2),
(@id_com, 'C3', 'Escribe diversos tipos de textos en su lengua materna', 3);

SET @id_ef = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '031');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_ef, 'C1', 'Se desenvuelve de manera autónoma a través de su motricidad', 1),
(@id_ef, 'C2', 'Asume una vida saludable', 2);

SET @id_ept = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '032');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_ept, 'C1', 'Gestiona proyectos de emprendimiento económico o social', 1),
(@id_ept, 'C2', 'Aplica habilidades técnicas', 2);

SET @id_er = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '035');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_er, 'C1', 'Construye su identidad como persona humana, amada por Dios, digna, libre y trascendente', 1),
(@id_er, 'C2', 'Asume la experiencia del encuentro personal y comunitario con Dios en su proyecto de vida', 2);

SET @id_ing = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '057');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_ing, 'C1', 'Se comunica oralmente en inglés como lengua extranjera', 1),
(@id_ing, 'C2', 'Lee diversos tipos de textos en inglés como lengua extranjera', 2),
(@id_ing, 'C3', 'Escribe diversos tipos de textos en inglés como lengua extranjera', 3);

SET @id_mat = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '063');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_mat, 'C1', 'Resuelve problemas de cantidad', 1),
(@id_mat, 'C2', 'Resuelve problemas de regularidad, equivalencia y cambio', 2),
(@id_mat, 'C3', 'Resuelve problemas de forma, movimiento y localización', 3),
(@id_mat, 'C4', 'Resuelve problemas de gestión de datos e incertidumbre', 4);

-- ----------------------------------------------------------------
-- Grados y secciones (con capacidad_max para KPI 2 del Data Mart)
-- ----------------------------------------------------------------
INSERT INTO grados_secciones (nivel, grado, seccion, turno, capacidad_max) VALUES
('primaria',   1, 'A', 'mañana', 30),
('primaria',   2, 'A', 'mañana', 30),
('primaria',   3, 'A', 'mañana', 30),
('primaria',   4, 'A', 'mañana', 30),
('primaria',   5, 'A', 'mañana', 30),
('primaria',   6, 'A', 'mañana', 30),
('secundaria', 1, 'A', 'mañana', 35),
('secundaria', 2, 'A', 'mañana', 35),
('secundaria', 3, 'A', 'mañana', 35),
('secundaria', 4, 'A', 'mañana', 35),
('secundaria', 5, 'A', 'mañana', 35);

-- ----------------------------------------------------------------
-- Usuario admin por defecto
-- IMPORTANTE: Reemplazar el hash con bcrypt real antes de producción
-- Comando Node.js: const bcrypt = require('bcrypt'); bcrypt.hash('Admin@2026!', 12)
-- ----------------------------------------------------------------
INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol, activo) VALUES
('Administrador', 'Sistema Seruna', 'admin@seruna.edu.pe',
 '$2b$12$REEMPLAZAR_CON_HASH_BCRYPT_REAL_GENERADO_EN_BACKEND',
 'admin', 1);

-- ================================================================
-- RE-ACTIVAR RESTRICCIONES
-- ================================================================
SET FOREIGN_KEY_CHECKS = 1;

-- ================================================================
-- FIN DEL SCRIPT  —  seruna_db_v3.1_completa.sql
-- Versión: 3.1.0  |  Noviembre 2026
-- Colegio Particular Excelencia Seruna S.R.L. — Sede Juliaca
-- Primaria (1°-6°) y Secundaria (1°-5°)
-- ================================================================

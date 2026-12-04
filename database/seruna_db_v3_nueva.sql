-- ============================================================
--  SERUNA DB v3  —  Colegio Particular Excelencia Seruna S.R.L.
--  Sede Juliaca  |  Niveles: Primaria y Secundaria
--  Motor: MySQL 8.0  |  Charset: utf8mb4_unicode_ci
--  Generado: 2025
--  IMPORTANTE: Este script reemplaza completamente la BD anterior.
--              Ejecutar con usuario que tenga privilegios de SUPER.
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION';

-- ============================================================
-- 1. BASE DE DATOS
-- ============================================================
DROP DATABASE IF EXISTS seruna_db;
CREATE DATABASE seruna_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE seruna_db;

-- ============================================================
-- 2. CONFIGURACIÓN ANUAL ESCOLAR
--    Define montos de cuota_ingreso, matrícula y pensión por año.
--    Regla legal: matrícula ≤ pensión (D.S. N.° 004-98-ED).
-- ============================================================
CREATE TABLE anio_escolar_config (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    anio            YEAR        NOT NULL UNIQUE,
    -- Montos base (pueden variar por nivel)
    monto_cuota_ingreso_primaria   DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_matricula_primaria       DECIMAL(8,2) NOT NULL,
    monto_pension_primaria         DECIMAL(8,2) NOT NULL,
    monto_cuota_ingreso_secundaria DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_matricula_secundaria     DECIMAL(8,2) NOT NULL,
    monto_pension_secundaria       DECIMAL(8,2) NOT NULL,
    -- Días de gracia antes de mora
    dias_mora                      TINYINT UNSIGNED NOT NULL DEFAULT 5,
    porcentaje_mora                DECIMAL(5,2)     NOT NULL DEFAULT 0.00  COMMENT 'Porcentaje de recargo por mora',
    -- Periodo lectivo
    fecha_inicio_anio              DATE NOT NULL,
    fecha_fin_anio                 DATE NOT NULL,
    activo                         TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = año escolar en curso',
    created_at                     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at                     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    -- Restricción legal: matrícula no puede superar la pensión mensual
    CONSTRAINT chk_matricula_primaria   CHECK (monto_matricula_primaria   <= monto_pension_primaria),
    CONSTRAINT chk_matricula_secundaria CHECK (monto_matricula_secundaria <= monto_pension_secundaria)
) ENGINE=InnoDB COMMENT='Configuración económica anual del colegio';

-- ============================================================
-- 3. USUARIOS  (tabla base, modificada)
--    Se agrega rol 'apoderado' al ENUM
-- ============================================================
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
    INDEX idx_rol    (rol),
    INDEX idx_activo (activo)
) ENGINE=InnoDB COMMENT='Tabla central de autenticación y roles';

-- ============================================================
-- 4. ESTUDIANTES  (modificada: agrega DNI, código SIAGIE)
-- ============================================================
CREATE TABLE estudiantes (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario       INT UNSIGNED NOT NULL UNIQUE,
    dni              VARCHAR(20)  NOT NULL UNIQUE COMMENT 'DNI del estudiante',
    codigo_siagie    VARCHAR(20)  NULL UNIQUE COMMENT 'Código SIAGIE/MINEDU',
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
    CONSTRAINT fk_est_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_dni         (dni),
    INDEX idx_cod_siagie  (codigo_siagie)
) ENGINE=InnoDB COMMENT='Perfil académico del estudiante';

-- ============================================================
-- 5. PROFESORES  (modificada: agrega DNI)
-- ============================================================
CREATE TABLE profesores (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario       INT UNSIGNED NOT NULL UNIQUE,
    dni              VARCHAR(20)  NOT NULL UNIQUE COMMENT 'DNI del docente',
    nombre           VARCHAR(100) NOT NULL,
    apellido_paterno VARCHAR(100) NOT NULL,
    apellido_materno VARCHAR(100) NOT NULL,
    especialidad     VARCHAR(200)  NULL,
    telefono         VARCHAR(20)   NULL,
    fecha_ingreso    DATE          NULL,
    activo           TINYINT(1)   NOT NULL DEFAULT 1,
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_prof_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_dni_prof (dni)
) ENGINE=InnoDB COMMENT='Perfil del docente';

-- ============================================================
-- 6. APODERADOS  (NUEVA)
--    Padre / madre / tutor legal del estudiante
-- ============================================================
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
    CONSTRAINT fk_apo_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_dni_apo (dni)
) ENGINE=InnoDB COMMENT='Apoderado / padre / tutor del estudiante';

-- ============================================================
-- 7. APODERADO_ESTUDIANTE  (NUEVA — relación M:N con permisos)
-- ============================================================
CREATE TABLE apoderado_estudiante (
    id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_apoderado         INT UNSIGNED NOT NULL,
    id_estudiante        INT UNSIGNED NOT NULL,
    parentesco           ENUM('padre','madre','abuelo','abuela','tio','tia','tutor','otro') NOT NULL DEFAULT 'tutor',
    es_apoderado_legal   TINYINT(1)  NOT NULL DEFAULT 0 COMMENT '1 = apoderado legal principal',
    puede_ver_pagos      TINYINT(1)  NOT NULL DEFAULT 1,
    puede_ver_notas      TINYINT(1)  NOT NULL DEFAULT 1,
    puede_ver_asistencia TINYINT(1)  NOT NULL DEFAULT 1,
    puede_ver_obs        TINYINT(1)  NOT NULL DEFAULT 1 COMMENT 'Observaciones y retroalimentación',
    activo               TINYINT(1)  NOT NULL DEFAULT 1,
    created_at           TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_apo_est (id_apoderado, id_estudiante),
    CONSTRAINT fk_ae_apoderado  FOREIGN KEY (id_apoderado)  REFERENCES apoderados(id)  ON DELETE CASCADE,
    CONSTRAINT fk_ae_estudiante FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Vinculo apoderado-estudiante con control de visibilidad';

-- ============================================================
-- 8. ÁREAS CURRICULARES  (NUEVA — según SIAGIE/MINEDU)
-- ============================================================
CREATE TABLE areas_curriculares (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    codigo_siagie   VARCHAR(10)  NOT NULL UNIQUE COMMENT 'Código MINEDU del área',
    nombre          VARCHAR(150) NOT NULL,
    nivel           ENUM('primaria','secundaria','ambos') NOT NULL DEFAULT 'ambos',
    activo          TINYINT(1)  NOT NULL DEFAULT 1,
    orden_display   TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Orden de presentación en reportes',
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='Áreas curriculares del CNEB/SIAGIE';

-- ============================================================
-- 9. CAPACIDADES POR ÁREA  (NUEVA)
--    Cada área tiene 1-4 capacidades evaluables
-- ============================================================
CREATE TABLE capacidades_area (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_area         INT UNSIGNED NOT NULL,
    codigo          VARCHAR(10)  NOT NULL COMMENT 'C1, C2, C3, C4',
    nombre          VARCHAR(200) NOT NULL COMMENT 'Nombre de la capacidad según CNEB',
    orden           TINYINT UNSIGNED NOT NULL DEFAULT 1,
    activo          TINYINT(1)  NOT NULL DEFAULT 1,
    UNIQUE KEY uk_area_orden (id_area, orden),
    CONSTRAINT fk_cap_area FOREIGN KEY (id_area) REFERENCES areas_curriculares(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Capacidades evaluables por área curricular';

-- ============================================================
-- 10. GRADOS Y SECCIONES
--     (Tabla simple para normalizar grado+nivel+sección)
-- ============================================================
CREATE TABLE grados_secciones (
    id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nivel     ENUM('primaria','secundaria') NOT NULL,
    grado     TINYINT UNSIGNED NOT NULL COMMENT '1-6 primaria, 1-5 secundaria',
    seccion   CHAR(2) NOT NULL DEFAULT 'A',
    turno     ENUM('mañana','tarde','noche') NOT NULL DEFAULT 'mañana',
    activo    TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uk_nivel_grado_sec (nivel, grado, seccion)
) ENGINE=InnoDB COMMENT='Grados y secciones del colegio';

-- ============================================================
-- 11. ASIGNACIONES DE ÁREA  (NUEVA)
--     Qué docente dicta qué área en qué grado/sección y año
-- ============================================================
CREATE TABLE asignaciones_area (
    id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_profesor         INT UNSIGNED NOT NULL,
    id_area             INT UNSIGNED NOT NULL,
    id_grado_seccion    INT UNSIGNED NOT NULL,
    anio                YEAR        NOT NULL,
    activo              TINYINT(1)  NOT NULL DEFAULT 1,
    created_at          TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_asign (id_area, id_grado_seccion, anio),
    CONSTRAINT fk_asign_prof  FOREIGN KEY (id_profesor)      REFERENCES profesores(id)        ON DELETE RESTRICT,
    CONSTRAINT fk_asign_area  FOREIGN KEY (id_area)          REFERENCES areas_curriculares(id) ON DELETE RESTRICT,
    CONSTRAINT fk_asign_grado FOREIGN KEY (id_grado_seccion) REFERENCES grados_secciones(id)  ON DELETE RESTRICT
) ENGINE=InnoDB COMMENT='Asignación docente por área, grado, sección y año';

-- ============================================================
-- 12. MATRÍCULAS  (NUEVA — reemplaza lógica dispersa)
--     Incluye soporte para traslados
-- ============================================================
CREATE TABLE matriculas (
    id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_estudiante           INT UNSIGNED NOT NULL,
    id_grado_seccion        INT UNSIGNED NOT NULL,
    anio                    YEAR        NOT NULL,
    -- Tipo de ingreso
    tipo_ingreso            ENUM('nuevo','traslado_entrada','reingreso','promocion') NOT NULL DEFAULT 'promocion',
    fecha_matricula         DATE        NOT NULL,
    -- Datos de traslado (aplica si tipo_ingreso = 'traslado_entrada')
    colegio_origen          VARCHAR(200) NULL COMMENT 'Nombre colegio de origen en traslado',
    codigo_modular_origen   VARCHAR(20)  NULL COMMENT 'Código modular MINEDU del colegio origen',
    bimestre_ingreso        TINYINT UNSIGNED NULL COMMENT 'Bimestre en que ingresa (1-4)',
    mes_inicio_cobro        TINYINT UNSIGNED NULL COMMENT 'Mes desde el que se cobran pensiones (1-12)',
    notas_bimestres_ant     JSON         NULL COMMENT 'Notas de bimestres anteriores importadas (JSON)',
    -- Cuota de ingreso
    cuota_ingreso_aplicada  TINYINT(1)  NOT NULL DEFAULT 0 COMMENT '1 = se cobra cuota de ingreso',
    -- Estado del estudiante en este año
    estado                  ENUM('activo','retirado','trasladado_salida','egresado','promovido') NOT NULL DEFAULT 'activo',
    fecha_retiro            DATE         NULL COMMENT 'Fecha efectiva de retiro/traslado salida',
    motivo_retiro           VARCHAR(300) NULL,
    observaciones           TEXT         NULL,
    created_at              TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_estudiante_anio (id_estudiante, anio),
    CONSTRAINT fk_mat_estudiante FOREIGN KEY (id_estudiante)    REFERENCES estudiantes(id)       ON DELETE RESTRICT,
    CONSTRAINT fk_mat_grado      FOREIGN KEY (id_grado_seccion) REFERENCES grados_secciones(id)  ON DELETE RESTRICT,
    INDEX idx_anio_estado (anio, estado)
) ENGINE=InnoDB COMMENT='Matrícula anual del estudiante';

-- ============================================================
-- 13. CALIFICACIONES  (NUEVA — escala CNEB: C/B/A/AD)
-- ============================================================
CREATE TABLE calificaciones (
    id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_matricula         INT UNSIGNED NOT NULL,
    id_capacidad         INT UNSIGNED NOT NULL,
    bimestre             TINYINT UNSIGNED NOT NULL COMMENT '1, 2, 3 o 4',
    nota                 ENUM('C','B','A','AD') NULL COMMENT 'C=En inicio, B=En proceso, A=Logro esperado, AD=Logro destacado',
    conclusion_desc      TEXT         NULL COMMENT 'Conclusión descriptiva según SIAGIE',
    id_docente_registro  INT UNSIGNED NULL COMMENT 'Docente que registró/firmó la nota',
    fecha_registro       DATETIME    DEFAULT CURRENT_TIMESTAMP,
    fecha_modificacion   DATETIME    NULL ON UPDATE CURRENT_TIMESTAMP,
    observacion_interna  VARCHAR(300) NULL COMMENT 'Observación interna (no visible al apoderado)',
    UNIQUE KEY uk_calif (id_matricula, id_capacidad, bimestre),
    CONSTRAINT fk_cal_matricula FOREIGN KEY (id_matricula)        REFERENCES matriculas(id)       ON DELETE CASCADE,
    CONSTRAINT fk_cal_capacidad FOREIGN KEY (id_capacidad)        REFERENCES capacidades_area(id) ON DELETE RESTRICT,
    CONSTRAINT fk_cal_docente   FOREIGN KEY (id_docente_registro) REFERENCES profesores(id)       ON DELETE SET NULL,
    CONSTRAINT chk_bimestre     CHECK (bimestre BETWEEN 1 AND 4)
) ENGINE=InnoDB COMMENT='Calificaciones por capacidad, bimestre y estudiante (escala CNEB)';

-- ============================================================
-- 14. CUOTAS DEL ESTUDIANTE  (NUEVA)
--     Registro de cada cobro individual: cuota_ingreso, matrícula, pensión
-- ============================================================
CREATE TABLE cuotas_estudiante (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_matricula     INT UNSIGNED NOT NULL,
    tipo_cuota       ENUM('cuota_ingreso','matricula','pension') NOT NULL,
    mes              TINYINT UNSIGNED NULL COMMENT 'Mes de la pensión (1-12); NULL para cuota_ingreso y matrícula',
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
    INDEX idx_cuota_estado    (estado),
    INDEX idx_cuota_mes_anio  (anio, mes),
    INDEX idx_cuota_vencim    (fecha_vencimiento)
) ENGINE=InnoDB COMMENT='Cuotas individuales (ingreso/matrícula/pensión) por estudiante';

-- ============================================================
-- 15. PAGOS DE ESTUDIANTES  (NUEVA)
--     Cada abono o pago completo a una cuota
-- ============================================================
CREATE TABLE pagos_estudiantes (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_cuota         INT UNSIGNED NOT NULL,
    recibo_numero    VARCHAR(30)  NOT NULL UNIQUE COMMENT 'Número de recibo correlativo',
    fecha_pago       DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    monto_pagado     DECIMAL(8,2) NOT NULL,
    metodo_pago      ENUM('efectivo','transferencia','yape','plin','otro') NOT NULL DEFAULT 'efectivo',
    numero_operacion VARCHAR(50)  NULL COMMENT 'Nro operación para transferencias',
    id_usuario_cajero INT UNSIGNED NULL COMMENT 'Usuario que registró el pago',
    observacion      VARCHAR(300) NULL,
    anulado          TINYINT(1)  NOT NULL DEFAULT 0,
    motivo_anulacion VARCHAR(300) NULL,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pago_cuota  FOREIGN KEY (id_cuota)          REFERENCES cuotas_estudiante(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pago_cajero FOREIGN KEY (id_usuario_cajero) REFERENCES usuarios(id)          ON DELETE SET NULL,
    INDEX idx_pago_fecha (fecha_pago),
    INDEX idx_pago_recibo (recibo_numero)
) ENGINE=InnoDB COMMENT='Pagos realizados contra cuotas de estudiantes';

-- ============================================================
-- 16. CONTRATOS DOCENTES  (NUEVA)
--     Define si el docente cobra sueldo fijo o por horas
-- ============================================================
CREATE TABLE contratos_docentes (
    id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_profesor       INT UNSIGNED NOT NULL,
    anio              YEAR        NOT NULL,
    tipo_contrato     ENUM('sueldo_fijo','por_horas') NOT NULL,
    sueldo_mensual    DECIMAL(8,2) NULL COMMENT 'Solo para tipo_contrato = sueldo_fijo',
    tarifa_hora       DECIMAL(8,2) NULL COMMENT 'Solo para tipo_contrato = por_horas',
    horas_max_mes     DECIMAL(5,1) NULL COMMENT 'Límite de horas/mes para contrato por_horas',
    fecha_inicio      DATE        NOT NULL,
    fecha_fin         DATE        NULL COMMENT 'NULL = vigente',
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

-- ============================================================
-- 17. HORAS DOCENTES  (NUEVA — para contratos por_horas)
-- ============================================================
CREATE TABLE horas_docentes (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_contrato      INT UNSIGNED NOT NULL,
    mes              TINYINT UNSIGNED NOT NULL COMMENT '1-12',
    anio             YEAR        NOT NULL,
    horas_trabajadas DECIMAL(5,1) NOT NULL DEFAULT 0.0,
    estado           ENUM('borrador','enviado','aprobado','rechazado') NOT NULL DEFAULT 'borrador',
    id_aprobador     INT UNSIGNED NULL COMMENT 'Admin que aprobó',
    fecha_aprobacion DATETIME    NULL,
    observacion      VARCHAR(300) NULL,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_horas_mes (id_contrato, mes, anio),
    CONSTRAINT fk_horas_contrato  FOREIGN KEY (id_contrato) REFERENCES contratos_docentes(id) ON DELETE CASCADE,
    CONSTRAINT fk_horas_aprobador FOREIGN KEY (id_aprobador) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT chk_mes_horas CHECK (mes BETWEEN 1 AND 12)
) ENGINE=InnoDB COMMENT='Registro mensual de horas trabajadas para docentes por horas';

-- ============================================================
-- 18. PAGOS DOCENTES  (NUEVA)
-- ============================================================
CREATE TABLE pagos_docentes (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_profesor      INT UNSIGNED NOT NULL,
    id_contrato      INT UNSIGNED NOT NULL,
    mes              TINYINT UNSIGNED NOT NULL,
    anio             YEAR        NOT NULL,
    monto_base       DECIMAL(8,2) NOT NULL COMMENT 'Sueldo fijo o (horas * tarifa)',
    descuentos       DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    bonificaciones   DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_neto       DECIMAL(8,2) GENERATED ALWAYS AS (monto_base - descuentos + bonificaciones) STORED,
    fecha_pago       DATE        NOT NULL,
    metodo_pago      ENUM('efectivo','transferencia','otro') NOT NULL DEFAULT 'transferencia',
    numero_operacion VARCHAR(50)  NULL,
    comprobante_url  VARCHAR(500) NULL,
    id_usuario_reg   INT UNSIGNED NULL COMMENT 'Admin que registró el pago',
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_pago_doc_mes (id_contrato, mes, anio),
    CONSTRAINT fk_pdo_profesor  FOREIGN KEY (id_profesor)   REFERENCES profesores(id)        ON DELETE RESTRICT,
    CONSTRAINT fk_pdo_contrato  FOREIGN KEY (id_contrato)   REFERENCES contratos_docentes(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pdo_usuario   FOREIGN KEY (id_usuario_reg) REFERENCES usuarios(id)          ON DELETE SET NULL,
    CONSTRAINT chk_mes_pdo CHECK (mes BETWEEN 1 AND 12)
) ENGINE=InnoDB COMMENT='Pagos mensuales realizados a docentes';

-- ============================================================
-- 19. TOKENS QR  (NUEVA — para asistencia por QR)
-- ============================================================
CREATE TABLE tokens_qr (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tipo_usuario  ENUM('estudiante','docente') NOT NULL,
    id_ref        INT UNSIGNED NOT NULL COMMENT 'id de estudiante o profesor',
    token_hash    VARCHAR(255) NOT NULL UNIQUE COMMENT 'SHA-256 del QR',
    fecha_emision DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_exp     DATETIME    NULL COMMENT 'NULL = no expira (QR permanente)',
    activo        TINYINT(1)  NOT NULL DEFAULT 1,
    created_at    TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_token_hash  (token_hash),
    INDEX idx_token_ref   (tipo_usuario, id_ref)
) ENGINE=InnoDB COMMENT='Tokens QR para control de asistencia';

-- ============================================================
-- 20. REGISTROS DE ASISTENCIA ESTUDIANTES  (modificada)
--     Agrega tipo, hora_marcacion, token_qr_id
-- ============================================================
CREATE TABLE registros_asistencia (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_estudiante    INT UNSIGNED NOT NULL,
    id_grado_seccion INT UNSIGNED NULL COMMENT 'Grado/sección al momento del registro',
    fecha            DATE        NOT NULL,
    tipo             ENUM('entrada','salida','clase') NOT NULL DEFAULT 'entrada',
    hora_marcacion   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado           ENUM('presente','tardanza','ausente','justificado') NOT NULL DEFAULT 'presente',
    id_token_qr      INT UNSIGNED NULL COMMENT 'Token QR usado para marcar',
    id_registro_manual INT UNSIGNED NULL COMMENT 'Usuario admin que marcó manualmente',
    observacion      VARCHAR(300) NULL,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_asist_est (id_estudiante, fecha, tipo),
    CONSTRAINT fk_asist_est    FOREIGN KEY (id_estudiante)    REFERENCES estudiantes(id)      ON DELETE CASCADE,
    CONSTRAINT fk_asist_grado  FOREIGN KEY (id_grado_seccion) REFERENCES grados_secciones(id) ON DELETE SET NULL,
    CONSTRAINT fk_asist_token  FOREIGN KEY (id_token_qr)      REFERENCES tokens_qr(id)        ON DELETE SET NULL,
    CONSTRAINT fk_asist_manual FOREIGN KEY (id_registro_manual) REFERENCES usuarios(id)       ON DELETE SET NULL,
    INDEX idx_asist_fecha  (fecha),
    INDEX idx_asist_estado (estado)
) ENGINE=InnoDB COMMENT='Asistencia diaria de estudiantes (entrada/salida/clase)';

-- ============================================================
-- 21. ASISTENCIA DOCENTES  (NUEVA)
-- ============================================================
CREATE TABLE asistencia_docentes (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_profesor      INT UNSIGNED NOT NULL,
    fecha            DATE        NOT NULL,
    tipo             ENUM('entrada','salida') NOT NULL DEFAULT 'entrada',
    hora_marcacion   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado           ENUM('presente','tardanza','ausente','justificado') NOT NULL DEFAULT 'presente',
    id_token_qr      INT UNSIGNED NULL,
    id_registro_manual INT UNSIGNED NULL,
    observacion      VARCHAR(300) NULL,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_asist_doc (id_profesor, fecha, tipo),
    CONSTRAINT fk_adoc_prof   FOREIGN KEY (id_profesor)       REFERENCES profesores(id) ON DELETE CASCADE,
    CONSTRAINT fk_adoc_token  FOREIGN KEY (id_token_qr)        REFERENCES tokens_qr(id) ON DELETE SET NULL,
    CONSTRAINT fk_adoc_manual FOREIGN KEY (id_registro_manual) REFERENCES usuarios(id)  ON DELETE SET NULL,
    INDEX idx_adoc_fecha (fecha)
) ENGINE=InnoDB COMMENT='Asistencia diaria de docentes';

-- ============================================================
-- 22. PERFILES BIOMÉTRICOS  (NUEVA — facial recognition FUTURO)
-- ============================================================
CREATE TABLE perfiles_biometricos (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tipo_usuario    ENUM('estudiante','docente') NOT NULL,
    id_ref          INT UNSIGNED NOT NULL COMMENT 'id de estudiante o profesor',
    vector_facial   JSON         NULL COMMENT 'Vector embedding del rostro (a implementar)',
    foto_registro   VARCHAR(500) NULL COMMENT 'URL foto de registro',
    fecha_registro  DATETIME    NULL,
    activo          TINYINT(1)  NOT NULL DEFAULT 0 COMMENT 'FALSE hasta que se implemente reconocimiento facial',
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_bio_ref (tipo_usuario, id_ref)
) ENGINE=InnoDB COMMENT='Almacenamiento futuro de vectores faciales para reconocimiento biométrico';

-- ============================================================
-- 23. CURSOS  (sin cambios — de la BD original)
-- ============================================================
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

-- ============================================================
-- 24. ESTUDIANTES_CURSOS  (sin cambios)
-- ============================================================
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

-- ============================================================
-- 25. TAREAS  (sin cambios)
-- ============================================================
CREATE TABLE tareas (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_curso     INT UNSIGNED NOT NULL,
    titulo       VARCHAR(200) NOT NULL,
    descripcion  TEXT         NULL,
    fecha_entrega DATETIME   NOT NULL,
    max_puntos   DECIMAL(5,2) NOT NULL DEFAULT 100.00,
    activo       TINYINT(1)  NOT NULL DEFAULT 1,
    created_at   TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_tar_cur FOREIGN KEY (id_curso) REFERENCES cursos(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Tareas asignadas en cursos del LMS';

-- ============================================================
-- 26. ENTREGAS  (sin cambios)
-- ============================================================
CREATE TABLE entregas (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_tarea      INT UNSIGNED NOT NULL,
    id_estudiante INT UNSIGNED NOT NULL,
    fecha_entrega DATETIME    NULL,
    archivo_url   VARCHAR(500) NULL,
    comentario    TEXT         NULL,
    puntos_obtenidos DECIMAL(5,2) NULL,
    estado        ENUM('pendiente','entregado','calificado','tardio') NOT NULL DEFAULT 'pendiente',
    retroaliment  TEXT         NULL COMMENT 'Retroalimentación del docente',
    created_at    TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_ent (id_tarea, id_estudiante),
    CONSTRAINT fk_ent_tarea FOREIGN KEY (id_tarea)      REFERENCES tareas(id)      ON DELETE CASCADE,
    CONSTRAINT fk_ent_est   FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Entregas de tareas por estudiante';

-- ============================================================
-- 27. COMUNICADOS  (sin cambios)
-- ============================================================
CREATE TABLE comunicados (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    titulo       VARCHAR(200) NOT NULL,
    contenido    TEXT         NOT NULL,
    id_autor     INT UNSIGNED NOT NULL,
    publico_objetivo ENUM('todos','docentes','estudiantes','apoderados','admin') NOT NULL DEFAULT 'todos',
    fecha_pub    DATETIME    DEFAULT CURRENT_TIMESTAMP,
    fecha_exp    DATETIME    NULL,
    activo       TINYINT(1)  NOT NULL DEFAULT 1,
    created_at   TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_com_autor FOREIGN KEY (id_autor) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB COMMENT='Comunicados institucionales';

-- ============================================================
-- 28. EVENTOS ESCOLARES  (sin cambios)
-- ============================================================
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

-- ============================================================
-- 29. SOLICITUDES LICENCIA ESTUDIANTES  (sin cambios)
-- ============================================================
CREATE TABLE solicitudes_licencia_estudiantes (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_estudiante INT UNSIGNED NOT NULL,
    fecha_inicio  DATE        NOT NULL,
    fecha_fin     DATE        NOT NULL,
    motivo        TEXT        NOT NULL,
    estado        ENUM('pendiente','aprobada','rechazada') NOT NULL DEFAULT 'pendiente',
    id_revisor    INT UNSIGNED NULL,
    fecha_revision DATETIME   NULL,
    observacion   VARCHAR(300) NULL,
    created_at    TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lic_est     FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id) ON DELETE CASCADE,
    CONSTRAINT fk_lic_revisor FOREIGN KEY (id_revisor)    REFERENCES usuarios(id)   ON DELETE SET NULL
) ENGINE=InnoDB COMMENT='Solicitudes de licencia/permiso de estudiantes';

-- ============================================================
-- 30. PERMISOS DE USUARIO (RBAC simple, sin cambios)
-- ============================================================
CREATE TABLE permisos (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario  INT UNSIGNED NOT NULL,
    modulo      VARCHAR(60)  NOT NULL COMMENT 'Módulo o ruta de la aplicación',
    puede_leer  TINYINT(1)  NOT NULL DEFAULT 1,
    puede_crear TINYINT(1)  NOT NULL DEFAULT 0,
    puede_editar TINYINT(1) NOT NULL DEFAULT 0,
    puede_borrar TINYINT(1) NOT NULL DEFAULT 0,
    created_at  TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_perm (id_usuario, modulo),
    CONSTRAINT fk_perm_usr FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Permisos granulares por usuario y módulo';

-- ============================================================
-- 31. AVISOS  (sin cambios)
-- ============================================================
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

-- ============================================================
-- 32. ANUNCIOS DE CURSOS (LMS, sin cambios)
-- ============================================================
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

-- ============================================================
-- 33. RECORDATORIOS  (sin cambios)
-- ============================================================
CREATE TABLE recordatorios (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario   INT UNSIGNED NOT NULL,
    titulo       VARCHAR(200) NOT NULL,
    descripcion  TEXT         NULL,
    fecha_recordar DATETIME  NOT NULL,
    completado   TINYINT(1)  NOT NULL DEFAULT 0,
    created_at   TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rec_usr FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Recordatorios personales de usuarios';

-- ============================================================
-- 34. ACTIVIDADES RECIENTES (log liviano de UI, sin cambios)
-- ============================================================
CREATE TABLE actividades_recientes (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario  INT UNSIGNED NOT NULL,
    tipo        VARCHAR(60)  NOT NULL COMMENT 'Tipo de actividad (login, notas, etc.)',
    descripcion VARCHAR(300) NOT NULL,
    entidad     VARCHAR(60)  NULL COMMENT 'Nombre de la tabla/entidad afectada',
    entidad_id  INT UNSIGNED NULL,
    created_at  TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_act_usr FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_act_fecha (created_at)
) ENGINE=InnoDB COMMENT='Feed de actividad reciente por usuario';

-- ============================================================
-- 35. BITÁCORA DE USUARIOS  (NUEVA — gestión admin de cuentas)
-- ============================================================
CREATE TABLE bitacora_usuarios (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_admin        INT UNSIGNED NOT NULL COMMENT 'Admin que realizó la acción',
    id_usuario_obj  INT UNSIGNED NULL COMMENT 'Usuario sobre quien se actúa',
    accion          ENUM(
                        'reset_password','cambio_rol','activar_cuenta','desactivar_cuenta',
                        'crear_usuario','editar_usuario','eliminar_usuario',
                        'forzar_logout','vincular_apoderado','desvincular_apoderado'
                    ) NOT NULL,
    detalle         VARCHAR(500) NULL COMMENT 'Detalle libre de la acción',
    ip_origen       VARCHAR(45)  NULL COMMENT 'IP de quien realizó la acción',
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bit_admin FOREIGN KEY (id_admin)       REFERENCES usuarios(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bit_obj   FOREIGN KEY (id_usuario_obj) REFERENCES usuarios(id) ON DELETE SET NULL,
    INDEX idx_bit_fecha  (created_at),
    INDEX idx_bit_accion (accion)
) ENGINE=InnoDB COMMENT='Bitácora de acciones administrativas sobre cuentas de usuario';

-- ============================================================
-- 36. DOCUMENTOS GENERADOS  (NUEVA — historial de exports)
-- ============================================================
CREATE TABLE documentos_generados (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario      INT UNSIGNED NOT NULL COMMENT 'Quién generó el documento',
    tipo_doc        ENUM(
                        'boleta_notas','reporte_notas','certificado_matricula',
                        'constancia_estudios','reporte_asistencia','reporte_pagos',
                        'recibo_pago','planilla_docentes','otro'
                    ) NOT NULL,
    nombre_archivo  VARCHAR(200) NOT NULL,
    formato         ENUM('pdf','excel','csv') NOT NULL DEFAULT 'pdf',
    url_archivo     VARCHAR(500) NULL COMMENT 'Ruta o URL en almacenamiento',
    parametros      JSON         NULL COMMENT 'Parámetros usados para generar el doc',
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_doc_usr FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE RESTRICT,
    INDEX idx_doc_tipo  (tipo_doc),
    INDEX idx_doc_fecha (created_at)
) ENGINE=InnoDB COMMENT='Historial de documentos PDF/Excel generados por el sistema';

-- ============================================================
-- 37. OBSERVACIONES Y RETROALIMENTACIÓN A ESTUDIANTES  (NUEVA)
--     Visible para el apoderado en su portal
-- ============================================================
CREATE TABLE observaciones_estudiantes (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_matricula     INT UNSIGNED NOT NULL,
    id_docente       INT UNSIGNED NULL COMMENT 'Docente que redacta la observación',
    bimestre         TINYINT UNSIGNED NULL COMMENT 'Bimestre al que corresponde (NULL = general)',
    tipo             ENUM('comportamiento','academico','asistencia','logro','mejora','otro') NOT NULL DEFAULT 'academico',
    contenido        TEXT        NOT NULL,
    visible_apoderado TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 = el apoderado puede ver',
    created_at       TIMESTAMP  DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP  DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_obs_mat    FOREIGN KEY (id_matricula) REFERENCES matriculas(id)  ON DELETE CASCADE,
    CONSTRAINT fk_obs_docente FOREIGN KEY (id_docente)  REFERENCES profesores(id)  ON DELETE SET NULL,
    INDEX idx_obs_bim (bimestre)
) ENGINE=InnoDB COMMENT='Observaciones y retroalimentación docente hacia el estudiante/apoderado';

-- ============================================================
-- ============================================================
--  STORED PROCEDURES
-- ============================================================
-- ============================================================

DELIMITER $$

-- ------------------------------------------------------------
-- sp_generar_cuotas_matricula
-- Genera automáticamente todas las cuotas de un estudiante
-- al momento de completar su matrícula.
-- Parámetros:
--   p_id_matricula  → ID de la matrícula recién creada
--   p_anio          → Año escolar (YEAR)
-- ------------------------------------------------------------
CREATE PROCEDURE sp_generar_cuotas_matricula(
    IN p_id_matricula INT UNSIGNED,
    IN p_anio         YEAR
)
BEGIN
    DECLARE v_nivel          VARCHAR(20);
    DECLARE v_tipo_ingreso   VARCHAR(30);
    DECLARE v_cuota_ing_aplic TINYINT;
    DECLARE v_mes_inicio     TINYINT UNSIGNED;
    DECLARE v_monto_cuota_ing DECIMAL(8,2);
    DECLARE v_monto_matricula DECIMAL(8,2);
    DECLARE v_monto_pension   DECIMAL(8,2);
    DECLARE v_dias_mora      TINYINT;
    DECLARE v_mes_iter       TINYINT UNSIGNED;
    DECLARE v_fecha_venc     DATE;
    DECLARE v_id_gs          INT UNSIGNED;

    -- Obtener datos de la matrícula
    SELECT  m.tipo_ingreso,
            m.cuota_ingreso_aplicada,
            COALESCE(m.mes_inicio_cobro, 3),  -- Por defecto marzo
            m.id_grado_seccion
    INTO    v_tipo_ingreso, v_cuota_ing_aplic, v_mes_inicio, v_id_gs
    FROM    matriculas m
    WHERE   m.id = p_id_matricula;

    -- Determinar nivel del grado
    SELECT nivel INTO v_nivel FROM grados_secciones WHERE id = v_id_gs;

    -- Obtener montos de configuración del año
    IF v_nivel = 'primaria' THEN
        SELECT monto_cuota_ingreso_primaria,
               monto_matricula_primaria,
               monto_pension_primaria,
               dias_mora
        INTO   v_monto_cuota_ing, v_monto_matricula, v_monto_pension, v_dias_mora
        FROM   anio_escolar_config
        WHERE  anio = p_anio;
    ELSE
        SELECT monto_cuota_ingreso_secundaria,
               monto_matricula_secundaria,
               monto_pension_secundaria,
               dias_mora
        INTO   v_monto_cuota_ing, v_monto_matricula, v_monto_pension, v_dias_mora
        FROM   anio_escolar_config
        WHERE  anio = p_anio;
    END IF;

    -- 1. Cuota de ingreso (solo alumnos nuevos con flag activado)
    IF v_tipo_ingreso = 'nuevo' AND v_cuota_ing_aplic = 1 THEN
        INSERT INTO cuotas_estudiante
            (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento, estado)
        VALUES
            (p_id_matricula, 'cuota_ingreso', NULL, p_anio, v_monto_cuota_ing,
             CURDATE(), 'pendiente');
    END IF;

    -- 2. Matrícula (siempre, con vencimiento en enero del año)
    SET v_fecha_venc = DATE(CONCAT(p_anio, '-01-31'));
    INSERT INTO cuotas_estudiante
        (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento, estado)
    VALUES
        (p_id_matricula, 'matricula', NULL, p_anio, v_monto_matricula, v_fecha_venc, 'pendiente');

    -- 3. Pensiones mensuales desde mes_inicio hasta diciembre
    SET v_mes_iter = v_mes_inicio;
    WHILE v_mes_iter <= 12 DO
        -- Vencimiento: día 10 de cada mes + días de mora configurados
        SET v_fecha_venc = DATE(CONCAT(p_anio, '-',
                                       LPAD(v_mes_iter, 2, '0'), '-',
                                       LPAD(10, 2, '0')));
        INSERT INTO cuotas_estudiante
            (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento, estado)
        VALUES
            (p_id_matricula, 'pension', v_mes_iter, p_anio,
             v_monto_pension, v_fecha_venc, 'pendiente');
        SET v_mes_iter = v_mes_iter + 1;
    END WHILE;

END$$

-- ------------------------------------------------------------
-- sp_registrar_pago_estudiante
-- Registra un pago a una cuota y actualiza el estado
-- Parámetros:
--   p_id_cuota, p_monto, p_metodo, p_cajero, p_operacion
-- ------------------------------------------------------------
CREATE PROCEDURE sp_registrar_pago_estudiante(
    IN p_id_cuota        INT UNSIGNED,
    IN p_monto_pagado    DECIMAL(8,2),
    IN p_metodo          VARCHAR(20),
    IN p_id_cajero       INT UNSIGNED,
    IN p_num_operacion   VARCHAR(50)
)
BEGIN
    DECLARE v_recibo   VARCHAR(30);
    DECLARE v_total    DECIMAL(8,2);
    DECLARE v_pagado   DECIMAL(8,2);

    -- Generar número de recibo: REC-YYYYMMDD-id_cuota
    SET v_recibo = CONCAT('REC-', DATE_FORMAT(NOW(), '%Y%m%d'), '-',
                          LPAD(p_id_cuota, 6, '0'));

    INSERT INTO pagos_estudiantes
        (id_cuota, recibo_numero, fecha_pago, monto_pagado,
         metodo_pago, numero_operacion, id_usuario_cajero)
    VALUES
        (p_id_cuota, v_recibo, NOW(), p_monto_pagado,
         p_metodo, p_num_operacion, p_id_cajero);

    -- El trigger tr_actualizar_estado_cuota actualizará el estado automáticamente
    SELECT v_recibo AS recibo_generado;
END$$

-- ------------------------------------------------------------
-- sp_registrar_asistencia_qr
-- Registra la entrada o salida a partir del hash del QR
-- ------------------------------------------------------------
CREATE PROCEDURE sp_registrar_asistencia_qr(
    IN p_token_hash  VARCHAR(255),
    IN p_tipo        ENUM('entrada','salida')
)
BEGIN
    DECLARE v_tipo_usr    VARCHAR(20);
    DECLARE v_id_ref      INT UNSIGNED;
    DECLARE v_id_token    INT UNSIGNED;
    DECLARE v_ya_marcado  INT;

    -- Buscar token válido y activo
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
        -- Verificar si ya marcó hoy
        SELECT COUNT(*) INTO v_ya_marcado
        FROM registros_asistencia
        WHERE id_estudiante = v_id_ref AND fecha = CURDATE() AND tipo = p_tipo;

        IF v_ya_marcado > 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Asistencia ya registrada para hoy';
        END IF;

        INSERT INTO registros_asistencia
            (id_estudiante, fecha, tipo, hora_marcacion, estado, id_token_qr)
        VALUES
            (v_id_ref, CURDATE(), p_tipo, NOW(), 'presente', v_id_token);

    ELSEIF v_tipo_usr = 'docente' THEN
        SELECT COUNT(*) INTO v_ya_marcado
        FROM asistencia_docentes
        WHERE id_profesor = v_id_ref AND fecha = CURDATE() AND tipo = p_tipo;

        IF v_ya_marcado > 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Asistencia ya registrada para hoy';
        END IF;

        INSERT INTO asistencia_docentes
            (id_profesor, fecha, tipo, hora_marcacion, estado, id_token_qr)
        VALUES
            (v_id_ref, CURDATE(), p_tipo, NOW(), 'presente', v_id_token);
    END IF;

    SELECT 'OK' AS resultado, v_tipo_usr AS tipo_usuario, v_id_ref AS id_usuario;
END$$

DELIMITER ;

-- ============================================================
-- ============================================================
--  TRIGGERS
-- ============================================================
-- ============================================================

DELIMITER $$

-- ------------------------------------------------------------
-- Trigger: Anular pensiones futuras al retirar/trasladar alumno
-- ------------------------------------------------------------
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

-- ------------------------------------------------------------
-- Trigger: Actualizar estado de cuota al registrar un pago
-- ------------------------------------------------------------
CREATE TRIGGER tr_actualizar_estado_cuota
AFTER INSERT ON pagos_estudiantes
FOR EACH ROW
BEGIN
    DECLARE v_monto_final  DECIMAL(8,2);
    DECLARE v_total_pagado DECIMAL(8,2);

    IF NEW.anulado = 0 THEN
        SELECT monto_final INTO v_monto_final
        FROM   cuotas_estudiante
        WHERE  id = NEW.id_cuota;

        SELECT COALESCE(SUM(monto_pagado), 0) INTO v_total_pagado
        FROM   pagos_estudiantes
        WHERE  id_cuota = NEW.id_cuota AND anulado = 0;

        IF v_total_pagado >= v_monto_final THEN
            UPDATE cuotas_estudiante SET estado = 'pagado'          WHERE id = NEW.id_cuota;
        ELSEIF v_total_pagado > 0 THEN
            UPDATE cuotas_estudiante SET estado = 'pagado_parcial'  WHERE id = NEW.id_cuota;
        END IF;
    END IF;
END$$

-- ------------------------------------------------------------
-- Trigger: Registrar en bitácora cambios de contraseña (reset)
-- (El SP de la aplicación debe llamar a la inserción en bitacora;
--  este trigger cubre actualizaciones directas en usuarios)
-- ------------------------------------------------------------
CREATE TRIGGER tr_log_password_change
AFTER UPDATE ON usuarios
FOR EACH ROW
BEGIN
    IF NEW.password_hash <> OLD.password_hash THEN
        INSERT INTO actividades_recientes
            (id_usuario, tipo, descripcion, entidad, entidad_id)
        VALUES
            (NEW.id, 'seguridad', 'Contraseña actualizada', 'usuarios', NEW.id);
    END IF;
END$$

DELIMITER ;

-- ============================================================
-- ============================================================
--  EVENTS (Requiere: SET GLOBAL event_scheduler = ON;)
-- ============================================================
-- ============================================================

SET GLOBAL event_scheduler = ON;

CREATE EVENT IF NOT EXISTS ev_marcar_cuotas_vencidas
ON SCHEDULE EVERY 1 DAY
STARTS CONCAT(CURDATE(), ' 00:05:00')
COMMENT 'Marca como vencidas las cuotas pendientes cuya fecha de vencimiento ya pasó'
DO
    UPDATE cuotas_estudiante
    SET    estado = 'vencido'
    WHERE  estado IN ('pendiente', 'pagado_parcial')
      AND  fecha_vencimiento < CURDATE();

-- ============================================================
-- ============================================================
--  VIEWS
-- ============================================================
-- ============================================================

-- ------------------------------------------------------------
-- v_historial_escolar
-- Historial completo de matrículas de cada estudiante
-- ------------------------------------------------------------
CREATE OR REPLACE VIEW v_historial_escolar AS
SELECT
    e.id                                              AS id_estudiante,
    e.dni,
    CONCAT(e.nombre, ' ', e.apellido_paterno, ' ', e.apellido_materno) AS nombre_completo,
    m.anio,
    gs.nivel,
    gs.grado,
    gs.seccion,
    m.tipo_ingreso,
    m.estado                                          AS estado_matricula,
    m.fecha_matricula,
    m.fecha_retiro,
    m.colegio_origen,
    m.bimestre_ingreso
FROM matriculas m
JOIN estudiantes e      ON e.id = m.id_estudiante
JOIN grados_secciones gs ON gs.id = m.id_grado_seccion
ORDER BY e.apellido_paterno, e.apellido_materno, m.anio;

-- ------------------------------------------------------------
-- v_cobros_mes_actual
-- Resumen financiero del mes en curso
-- ------------------------------------------------------------
CREATE OR REPLACE VIEW v_cobros_mes_actual AS
SELECT
    gs.nivel,
    gs.grado,
    gs.seccion,
    COUNT(DISTINCT ce.id_matricula)                   AS total_estudiantes,
    SUM(ce.monto_final)                               AS total_esperado,
    SUM(CASE WHEN ce.estado = 'pagado'         THEN ce.monto_final ELSE 0 END) AS total_cobrado,
    SUM(CASE WHEN ce.estado = 'pagado_parcial' THEN ce.monto_final ELSE 0 END) AS total_parcial,
    SUM(CASE WHEN ce.estado IN ('pendiente','vencido') THEN ce.monto_final ELSE 0 END) AS total_pendiente
FROM cuotas_estudiante ce
JOIN matriculas m         ON m.id  = ce.id_matricula
JOIN grados_secciones gs  ON gs.id = m.id_grado_seccion
WHERE ce.tipo_cuota = 'pension'
  AND ce.mes        = MONTH(CURDATE())
  AND ce.anio       = YEAR(CURDATE())
  AND ce.estado    <> 'anulado'
GROUP BY gs.nivel, gs.grado, gs.seccion;

-- ------------------------------------------------------------
-- v_morosos
-- Estudiantes con cuotas vencidas y días de mora
-- ------------------------------------------------------------
CREATE OR REPLACE VIEW v_morosos AS
SELECT
    e.id                                              AS id_estudiante,
    CONCAT(e.apellido_paterno,' ',e.apellido_materno,' ',e.nombre) AS nombre_completo,
    e.dni,
    gs.nivel,
    gs.grado,
    gs.seccion,
    ce.tipo_cuota,
    ce.mes,
    ce.anio,
    ce.monto_final                                    AS deuda_total,
    COALESCE(SUM(pe.monto_pagado), 0)                 AS pagado,
    ce.monto_final - COALESCE(SUM(pe.monto_pagado),0) AS saldo_pendiente,
    DATEDIFF(CURDATE(), ce.fecha_vencimiento)         AS dias_mora,
    ce.fecha_vencimiento
FROM cuotas_estudiante ce
JOIN matriculas m          ON m.id  = ce.id_matricula
JOIN estudiantes e         ON e.id  = m.id_estudiante
JOIN grados_secciones gs   ON gs.id = m.id_grado_seccion
LEFT JOIN pagos_estudiantes pe ON pe.id_cuota = ce.id AND pe.anulado = 0
WHERE ce.estado IN ('vencido','pagado_parcial')
  AND m.estado  = 'activo'
GROUP BY ce.id, e.id, gs.id
HAVING saldo_pendiente > 0
ORDER BY dias_mora DESC, e.apellido_paterno;

-- ------------------------------------------------------------
-- v_boleta_notas
-- Vista para generar boleta de notas por estudiante y bimestre
-- ------------------------------------------------------------
CREATE OR REPLACE VIEW v_boleta_notas AS
SELECT
    m.anio,
    m.id                                                              AS id_matricula,
    e.id                                                              AS id_estudiante,
    e.dni,
    e.codigo_siagie,
    CONCAT(e.apellido_paterno,' ',e.apellido_materno,' ',e.nombre)    AS nombre_completo,
    gs.nivel,
    gs.grado,
    gs.seccion,
    ac.codigo_siagie                                                  AS cod_area,
    ac.nombre                                                         AS area,
    cap.codigo                                                        AS cod_capacidad,
    cap.nombre                                                        AS capacidad,
    cal.bimestre,
    cal.nota,
    cal.conclusion_desc
FROM calificaciones cal
JOIN capacidades_area cap    ON cap.id = cal.id_capacidad
JOIN areas_curriculares ac   ON ac.id  = cap.id_area
JOIN matriculas m            ON m.id   = cal.id_matricula
JOIN estudiantes e           ON e.id   = m.id_estudiante
JOIN grados_secciones gs     ON gs.id  = m.id_grado_seccion
ORDER BY e.apellido_paterno, ac.orden_display, cap.orden, cal.bimestre;

-- ------------------------------------------------------------
-- v_dashboard_kpi
-- KPIs principales para el dashboard del admin
-- ------------------------------------------------------------
CREATE OR REPLACE VIEW v_dashboard_kpi AS
SELECT
    (SELECT COUNT(*) FROM matriculas WHERE anio = YEAR(CURDATE()) AND estado = 'activo')
        AS estudiantes_activos,
    (SELECT COUNT(*) FROM profesores WHERE activo = 1)
        AS docentes_activos,
    (SELECT COUNT(DISTINCT id_estudiante)
     FROM   registros_asistencia
     WHERE  fecha = CURDATE() AND tipo = 'entrada' AND estado = 'presente')
        AS presentes_hoy,
    (SELECT COUNT(DISTINCT id_estudiante)
     FROM   registros_asistencia
     WHERE  fecha = CURDATE() AND tipo = 'entrada' AND estado = 'tardanza')
        AS tardanzas_hoy,
    (SELECT COALESCE(SUM(monto_pagado), 0)
     FROM   pagos_estudiantes pe
     JOIN   cuotas_estudiante ce ON ce.id = pe.id_cuota
     WHERE  MONTH(pe.fecha_pago) = MONTH(CURDATE())
       AND  YEAR(pe.fecha_pago)  = YEAR(CURDATE())
       AND  pe.anulado = 0)
        AS ingresos_mes_actual,
    (SELECT COUNT(*)
     FROM   cuotas_estudiante ce
     JOIN   matriculas m ON m.id = ce.id_matricula
     WHERE  ce.estado IN ('vencido') AND m.estado = 'activo')
        AS cuotas_vencidas,
    (SELECT COUNT(*)
     FROM   matriculas
     WHERE  anio = YEAR(CURDATE()) AND tipo_ingreso IN ('nuevo','traslado_entrada'))
        AS ingresos_nuevos_anio;

-- ============================================================
-- ============================================================
--  DATOS SEMILLA (SEED DATA)
-- ============================================================
-- ============================================================

-- ============================================================
-- Seed: Configuración año escolar 2026
-- ============================================================
INSERT INTO anio_escolar_config (
    anio,
    monto_cuota_ingreso_primaria,   monto_matricula_primaria,   monto_pension_primaria,
    monto_cuota_ingreso_secundaria, monto_matricula_secundaria, monto_pension_secundaria,
    dias_mora, porcentaje_mora,
    fecha_inicio_anio, fecha_fin_anio, activo
) VALUES (
    2026,
    100.00, 150.00, 200.00,   -- primaria
    120.00, 180.00, 250.00,   -- secundaria
    5, 2.00,
    '2026-03-10', '2026-12-19', 1
);

-- ============================================================
-- Seed: Áreas curriculares SIAGIE / CNEB
-- (Basado en el Excel NOTAS_2DO_-_3er_BIM.xlsx del colegio)
-- ============================================================
INSERT INTO areas_curriculares (codigo_siagie, nombre, nivel, orden_display) VALUES
('0001', 'Arte y Cultura',              'ambos', 1),
('0002', 'Castellano Segunda Lengua',   'ambos', 2),
('0004', 'Ciencia y Tecnología',        'ambos', 3),
('0006', 'Desempeño en Entornos TIC',   'ambos', 4),
('0007', 'Gestión Autónoma del Aprendizaje', 'ambos', 5),
('0010', 'Desarrollo Personal, Ciudadanía y Cívica', 'ambos', 6),
('014',  'Ciencias Sociales',           'secundaria', 7),
('017',  'Comunicación',                'ambos', 8),
('031',  'Educación Física',            'ambos', 9),
('032',  'Educación para el Trabajo',   'secundaria', 10),
('035',  'Educación Religiosa',         'ambos', 11),
('057',  'Inglés',                      'ambos', 12),
('063',  'Matemática',                  'ambos', 13);

-- ============================================================
-- Seed: Capacidades por área
-- (Según registro de notas SIAGIE del colegio)
-- ============================================================

-- Arte y Cultura (2 capacidades)
SET @id_arte = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0001');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_arte, 'C1', 'Aprecia de manera crítica manifestaciones artístico-culturales', 1),
(@id_arte, 'C2', 'Crea proyectos desde los lenguajes artísticos', 2);

-- Castellano Segunda Lengua (3 capacidades)
SET @id_cast = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0002');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_cast, 'C1', 'Se comunica oralmente en Castellano como segunda lengua', 1),
(@id_cast, 'C2', 'Lee diversos tipos de textos escritos en Castellano como segunda lengua', 2),
(@id_cast, 'C3', 'Escribe diversos tipos de textos en Castellano como segunda lengua', 3);

-- Ciencia y Tecnología (3 capacidades)
SET @id_cyt = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0004');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_cyt, 'C1', 'Indaga mediante métodos científicos para construir conocimientos', 1),
(@id_cyt, 'C2', 'Explica el mundo físico basándose en conocimientos sobre los seres vivos, materia y energía', 2),
(@id_cyt, 'C3', 'Diseña y construye soluciones tecnológicas para resolver problemas de su entorno', 3);

-- Desempeño en Entornos TIC (1 capacidad)
SET @id_tic = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0006');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_tic, 'C1', 'Se desenvuelve en entornos virtuales generados por las TIC', 1);

-- Gestión Autónoma del Aprendizaje (1 capacidad)
SET @id_gaa = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0007');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_gaa, 'C1', 'Gestiona su aprendizaje de manera autónoma', 1);

-- Desarrollo Personal, Ciudadanía y Cívica (2 capacidades)
SET @id_dpcc = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '0010');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_dpcc, 'C1', 'Construye su identidad', 1),
(@id_dpcc, 'C2', 'Convive y participa democráticamente en la búsqueda del bien común', 2);

-- Ciencias Sociales (2 capacidades)
SET @id_cs = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '014');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_cs, 'C1', 'Construye interpretaciones históricas', 1),
(@id_cs, 'C2', 'Gestiona responsablemente el espacio y el ambiente', 2);

-- Comunicación (3 capacidades)
SET @id_com = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '017');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_com, 'C1', 'Se comunica oralmente en su lengua materna', 1),
(@id_com, 'C2', 'Lee diversos tipos de textos escritos en su lengua materna', 2),
(@id_com, 'C3', 'Escribe diversos tipos de textos en su lengua materna', 3);

-- Educación Física (2 capacidades)
SET @id_ef = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '031');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_ef, 'C1', 'Se desenvuelve de manera autónoma a través de su motricidad', 1),
(@id_ef, 'C2', 'Asume una vida saludable', 2);

-- Educación para el Trabajo (2 capacidades)
SET @id_ept = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '032');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_ept, 'C1', 'Gestiona proyectos de emprendimiento económico o social', 1),
(@id_ept, 'C2', 'Aplica habilidades técnicas', 2);

-- Educación Religiosa (2 capacidades)
SET @id_er = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '035');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_er, 'C1', 'Construye su identidad como persona humana, amada por Dios, digna, libre y trascendente', 1),
(@id_er, 'C2', 'Asume la experiencia del encuentro personal y comunitario con Dios en su proyecto de vida', 2);

-- Inglés (3 capacidades)
SET @id_ing = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '057');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_ing, 'C1', 'Se comunica oralmente en inglés como lengua extranjera', 1),
(@id_ing, 'C2', 'Lee diversos tipos de textos en inglés como lengua extranjera', 2),
(@id_ing, 'C3', 'Escribe diversos tipos de textos en inglés como lengua extranjera', 3);

-- Matemática (4 capacidades)
SET @id_mat = (SELECT id FROM areas_curriculares WHERE codigo_siagie = '063');
INSERT INTO capacidades_area (id_area, codigo, nombre, orden) VALUES
(@id_mat, 'C1', 'Resuelve problemas de cantidad', 1),
(@id_mat, 'C2', 'Resuelve problemas de regularidad, equivalencia y cambio', 2),
(@id_mat, 'C3', 'Resuelve problemas de forma, movimiento y localización', 3),
(@id_mat, 'C4', 'Resuelve problemas de gestión de datos e incertidumbre', 4);

-- ============================================================
-- Seed: Grados y secciones (Primaria 1-6, Secundaria 1-5)
-- ============================================================
INSERT INTO grados_secciones (nivel, grado, seccion, turno) VALUES
-- Primaria
('primaria', 1, 'A', 'mañana'),
('primaria', 2, 'A', 'mañana'),
('primaria', 3, 'A', 'mañana'),
('primaria', 4, 'A', 'mañana'),
('primaria', 5, 'A', 'mañana'),
('primaria', 6, 'A', 'mañana'),
-- Secundaria
('secundaria', 1, 'A', 'mañana'),
('secundaria', 2, 'A', 'mañana'),
('secundaria', 3, 'A', 'mañana'),
('secundaria', 4, 'A', 'mañana'),
('secundaria', 5, 'A', 'mañana');

-- ============================================================
-- Seed: Usuario admin por defecto
-- password: Admin@2026! (bcrypt hash — DEBE CAMBIARSE en producción)
-- ============================================================
INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol, activo) VALUES
('Administrador', 'Sistema Seruna', 'admin@seruna.edu.pe',
 '$2b$12$placeholder_hash_change_in_production',
 'admin', 1);

-- ============================================================
-- ============================================================
--  RE-ACTIVAR RESTRICCIONES
-- ============================================================
-- ============================================================
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- FIN DEL SCRIPT  —  seruna_db_v3_nueva.sql
-- Versión: 3.0.0  |  2025
-- Colegio Particular Excelencia Seruna S.R.L. — Sede Juliaca
-- ============================================================

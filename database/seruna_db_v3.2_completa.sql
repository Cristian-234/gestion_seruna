-- ================================================================
--  SERUNA DB v3.2  —  Colegio Particular Excelencia Seruna S.R.L.
--  Sede Juliaca  |  Niveles: Inicial (futuro), Primaria y Secundaria
--  Motor: MySQL 8.0  |  Charset: utf8mb4_unicode_ci
--
--  ADVERTENCIA DE PRODUCCIÓN:
--    Este archivo es el script de INSTALACIÓN INICIAL limpia.
--    NO ejecutar en producción si la BD ya contiene datos reales
--    (ejecutaría DROP DATABASE). Usar migraciones ALTER TABLE.
--
--  CHANGELOG v3.2 (sobre v3.1):
--    + Unifica asignaciones_area dentro de cursos (1 área SIAGIE = 1 curso)
--    + Soporte futuro para nivel 'inicial' en grados, áreas y config anual
--    + sp_generar_cuotas_matricula idempotente (UNIQUE uk_cuota_unica + mes_key)
--    + sp_registrar_pago_estudiante transaccional (FOR UPDATE, valida saldo y
--      genera recibo_numero único vía LAST_INSERT_ID)
--    + Trigger tr_recalcular_cuota_al_anular (recalcula estado si se anula pago)
--    + Separación de estado de pago vs es_vencida en cuotas_estudiante
--    + Corrección tr_anular_cuotas_al_retirar (filtra anio y mes correctamente)
--    + sp_procesar_cuotas_vencidas consolida 1 notificación diaria por usuario
--    + Coherencia soft delete (deleted_at + activo = 0)
--    + CHECKs de dominio (capacidad_max > 0, grados por nivel, descuentos, fechas)
--    + Vista v_cobros_mes_actual corregida (suma abonos reales de pagos)
--    + Limpieza de índices redundantes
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
-- 2. CONFIGURACIÓN INSTITUCIONAL
-- ================================================================
CREATE TABLE configuracion_colegio (
    id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    razon_social            VARCHAR(200) NOT NULL,
    ruc                     VARCHAR(11)  NOT NULL,
    codigo_modular          VARCHAR(15)  NULL COMMENT 'Código modular MINEDU',
    ugel                    VARCHAR(100) NULL COMMENT 'UGEL a la que pertenece',
    dre                     VARCHAR(100) NULL COMMENT 'Dirección Regional de Educación',
    nivel_educativo         VARCHAR(150) NOT NULL DEFAULT 'Educación Básica Regular - Inicial, Primaria y Secundaria',
    direccion               VARCHAR(300) NOT NULL,
    distrito                VARCHAR(100) NULL,
    provincia               VARCHAR(100) NULL,
    departamento            VARCHAR(100) NULL DEFAULT 'Puno',
    telefono                VARCHAR(20)  NULL,
    email                   VARCHAR(150) NULL,
    sitio_web               VARCHAR(200) NULL,
    logo_url                VARCHAR(500) NULL COMMENT 'URL del logo en almacenamiento externo',
    nombre_director         VARCHAR(200) NULL,
    dni_director            VARCHAR(12)  NULL,
    firma_director_url      VARCHAR(500) NULL COMMENT 'URL de imagen de firma',
    sello_url               VARCHAR(500) NULL COMMENT 'URL de imagen del sello institucional',
    resolucion_autorizacion VARCHAR(100) NULL COMMENT 'N° resolución de autorización MINEDU',
    updated_at              TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='Datos institucionales del colegio para documentos y PDFs';

-- ================================================================
-- 3. CONFIGURACIÓN ANUAL ESCOLAR
--    Incluye nivel 'inicial' para futuras implementaciones.
--    Regla legal: matrícula <= pensión (D.S. N.° 004-98-ED)
-- ================================================================
CREATE TABLE anio_escolar_config (
    id                             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    anio                           YEAR        NOT NULL UNIQUE,
    -- Nivel Inicial (futuro)
    monto_cuota_ingreso_inicial    DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_matricula_inicial        DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_pension_inicial          DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    -- Nivel Primaria
    monto_cuota_ingreso_primaria   DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_matricula_primaria       DECIMAL(8,2) NOT NULL,
    monto_pension_primaria         DECIMAL(8,2) NOT NULL,
    -- Nivel Secundaria
    monto_cuota_ingreso_secundaria DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_matricula_secundaria     DECIMAL(8,2) NOT NULL,
    monto_pension_secundaria       DECIMAL(8,2) NOT NULL,
    -- Mora y periodo lectivo
    dias_mora                      TINYINT UNSIGNED NOT NULL DEFAULT 5,
    porcentaje_mora                DECIMAL(5,2)     NOT NULL DEFAULT 0.00,
    fecha_inicio_anio              DATE NOT NULL,
    fecha_fin_anio                 DATE NOT NULL,
    activo                         TINYINT(1) NOT NULL DEFAULT 0,
    created_at                     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at                     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_matricula_inicial    CHECK (monto_matricula_inicial    <= monto_pension_inicial),
    CONSTRAINT chk_matricula_primaria   CHECK (monto_matricula_primaria   <= monto_pension_primaria),
    CONSTRAINT chk_matricula_secundaria CHECK (monto_matricula_secundaria <= monto_pension_secundaria),
    CONSTRAINT chk_fechas_anio          CHECK (fecha_fin_anio >= fecha_inicio_anio)
) ENGINE=InnoDB COMMENT='Configuración económica anual del colegio';

-- ================================================================
-- 4. USUARIOS  (Soft delete: deleted_at + activo)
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
    deleted_at    DATETIME      NULL COMMENT 'Soft delete — NULL = no eliminado',
    INDEX idx_rol            (rol),
    INDEX idx_activo_deleted (activo, deleted_at)
) ENGINE=InnoDB COMMENT='Tabla central de autenticación y roles';

-- ================================================================
-- 5. ESTUDIANTES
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
    INDEX idx_est_deleted (deleted_at)
) ENGINE=InnoDB COMMENT='Perfil legal y académico del estudiante';

-- ================================================================
-- 6. PROFESORES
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
    INDEX idx_prof_activo_deleted (activo, deleted_at)
) ENGINE=InnoDB COMMENT='Perfil del docente';

-- ================================================================
-- 7. APODERADOS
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
    nivel           ENUM('inicial','primaria','secundaria','ambos','todos') NOT NULL DEFAULT 'ambos'
                    COMMENT 'ambos = primaria+secundaria; todos = inicial+primaria+secundaria',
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
-- 11. GRADOS Y SECCIONES
--     Solo 1 turno; incluye nivel 'inicial' para futuro (3, 4, 5 años).
-- ================================================================
CREATE TABLE grados_secciones (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nivel          ENUM('inicial','primaria','secundaria') NOT NULL,
    grado          TINYINT UNSIGNED NOT NULL COMMENT 'Inicial: 3-5 años; Primaria: 1-6; Secundaria: 1-5',
    seccion        CHAR(2) NOT NULL DEFAULT 'A',
    turno          ENUM('mañana','tarde','noche') NOT NULL DEFAULT 'mañana',
    capacidad_max  TINYINT UNSIGNED NOT NULL DEFAULT 30 COMMENT 'Aforo máximo autorizado (> 0)',
    activo         TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uk_nivel_grado_sec (nivel, grado, seccion),
    CONSTRAINT chk_capacidad_max CHECK (capacidad_max > 0),
    CONSTRAINT chk_grado_por_nivel CHECK (
        (nivel = 'inicial'    AND grado BETWEEN 3 AND 5) OR
        (nivel = 'primaria'   AND grado BETWEEN 1 AND 6) OR
        (nivel = 'secundaria' AND grado BETWEEN 1 AND 5)
    )
) ENGINE=InnoDB COMMENT='Grados y secciones del colegio con aforo máximo';

-- ================================================================
-- 12. CURSOS  (Unificada: Asignación Área SIAGIE + Aula Virtual LMS)
--     Regla: 1 área SIAGIE = 1 curso (sin subcursos).
-- ================================================================
CREATE TABLE cursos (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_area          INT UNSIGNED NOT NULL COMMENT 'Área curricular SIAGIE asociada',
    id_grado_seccion INT UNSIGNED NOT NULL,
    anio             YEAR        NOT NULL,
    id_profesor      INT UNSIGNED NULL COMMENT 'Docente titular asignado al curso',
    nombre           VARCHAR(150) NOT NULL COMMENT 'Ej: Matemática - 3° Primaria A',
    descripcion      TEXT         NULL,
    activo           TINYINT(1)  NOT NULL DEFAULT 1,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_curso_area_grado_anio (id_area, id_grado_seccion, anio),
    CONSTRAINT fk_cur_area  FOREIGN KEY (id_area)          REFERENCES areas_curriculares(id) ON DELETE RESTRICT,
    CONSTRAINT fk_cur_grado FOREIGN KEY (id_grado_seccion) REFERENCES grados_secciones(id)   ON DELETE RESTRICT,
    CONSTRAINT fk_cur_prof  FOREIGN KEY (id_profesor)      REFERENCES profesores(id)         ON DELETE SET NULL,
    INDEX idx_curso_prof_anio (id_profesor, anio)
) ENGINE=InnoDB COMMENT='Cursos oficiales (1 área SIAGIE = 1 curso por grado/sección y año) + aula LMS';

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
    CONSTRAINT chk_bimestre_ing  CHECK (bimestre_ingreso IS NULL OR bimestre_ingreso BETWEEN 1 AND 4),
    CONSTRAINT chk_mes_cobro     CHECK (mes_inicio_cobro IS NULL OR mes_inicio_cobro BETWEEN 1 AND 12),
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
    INDEX idx_cal_mat_bim (id_matricula, bimestre)
) ENGINE=InnoDB COMMENT='Calificaciones por capacidad, bimestre y estudiante (escala CNEB)';

-- ================================================================
-- 15. HISTORIAL DE CALIFICACIONES
-- ================================================================
CREATE TABLE historial_calificaciones (
    id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_calificacion  INT UNSIGNED NOT NULL,
    nota_anterior    ENUM('C','B','A','AD') NULL,
    nota_nueva       ENUM('C','B','A','AD') NULL,
    conclusion_ant   TEXT         NULL,
    conclusion_nueva TEXT         NULL,
    id_docente       INT UNSIGNED NULL,
    motivo_cambio    VARCHAR(300) NULL,
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_hcal_calif (id_calificacion),
    INDEX idx_hcal_fecha (created_at),
    CONSTRAINT fk_hcal_cal FOREIGN KEY (id_calificacion) REFERENCES calificaciones(id) ON DELETE CASCADE,
    CONSTRAINT fk_hcal_doc FOREIGN KEY (id_docente)       REFERENCES profesores(id)    ON DELETE SET NULL
) ENGINE=InnoDB COMMENT='Historial de modificaciones de calificaciones (auditoría)';

-- ================================================================
-- 16. CUOTAS DEL ESTUDIANTE
--     Separa estado de pago ('pendiente','pagado_parcial','pagado','anulado')
--     del flag booleano es_vencida.
--     Incluye mes_key + uk_cuota_unica para idempotencia.
-- ================================================================
CREATE TABLE cuotas_estudiante (
    id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_matricula      INT UNSIGNED NOT NULL,
    tipo_cuota        ENUM('cuota_ingreso','matricula','pension') NOT NULL,
    mes               TINYINT UNSIGNED NULL,
    mes_key           TINYINT UNSIGNED GENERATED ALWAYS AS (COALESCE(mes, 0)) STORED,
    anio              YEAR        NOT NULL,
    monto_original    DECIMAL(8,2) NOT NULL,
    descuento         DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    recargo_mora      DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    monto_final       DECIMAL(8,2) GENERATED ALWAYS AS (monto_original - descuento + recargo_mora) STORED,
    fecha_vencimiento DATE        NOT NULL,
    estado            ENUM('pendiente','pagado_parcial','pagado','anulado') NOT NULL DEFAULT 'pendiente',
    es_vencida        TINYINT(1)  NOT NULL DEFAULT 0 COMMENT '1 = cuota vencida sin pagar totalmente',
    observacion       VARCHAR(300) NULL,
    created_at        TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_cuota_unica (id_matricula, tipo_cuota, anio, mes_key),
    CONSTRAINT fk_cuota_matricula FOREIGN KEY (id_matricula) REFERENCES matriculas(id) ON DELETE RESTRICT,
    CONSTRAINT chk_cuota_mes       CHECK (mes IS NULL OR mes BETWEEN 1 AND 12),
    CONSTRAINT chk_cuota_montos    CHECK (monto_original >= 0 AND descuento >= 0 AND recargo_mora >= 0 AND descuento <= monto_original),
    INDEX idx_cuota_mes_anio      (anio, mes),
    INDEX idx_cuota_vencim        (fecha_vencimiento),
    INDEX idx_cuota_est_venc      (estado, es_vencida, fecha_vencimiento)
) ENGINE=InnoDB COMMENT='Cuotas individuales (ingreso/matrícula/pensión) por estudiante';

-- ================================================================
-- 17. HISTORIAL DE CUOTAS
-- ================================================================
CREATE TABLE historial_cuotas (
    id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_cuota         INT UNSIGNED NOT NULL,
    campo_modificado VARCHAR(60)  NOT NULL,
    valor_anterior   VARCHAR(200) NULL,
    valor_nuevo      VARCHAR(200) NULL,
    motivo           VARCHAR(300) NULL,
    id_usuario       INT UNSIGNED NULL,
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
    id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_cuota          INT UNSIGNED NOT NULL,
    recibo_numero     VARCHAR(45)  NOT NULL UNIQUE,
    fecha_pago        DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    monto_pagado      DECIMAL(8,2) NOT NULL,
    metodo_pago       ENUM('efectivo','transferencia','yape','plin','otro') NOT NULL DEFAULT 'efectivo',
    numero_operacion  VARCHAR(50)  NULL,
    id_usuario_cajero INT UNSIGNED NULL,
    observacion       VARCHAR(300) NULL,
    anulado           TINYINT(1)  NOT NULL DEFAULT 0,
    motivo_anulacion  VARCHAR(300) NULL,
    created_at        TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pago_cuota  FOREIGN KEY (id_cuota)          REFERENCES cuotas_estudiante(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pago_cajero FOREIGN KEY (id_usuario_cajero) REFERENCES usuarios(id)          ON DELETE SET NULL,
    CONSTRAINT chk_monto_pago CHECK (monto_pagado > 0),
    INDEX idx_pago_fecha       (fecha_pago),
    INDEX idx_pago_cuota_fecha (id_cuota, fecha_pago)
) ENGINE=InnoDB COMMENT='Pagos realizados contra cuotas de estudiantes';

-- ================================================================
-- 19. AUDITORÍA FINANCIERA
-- ================================================================
CREATE TABLE auditoria_financiera (
    id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tabla_afectada    VARCHAR(60)  NOT NULL,
    accion            ENUM('INSERT','UPDATE','DELETE') NOT NULL,
    id_registro       BIGINT UNSIGNED NOT NULL,
    valor_anterior    JSON         NULL,
    valor_nuevo       JSON         NULL,
    id_usuario        INT UNSIGNED NULL,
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
        (tipo_contrato = 'sueldo_fijo' AND sueldo_mensual IS NOT NULL AND sueldo_mensual >= 0) OR
        (tipo_contrato = 'por_horas'   AND tarifa_hora    IS NOT NULL AND tarifa_hora    >= 0)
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
    CONSTRAINT chk_mes_horas CHECK (mes BETWEEN 1 AND 12),
    CONSTRAINT chk_horas_pos CHECK (horas_trabajadas >= 0)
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
    CONSTRAINT chk_mes_pdo     CHECK (mes BETWEEN 1 AND 12),
    CONSTRAINT chk_pdo_montos  CHECK (monto_base >= 0 AND descuentos >= 0 AND bonificaciones >= 0)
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
    INDEX idx_token_ref (tipo_usuario, id_ref)
) ENGINE=InnoDB COMMENT='Tokens QR para control de asistencia';

-- ================================================================
-- 24. REGISTROS DE ASISTENCIA ESTUDIANTES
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
    CONSTRAINT fk_asist_est    FOREIGN KEY (id_estudiante)      REFERENCES estudiantes(id)      ON DELETE CASCADE,
    CONSTRAINT fk_asist_grado  FOREIGN KEY (id_grado_seccion)   REFERENCES grados_secciones(id) ON DELETE SET NULL,
    CONSTRAINT fk_asist_token  FOREIGN KEY (id_token_qr)        REFERENCES tokens_qr(id)        ON DELETE SET NULL,
    CONSTRAINT fk_asist_manual FOREIGN KEY (id_registro_manual) REFERENCES usuarios(id)         ON DELETE SET NULL,
    INDEX idx_asist_estado    (estado),
    INDEX idx_asist_fecha_est (fecha, id_estudiante)
) ENGINE=InnoDB COMMENT='Asistencia diaria de estudiantes (entrada/salida/clase)';

-- ================================================================
-- 25. ASISTENCIA DOCENTES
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
    CONSTRAINT fk_adoc_prof   FOREIGN KEY (id_profesor)        REFERENCES profesores(id) ON DELETE CASCADE,
    CONSTRAINT fk_adoc_token  FOREIGN KEY (id_token_qr)        REFERENCES tokens_qr(id)  ON DELETE SET NULL,
    CONSTRAINT fk_adoc_manual FOREIGN KEY (id_registro_manual) REFERENCES usuarios(id)   ON DELETE SET NULL,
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
-- 27. DOCUMENTOS DEL ESTUDIANTE  (Expediente digital)
-- ================================================================
CREATE TABLE documentos_estudiante (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_estudiante   INT UNSIGNED NOT NULL,
    tipo            ENUM('dni','partida_nacimiento','certificado_estudios',
                         'constancia_traslado','ficha_matricula','foto_carnet',
                         'informe_medico','autorizacion_apoderado','otros') NOT NULL,
    nombre_archivo  VARCHAR(200) NOT NULL,
    url_archivo     VARCHAR(500) NOT NULL COMMENT 'URL en almacenamiento externo (S3/MinIO/R2/Cloudinary)',
    anio_escolar    YEAR         NULL,
    fecha_subida    DATETIME    DEFAULT CURRENT_TIMESTAMP,
    id_subido_por   INT UNSIGNED NULL,
    observacion     VARCHAR(300) NULL,
    CONSTRAINT fk_doce_est FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id) ON DELETE CASCADE,
    CONSTRAINT fk_doce_usr FOREIGN KEY (id_subido_por) REFERENCES usuarios(id)    ON DELETE SET NULL,
    INDEX idx_doce_est  (id_estudiante),
    INDEX idx_doce_tipo (tipo)
) ENGINE=InnoDB COMMENT='Expediente digital: documentos recibidos/escaneados del estudiante';

-- ================================================================
-- 28. INCIDENCIAS DISCIPLINARIAS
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
    medida_tomada        TEXT        NULL,
    id_docente           INT UNSIGNED NULL,
    notificado_apoderado TINYINT(1)  NOT NULL DEFAULT 0,
    fecha_notif_apo      DATETIME    NULL,
    observacion_seguim   TEXT        NULL,
    created_at           TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_inc_mat FOREIGN KEY (id_matricula) REFERENCES matriculas(id)  ON DELETE CASCADE,
    CONSTRAINT fk_inc_doc FOREIGN KEY (id_docente)   REFERENCES profesores(id)  ON DELETE SET NULL,
    INDEX idx_inc_mat      (id_matricula),
    INDEX idx_inc_gravedad (nivel_gravedad),
    INDEX idx_inc_fecha    (fecha_incidencia)
) ENGINE=InnoDB COMMENT='Libro de incidencias disciplinarias digital';

-- ================================================================
-- 29. NOTIFICACIONES
-- ================================================================
CREATE TABLE notificaciones (
    id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario      INT UNSIGNED NOT NULL,
    tipo            ENUM('pago_vencido','nota_publicada','comunicado',
                         'asistencia_ausente','incidencia','recordatorio',
                         'matricula_pendiente','otro') NOT NULL,
    titulo          VARCHAR(200) NOT NULL,
    mensaje         TEXT        NOT NULL,
    url_accion      VARCHAR(300) NULL,
    leida           TINYINT(1)  NOT NULL DEFAULT 0,
    fecha_lectura   DATETIME    NULL,
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notif_usr FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_notif_usr_leida (id_usuario, leida),
    INDEX idx_notif_fecha     (created_at)
) ENGINE=InnoDB COMMENT='Notificaciones del sistema para apoderados, docentes y admin';

-- ================================================================
-- 30. ESTUDIANTES_CURSOS  (LMS — opcional/talleres o sync desde matrícula)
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
-- 31. TAREAS  (LMS)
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
-- 32. ENTREGAS  (LMS)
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
-- 33. COMUNICADOS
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
-- 34. EVENTOS ESCOLARES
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
-- 35. SOLICITUDES LICENCIA ESTUDIANTES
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
-- 36. PERMISOS RBAC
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
-- 37. AVISOS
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
-- 38. ANUNCIOS DE CURSOS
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
-- 39. RECORDATORIOS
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
-- 40. ACTIVIDADES RECIENTES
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
-- 41. BITÁCORA DE USUARIOS  (gestión admin de cuentas)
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
-- 42. DOCUMENTOS GENERADOS  (historial de PDF/Excel del sistema)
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
-- 43. OBSERVACIONES Y RETROALIMENTACIÓN A ESTUDIANTES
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
    CONSTRAINT fk_obs_mat     FOREIGN KEY (id_matricula) REFERENCES matriculas(id) ON DELETE CASCADE,
    CONSTRAINT fk_obs_docente FOREIGN KEY (id_docente)   REFERENCES profesores(id) ON DELETE SET NULL,
    CONSTRAINT chk_obs_bim    CHECK (bimestre IS NULL OR bimestre BETWEEN 1 AND 4),
    INDEX idx_obs_bim (bimestre)
) ENGINE=InnoDB COMMENT='Observaciones y retroalimentación docente hacia el estudiante/apoderado';

-- ================================================================
-- ================================================================
--  STORED PROCEDURES
-- ================================================================
-- ================================================================

DELIMITER $$

-- ----------------------------------------------------------------
-- 1. sp_generar_cuotas_matricula (IDEMPOTENTE)
--    Valida que la matrícula exista, que p_anio coincida y que
--    mes_inicio esté en 1..12. Usa INSERT IGNORE + uk_cuota_unica.
-- ----------------------------------------------------------------
CREATE PROCEDURE sp_generar_cuotas_matricula(
    IN p_id_matricula INT UNSIGNED,
    IN p_anio         YEAR
)
BEGIN
    DECLARE v_anio_mat        YEAR;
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

    SELECT  m.anio,
            m.tipo_ingreso,
            m.cuota_ingreso_aplicada,
            COALESCE(m.mes_inicio_cobro, 3),
            m.id_grado_seccion
    INTO    v_anio_mat, v_tipo_ingreso, v_cuota_ing_aplic, v_mes_inicio, v_id_gs
    FROM    matriculas m
    WHERE   m.id = p_id_matricula;

    IF v_anio_mat IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Matrícula no encontrada';
    END IF;

    IF v_anio_mat <> p_anio THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El año indicado no coincide con la matrícula';
    END IF;

    IF v_mes_inicio < 1 OR v_mes_inicio > 12 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'mes_inicio_cobro debe estar entre 1 y 12';
    END IF;

    SELECT nivel INTO v_nivel FROM grados_secciones WHERE id = v_id_gs;

    IF v_nivel = 'inicial' THEN
        SELECT monto_cuota_ingreso_inicial,
               monto_matricula_inicial,
               monto_pension_inicial
        INTO   v_monto_cuota_ing, v_monto_matricula, v_monto_pension
        FROM   anio_escolar_config
        WHERE  anio = p_anio;
    ELSEIF v_nivel = 'primaria' THEN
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

    IF v_monto_matricula IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No existe configuración económica para ese año escolar';
    END IF;

    -- 1. Cuota de ingreso (solo alumnos nuevos con flag activado)
    IF v_tipo_ingreso = 'nuevo' AND v_cuota_ing_aplic = 1 THEN
        INSERT INTO cuotas_estudiante
            (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento, estado)
        VALUES
            (p_id_matricula, 'cuota_ingreso', NULL, p_anio,
             v_monto_cuota_ing, CURDATE(), 'pendiente')
        ON DUPLICATE KEY UPDATE id = id;
    END IF;

    -- 2. Matrícula
    SET v_fecha_venc = DATE(CONCAT(p_anio, '-01-31'));
    INSERT INTO cuotas_estudiante
        (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento, estado)
    VALUES
        (p_id_matricula, 'matricula', NULL, p_anio,
         v_monto_matricula, v_fecha_venc, 'pendiente')
    ON DUPLICATE KEY UPDATE id = id;

    -- 3. Pensiones mensuales desde mes_inicio hasta diciembre
    SET v_mes_iter = v_mes_inicio;
    WHILE v_mes_iter <= 12 DO
        SET v_fecha_venc = DATE(CONCAT(p_anio, '-', LPAD(v_mes_iter, 2, '0'), '-10'));
        INSERT INTO cuotas_estudiante
            (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento, estado)
        VALUES
            (p_id_matricula, 'pension', v_mes_iter, p_anio,
             v_monto_pension, v_fecha_venc, 'pendiente')
        ON DUPLICATE KEY UPDATE id = id;
        SET v_mes_iter = v_mes_iter + 1;
    END WHILE;

END$$

-- ----------------------------------------------------------------
-- 2. sp_registrar_pago_estudiante (TRANSACCIONAL Y VALIDADO)
--    Bloquea la cuota (FOR UPDATE), valida estado y saldo,
--    y genera recibo único usando LAST_INSERT_ID().
-- ----------------------------------------------------------------
CREATE PROCEDURE sp_registrar_pago_estudiante(
    IN p_id_cuota      INT UNSIGNED,
    IN p_monto_pagado  DECIMAL(8,2),
    IN p_metodo        VARCHAR(20),
    IN p_id_cajero     INT UNSIGNED,
    IN p_num_operacion VARCHAR(50)
)
BEGIN
    DECLARE v_estado_cuota  VARCHAR(20);
    DECLARE v_monto_final   DECIMAL(8,2);
    DECLARE v_total_pagado  DECIMAL(8,2);
    DECLARE v_saldo         DECIMAL(8,2);
    DECLARE v_id_pago       INT UNSIGNED;
    DECLARE v_recibo        VARCHAR(30);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    IF p_monto_pagado IS NULL OR p_monto_pagado <= 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El monto del pago debe ser mayor a cero';
    END IF;

    START TRANSACTION;

    SELECT estado, monto_final
    INTO   v_estado_cuota, v_monto_final
    FROM   cuotas_estudiante
    WHERE  id = p_id_cuota
    FOR UPDATE;

    IF v_estado_cuota IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La cuota no existe';
    END IF;

    IF v_estado_cuota IN ('anulado', 'pagado') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La cuota ya está pagada o anulada';
    END IF;

    SELECT COALESCE(SUM(monto_pagado), 0.00)
    INTO   v_total_pagado
    FROM   pagos_estudiantes
    WHERE  id_cuota = p_id_cuota AND anulado = 0;

    SET v_saldo = v_monto_final - v_total_pagado;

    IF p_monto_pagado > v_saldo THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El monto excede el saldo pendiente de la cuota';
    END IF;

    -- Insertar con valor temporal único y luego asignar correlativo basado en ID
    INSERT INTO pagos_estudiantes
        (id_cuota, recibo_numero, fecha_pago, monto_pagado,
         metodo_pago, numero_operacion, id_usuario_cajero)
    VALUES
        (p_id_cuota, CONCAT('TMP-', UUID()), NOW(), p_monto_pagado,
         p_metodo, p_num_operacion, p_id_cajero);

    SET v_id_pago = LAST_INSERT_ID();
    SET v_recibo  = CONCAT('REC-', YEAR(NOW()), '-', LPAD(v_id_pago, 7, '0'));

    UPDATE pagos_estudiantes
    SET    recibo_numero = v_recibo
    WHERE  id = v_id_pago;

    COMMIT;

    SELECT v_id_pago AS id_pago, v_recibo AS recibo_generado;
END$$

-- ----------------------------------------------------------------
-- 3. sp_registrar_asistencia_qr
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
-- 4. sp_soft_delete_usuario (COHERENTE: deleted_at + activo = 0)
-- ----------------------------------------------------------------
CREATE PROCEDURE sp_soft_delete_usuario(
    IN p_id_usuario INT UNSIGNED,
    IN p_id_admin   INT UNSIGNED,
    IN p_motivo     VARCHAR(300)
)
BEGIN
    DECLARE v_rol VARCHAR(20);
    SELECT rol INTO v_rol FROM usuarios WHERE id = p_id_usuario;

    UPDATE usuarios
    SET    deleted_at = NOW(), activo = 0
    WHERE  id = p_id_usuario;

    IF v_rol = 'estudiante' THEN
        UPDATE estudiantes SET deleted_at = NOW() WHERE id_usuario = p_id_usuario;
    ELSEIF v_rol = 'docente' THEN
        UPDATE profesores  SET deleted_at = NOW(), activo = 0 WHERE id_usuario = p_id_usuario;
    ELSEIF v_rol = 'apoderado' THEN
        UPDATE apoderados  SET deleted_at = NOW() WHERE id_usuario = p_id_usuario;
    END IF;

    INSERT INTO bitacora_usuarios (id_admin, id_usuario_obj, accion, detalle)
    VALUES (p_id_admin, p_id_usuario, 'soft_delete', p_motivo);
END$$

-- ----------------------------------------------------------------
-- 5. sp_procesar_cuotas_vencidas
--    Marca es_vencida = 1 sin destruir el estado ('pendiente' o
--    'pagado_parcial') y genera 1 sola notificación diaria consolidada
--    por usuario apoderado.
-- ----------------------------------------------------------------
CREATE PROCEDURE sp_procesar_cuotas_vencidas()
BEGIN
    DECLARE v_cuotas_marcadas INT DEFAULT 0;
    DECLARE v_notif_creadas   INT DEFAULT 0;
    DECLARE v_lock_ok         TINYINT DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        DO RELEASE_LOCK('seruna_procesar_cuotas_vencidas');
        RESIGNAL;
    END;

    -- Lock de concurrencia para evitar avisos duplicados si se llama en paralelo
    SELECT GET_LOCK('seruna_procesar_cuotas_vencidas', 5) INTO v_lock_ok;
    IF v_lock_ok <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Proceso de cuotas vencidas ya en ejecución';
    END IF;

    -- 1. Marcar flag es_vencida = 1
    UPDATE cuotas_estudiante
    SET    es_vencida = 1
    WHERE  estado IN ('pendiente', 'pagado_parcial')
      AND  es_vencida = 0
      AND  fecha_vencimiento < CURDATE();

    SET v_cuotas_marcadas = ROW_COUNT();

    -- 2. Generar 1 notificación consolidada por apoderado al día
    INSERT INTO notificaciones (id_usuario, tipo, titulo, mensaje, url_accion)
    SELECT
        u.id,
        'pago_vencido',
        'Cuotas vencidas pendientes de pago',
        CONCAT('Tiene ', COUNT(DISTINCT ce.id),
               ' cuota(s) vencida(s) con saldo pendiente. Por favor regularice en tesorería.'),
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
                                AND u.activo = 1
    WHERE ce.es_vencida = 1
      AND ce.estado IN ('pendiente', 'pagado_parcial')
      AND m.estado = 'activo'
      AND NOT EXISTS (
          SELECT 1 FROM notificaciones n2
          WHERE n2.id_usuario       = u.id
            AND n2.tipo             = 'pago_vencido'
            AND DATE(n2.created_at) = CURDATE()
      )
    GROUP BY u.id;

    SET v_notif_creadas = ROW_COUNT();

    DO RELEASE_LOCK('seruna_procesar_cuotas_vencidas');

    SELECT v_cuotas_marcadas AS cuotas_marcadas_vencidas,
           v_notif_creadas   AS notificaciones_generadas;
END$$

DELIMITER ;

-- ================================================================
-- ================================================================
--  TRIGGERS
-- ================================================================
-- ================================================================

DELIMITER $$

-- ----------------------------------------------------------------
-- Trigger 1: Anular pensiones futuras del MISMO AÑO al retirar alumno
-- ----------------------------------------------------------------
CREATE TRIGGER tr_anular_cuotas_al_retirar
AFTER UPDATE ON matriculas
FOR EACH ROW
BEGIN
    IF (NEW.estado IN ('retirado', 'trasladado_salida'))
       AND (OLD.estado NOT IN ('retirado', 'trasladado_salida')) THEN

        UPDATE cuotas_estudiante
        SET    estado     = 'anulado',
               es_vencida = 0,
               observacion = CONCAT('Anulado por retiro/traslado. Fecha: ', CURDATE())
        WHERE  id_matricula = NEW.id
          AND  anio         = NEW.anio
          AND  tipo_cuota   = 'pension'
          AND  estado       IN ('pendiente')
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
            UPDATE cuotas_estudiante
            SET    estado = 'pagado', es_vencida = 0
            WHERE  id = NEW.id_cuota;
        ELSEIF v_total_pagado > 0 THEN
            UPDATE cuotas_estudiante
            SET    estado = 'pagado_parcial'
            WHERE  id = NEW.id_cuota;
        END IF;
    END IF;
END$$

-- ----------------------------------------------------------------
-- Trigger 3: Recalcular estado de cuota al ANULAR un pago
-- ----------------------------------------------------------------
CREATE TRIGGER tr_recalcular_cuota_al_anular
AFTER UPDATE ON pagos_estudiantes
FOR EACH ROW
BEGIN
    DECLARE v_monto_final  DECIMAL(8,2);
    DECLARE v_total_pagado DECIMAL(8,2);
    DECLARE v_fecha_venc   DATE;
    DECLARE v_estado_act   VARCHAR(20);

    IF OLD.anulado = 0 AND NEW.anulado = 1 THEN
        SELECT monto_final, fecha_vencimiento, estado
        INTO   v_monto_final, v_fecha_venc, v_estado_act
        FROM   cuotas_estudiante
        WHERE  id = NEW.id_cuota;

        IF v_estado_act <> 'anulado' THEN
            SELECT COALESCE(SUM(monto_pagado), 0) INTO v_total_pagado
            FROM   pagos_estudiantes
            WHERE  id_cuota = NEW.id_cuota AND anulado = 0;

            IF v_total_pagado >= v_monto_final THEN
                UPDATE cuotas_estudiante
                SET    estado = 'pagado', es_vencida = 0
                WHERE  id = NEW.id_cuota;
            ELSEIF v_total_pagado > 0 THEN
                UPDATE cuotas_estudiante
                SET    estado     = 'pagado_parcial',
                       es_vencida = IF(v_fecha_venc < CURDATE(), 1, 0)
                WHERE  id = NEW.id_cuota;
            ELSE
                UPDATE cuotas_estudiante
                SET    estado     = 'pendiente',
                       es_vencida = IF(v_fecha_venc < CURDATE(), 1, 0)
                WHERE  id = NEW.id_cuota;
            END IF;
        END IF;
    END IF;
END$$

-- ----------------------------------------------------------------
-- Trigger 4: Auditoría financiera — cambios en cuotas_estudiante
-- ----------------------------------------------------------------
CREATE TRIGGER tr_audit_cuota_update
BEFORE UPDATE ON cuotas_estudiante
FOR EACH ROW
BEGIN
    IF OLD.monto_original <> NEW.monto_original
       OR OLD.descuento    <> NEW.descuento
       OR OLD.recargo_mora <> NEW.recargo_mora
       OR OLD.estado       <> NEW.estado
       OR OLD.es_vencida   <> NEW.es_vencida THEN

        INSERT INTO auditoria_financiera
            (tabla_afectada, accion, id_registro, valor_anterior, valor_nuevo)
        VALUES (
            'cuotas_estudiante', 'UPDATE', OLD.id,
            JSON_OBJECT(
                'monto_original', OLD.monto_original,
                'descuento',      OLD.descuento,
                'recargo_mora',   OLD.recargo_mora,
                'estado',         OLD.estado,
                'es_vencida',     OLD.es_vencida
            ),
            JSON_OBJECT(
                'monto_original', NEW.monto_original,
                'descuento',      NEW.descuento,
                'recargo_mora',   NEW.recargo_mora,
                'estado',         NEW.estado,
                'es_vencida',     NEW.es_vencida
            )
        );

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
-- Trigger 5: Auditoría financiera — anulación de pagos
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
-- Trigger 6: Historial de calificaciones — BEFORE UPDATE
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
-- Trigger 7: Log de cambio de contraseña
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
--  VIEWS
-- ================================================================
-- ================================================================

-- ----------------------------------------------------------------
-- Vistas Soft Delete (filtran deleted_at IS NULL y activo = 1)
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW v_usuarios_activos AS
    SELECT * FROM usuarios WHERE deleted_at IS NULL AND activo = 1;

CREATE OR REPLACE VIEW v_estudiantes_activos AS
    SELECT e.*
    FROM estudiantes e
    JOIN usuarios u ON u.id = e.id_usuario
    WHERE e.deleted_at IS NULL AND u.deleted_at IS NULL AND u.activo = 1;

CREATE OR REPLACE VIEW v_profesores_activos AS
    SELECT p.*
    FROM profesores p
    JOIN usuarios u ON u.id = p.id_usuario
    WHERE p.deleted_at IS NULL AND p.activo = 1
      AND u.deleted_at IS NULL AND u.activo = 1;

CREATE OR REPLACE VIEW v_apoderados_activos AS
    SELECT a.*
    FROM apoderados a
    JOIN usuarios u ON u.id = a.id_usuario
    WHERE a.deleted_at IS NULL AND u.deleted_at IS NULL AND u.activo = 1;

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
-- v_cobros_mes_actual (CORREGIDA: suma dinero realmente abonado)
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW v_cobros_mes_actual AS
SELECT
    gs.nivel,
    gs.grado,
    gs.seccion,
    COUNT(DISTINCT ce.id_matricula)                                      AS total_estudiantes,
    SUM(ce.monto_final)                                                  AS total_esperado,
    COALESCE(SUM(p.pagado_cuota), 0)                                     AS total_cobrado,
    SUM(ce.monto_final) - COALESCE(SUM(p.pagado_cuota), 0)              AS total_pendiente
FROM cuotas_estudiante ce
JOIN matriculas m        ON m.id  = ce.id_matricula AND m.estado = 'activo'
JOIN grados_secciones gs ON gs.id = m.id_grado_seccion
LEFT JOIN (
    SELECT id_cuota, SUM(monto_pagado) AS pagado_cuota
    FROM   pagos_estudiantes
    WHERE  anulado = 0
    GROUP BY id_cuota
) p ON p.id_cuota = ce.id
WHERE ce.tipo_cuota = 'pension'
  AND ce.mes        = MONTH(CURDATE())
  AND ce.anio       = YEAR(CURDATE())
  AND ce.estado    <> 'anulado'
GROUP BY gs.nivel, gs.grado, gs.seccion;

-- ----------------------------------------------------------------
-- v_morosos  (cuotas vencidas con saldo pendiente > 0)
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
WHERE ce.estado IN ('pendiente', 'pagado_parcial')
  AND (ce.es_vencida = 1 OR ce.fecha_vencimiento < CURDATE())
GROUP BY ce.id, e.id, gs.id
HAVING saldo_pendiente > 0
ORDER BY dias_mora DESC, e.apellido_paterno;

-- ----------------------------------------------------------------
-- v_boleta_notas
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
JOIN capacidades_area cap  ON cap.id = cal.id_capacidad
JOIN areas_curriculares ac ON ac.id  = cap.id_area
JOIN matriculas m          ON m.id   = cal.id_matricula
JOIN estudiantes e         ON e.id   = m.id_estudiante AND e.deleted_at IS NULL
JOIN grados_secciones gs   ON gs.id  = m.id_grado_seccion
ORDER BY e.apellido_paterno, ac.orden_display, cap.orden, cal.bimestre;

-- ----------------------------------------------------------------
-- v_dashboard_kpi
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW v_dashboard_kpi AS
SELECT
    (SELECT COUNT(*) FROM matriculas
     WHERE anio = YEAR(CURDATE()) AND estado = 'activo')                  AS estudiantes_activos,

    (SELECT COUNT(*) FROM profesores
     WHERE activo = 1 AND deleted_at IS NULL)                             AS docentes_activos,

    (SELECT COUNT(DISTINCT id_estudiante) FROM registros_asistencia
     WHERE fecha = CURDATE() AND tipo = 'entrada' AND estado = 'presente') AS presentes_hoy,

    (SELECT COUNT(DISTINCT id_estudiante) FROM registros_asistencia
     WHERE fecha = CURDATE() AND tipo = 'entrada' AND estado = 'tardanza') AS tardanzas_hoy,

    (SELECT COALESCE(SUM(monto_pagado), 0)
     FROM pagos_estudiantes
     WHERE MONTH(fecha_pago) = MONTH(CURDATE())
       AND YEAR(fecha_pago)  = YEAR(CURDATE())
       AND anulado = 0)                                                   AS ingresos_mes_actual,

    (SELECT COUNT(*) FROM cuotas_estudiante ce
     JOIN matriculas m ON m.id = ce.id_matricula
     WHERE ce.estado IN ('pendiente','pagado_parcial')
       AND (ce.es_vencida = 1 OR ce.fecha_vencimiento < CURDATE())
       AND m.estado = 'activo')                                           AS cuotas_vencidas,

    (SELECT COUNT(*) FROM matriculas
     WHERE anio = YEAR(CURDATE())
       AND tipo_ingreso IN ('nuevo','traslado_entrada'))                  AS ingresos_nuevos_anio;

-- ----------------------------------------------------------------
-- v_ocupacion_aulas  (KPI 2 Data Mart)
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
-- v_rendimiento_academico  (KPI 4 Data Mart)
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
JOIN capacidades_area cap  ON cap.id = cal.id_capacidad
JOIN areas_curriculares ac ON ac.id  = cap.id_area
JOIN matriculas m          ON m.id   = cal.id_matricula
JOIN grados_secciones gs   ON gs.id  = m.id_grado_seccion
GROUP BY m.anio, gs.nivel, gs.grado, gs.seccion, ac.id, cap.id, cal.bimestre
ORDER BY m.anio, gs.nivel, gs.grado, ac.orden_display, cap.orden, cal.bimestre;

-- ================================================================
-- ================================================================
--  DATOS SEMILLA (SEED DATA)
-- ================================================================
-- ================================================================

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

INSERT INTO anio_escolar_config (
    anio,
    monto_cuota_ingreso_inicial,    monto_matricula_inicial,    monto_pension_inicial,
    monto_cuota_ingreso_primaria,   monto_matricula_primaria,   monto_pension_primaria,
    monto_cuota_ingreso_secundaria, monto_matricula_secundaria, monto_pension_secundaria,
    dias_mora, porcentaje_mora,
    fecha_inicio_anio, fecha_fin_anio, activo
) VALUES (
    2026,
    0.00,   120.00, 180.00,   -- inicial (referencial futuro)
    100.00, 150.00, 200.00,   -- primaria
    120.00, 180.00, 250.00,   -- secundaria
    5, 2.00,
    '2026-03-10', '2026-12-19', 1
);

-- Áreas curriculares SIAGIE / CNEB (13 áreas actuales)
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

-- Capacidades por área (según Excel SIAGIE del colegio)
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

-- Grados y secciones (Primaria 1-6, Secundaria 1-5; Inicial 3-5 años inactivo hasta habilitar)
INSERT INTO grados_secciones (nivel, grado, seccion, turno, capacidad_max, activo) VALUES
('inicial',    3, 'A', 'mañana', 20, 0),
('inicial',    4, 'A', 'mañana', 20, 0),
('inicial',    5, 'A', 'mañana', 20, 0),
('primaria',   1, 'A', 'mañana', 30, 1),
('primaria',   2, 'A', 'mañana', 30, 1),
('primaria',   3, 'A', 'mañana', 30, 1),
('primaria',   4, 'A', 'mañana', 30, 1),
('primaria',   5, 'A', 'mañana', 30, 1),
('primaria',   6, 'A', 'mañana', 30, 1),
('secundaria', 1, 'A', 'mañana', 35, 1),
('secundaria', 2, 'A', 'mañana', 35, 1),
('secundaria', 3, 'A', 'mañana', 35, 1),
('secundaria', 4, 'A', 'mañana', 35, 1),
('secundaria', 5, 'A', 'mañana', 35, 1);

-- Usuario admin por defecto
INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol, activo) VALUES
('Administrador', 'Sistema Seruna', 'admin@seruna.edu.pe',
 '$2b$12$REEMPLAZAR_CON_HASH_BCRYPT_REAL_GENERADO_EN_BACKEND',
 'admin', 1);

SET FOREIGN_KEY_CHECKS = 1;

-- ================================================================
-- FIN DEL SCRIPT  —  seruna_db_v3.2_completa.sql
-- Versión: 3.2.0  |  Noviembre 2026
-- ================================================================

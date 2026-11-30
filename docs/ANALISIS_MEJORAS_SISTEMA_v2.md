# Análisis de Cambios en la Base de Datos y Diseño del Sistema Ampliado
## Colegio Particular Excelencia Seruna S.R.L. — Sede Juliaca
## Requerimientos del Director: Mejoras al Sistema ERP Escolar

**Fecha de Análisis:** 25 de noviembre de 2026  
**Base de Datos Actual:** `seruna_db_v2.sql` (24 tablas, MySQL 8.0)  
**Excel de Referencia:** `NOTAS_2DO_-_3er_BIM.xlsx` (Formato SIAGIE, Currículo Nacional 2017)

---

## 1. Lo que Reveló el Excel de Notas SIAGIE

Del archivo Excel del colegio se extrajeron los siguientes datos estructurales clave que **la BD actual NO soporta correctamente**:

### 1.1 Estructura Real de Áreas y Capacidades (Currículo Nacional 2017)

| Código SIAGIE | Área Curricular | N° de Capacidades | Escala |
|:---|:---|:---:|:---|
| `0001` | Arte y Cultura | 2 capacidades | C, B, A, AD |
| `0002` | Castellano como Segunda Lengua | 3 capacidades | C, B, A, AD |
| `0004` | Ciencia y Tecnología | 3 capacidades | C, B, A, AD |
| `0010` | Desarrollo Personal, Ciudadanía y Cívica | 2 capacidades | C, B, A, AD |
| `014` | Ciencias Sociales | 2 capacidades | C, B, A, AD |
| `017` | Comunicación | 3 capacidades | C, B, A, AD |
| `031` | Educación Física | 2 capacidades | C, B, A, AD |
| `032` | Educación para el Trabajo | 2 capacidades | C, B, A, AD |
| `035` | Educación Religiosa | 2 capacidades | C, B, A, AD |
| `057` | Inglés | 3 capacidades | C, B, A, AD |
| `063` | Matemática | **4 capacidades** | C, B, A, AD |
| `0006` | Desempeño en TIC | 1 capacidad | C, B, A, AD |
| `0007` | Gestión Autónoma del Aprendizaje | 1 capacidad | C, B, A, AD |

**Conclusión:** Cada área tiene entre 1 y 4 **capacidades evaluadas individualmente**, y además una **conclusión descriptiva** por capacidad. La nota final del área se consolida de las notas de sus capacidades. Esto es fundamentalmente diferente al modelo actual que usa `nota_final` numérica (escala vigesimal 0-20).

---

## 2. Brecha entre la BD Actual y los Requerimientos

### 2.1 Tabla de Brechas Críticas

| Requerimiento del Director | Situación en BD Actual (`seruna_db_v2`) | ¿Cambio en BD? | Tipo de Cambio |
|:---|:---|:---:|:---|
| Notas por capacidades (1 a 4 notas por área) con escala C/B/A/AD | `entradas_notas.nota_final` es `DECIMAL` numérico. No hay tabla de capacidades por área. | ✅ **SÍ** | **REDISEÑO** de módulo de calificaciones |
| Notas por bimestre (4 periodos) | `notas_bimestre.bimestre` ya existe (TINYINT). Funciona pero en escala vigesimal. | ⚠️ Parcial | **MODIFICAR** escala a ENUM |
| Conclusión descriptiva por capacidad | Tablas `puntuaciones_notas` y `valores_puntuaciones_notas` existen pero con estructura numérica, no SIAGIE | ✅ **SÍ** | **REDISEÑO** |
| Matrícula con cuota de ingreso | No hay tabla de matrículas formales ni cuotas de ingreso. Solo `fecha_matricula` en `estudiantes`. | ✅ **SÍ** | **NUEVA TABLA** `matriculas` |
| Pagos por mensualidad de estudiantes | No existe ninguna tabla de pagos/pensiones/cuotas mensuales | ✅ **SÍ** | **NUEVAS TABLAS** `conceptos_pago`, `pagos_estudiantes` |
| Pago a docentes (por horas o sueldo fijo) | No existe ninguna tabla de contratos ni pagos a docentes | ✅ **SÍ** | **NUEVAS TABLAS** `contratos_docentes`, `pagos_docentes`, `horas_docentes` |
| Asistencia de profesores (además de alumnos) | Solo `solicitudes_licencia_estudiantes`. No hay marcación de asistencia de docentes. | ✅ **SÍ** | **NUEVA TABLA** `asistencia_docentes` |
| Asistencia con QR (entrada y salida) | `registros_asistencia` solo tiene `estado`. No hay campo `tipo` (entrada/salida), ni token QR, ni timestamp exacto. | ✅ **SÍ** | **MODIFICAR** `registros_asistencia` + **NUEVA TABLA** `tokens_qr` |
| Almacenamiento de vector facial (futuro) | No existe ningún campo para biometría | ⏳ Futuro | **NUEVA TABLA** `perfiles_biometricos` (estructura vacía) |
| Usuario Apoderado/Padre con portal propio | `usuarios.rol` solo tiene `admin`, `profesor`, `estudiante`, `propietario`. No hay tabla de apoderados. | ✅ **SÍ** | **MODIFICAR** ENUM + **NUEVA TABLA** `apoderados` |
| Vinculación apoderado ↔ estudiante(s) | Solo `nombre_tutor` y `contacto_tutor` como texto plano en `estudiantes`. | ✅ **SÍ** | **NUEVA TABLA** `apoderado_estudiante` |
| Bitácora de gestión de usuarios (admin) | No existe ningún registro de auditoría de acciones del admin | ✅ **SÍ** | **NUEVA TABLA** `bitacora_usuarios` |
| Dashboard con KPIs e indicadores | Tabla `estadisticas_asistencia` existe pero es estática. No hay vistas ni KPIs dinámicos. | ✅ **SÍ** | **VISTAS SQL** calculadas |
| Generación de documentos (PDF/Excel) | No hay tabla de documentos generados ni su historial de emisión. | ✅ **SÍ** | **NUEVA TABLA** `documentos_generados` |

---

## 3. Diseño del Nuevo Esquema de Base de Datos

### 3.1 Módulo de Calificaciones — REDISEÑO COMPLETO

**Problema actual:** La BD usa `notas_bimestre` + `entradas_notas` con `nota_final DECIMAL` (escala numérica 0-20), pero el SIAGIE usa escala **C / B / A / AD** con notas por **capacidades individuales** de cada área.

**Solución:** Reemplazar las tablas de notas por una estructura alineada al Currículo Nacional 2017:

```sql
-- NUEVA: Catálogo de áreas curriculares del SIAGIE
CREATE TABLE areas_curriculares (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  codigo_siagie VARCHAR(10)  NOT NULL,  -- ej: '063', '017', '0004'
  nombre        VARCHAR(100) NOT NULL,  -- ej: 'Matemática', 'Comunicación'
  nivel         ENUM('Primaria','Secundaria') NOT NULL,
  activo        BOOLEAN DEFAULT TRUE
);

-- NUEVA: Capacidades por área (variable: 1 a 4 según el área)
CREATE TABLE capacidades_area (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_area         INT NOT NULL,  -- FK -> areas_curriculares
  numero          TINYINT NOT NULL,  -- 01, 02, 03, 04
  descripcion     VARCHAR(200) NOT NULL,
  -- ej: 'Resuelve problemas de cantidad'
  FOREIGN KEY (id_area) REFERENCES areas_curriculares(id)
);

-- NUEVA: Asignación de un área a un grado/sección en un año lectivo
CREATE TABLE asignaciones_area (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_area         INT NOT NULL,
  id_instructor   VARCHAR(50) NOT NULL,   -- FK -> profesores.id
  nivel           ENUM('Primaria','Secundaria') NOT NULL,
  grado           TINYINT NOT NULL,       -- 1-6 Primaria, 1-5 Secundaria
  seccion         VARCHAR(5) NOT NULL,    -- A, B
  anio_lectivo    YEAR NOT NULL,
  FOREIGN KEY (id_area) REFERENCES areas_curriculares(id),
  FOREIGN KEY (id_instructor) REFERENCES profesores(id)
);

-- REEMPLAZA: notas_bimestre + entradas_notas
CREATE TABLE calificaciones (
  id                  INT AUTO_INCREMENT PRIMARY KEY,
  id_estudiante       VARCHAR(50) NOT NULL,   -- FK -> estudiantes.id
  id_asignacion_area  INT NOT NULL,           -- FK -> asignaciones_area
  id_capacidad        INT NOT NULL,           -- FK -> capacidades_area
  bimestre            TINYINT NOT NULL,       -- 1, 2, 3, 4
  nota                ENUM('C','B','A','AD'), -- Escala SIAGIE
  conclusion_descriptiva TEXT,               -- Texto libre del docente
  anio_lectivo        YEAR NOT NULL,
  registrado_por      VARCHAR(50),            -- FK -> profesores.id
  fecha_registro      DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_calificacion (id_estudiante, id_asignacion_area, id_capacidad, bimestre, anio_lectivo),
  FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id),
  FOREIGN KEY (id_asignacion_area) REFERENCES asignaciones_area(id),
  FOREIGN KEY (id_capacidad) REFERENCES capacidades_area(id)
);
```

---

### 3.2 Módulo de Matrícula con Cuota de Ingreso

```sql
-- NUEVA: Tipos de concepto de pago
CREATE TABLE conceptos_pago (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nombre      VARCHAR(100) NOT NULL,  -- 'Cuota de Ingreso', 'Mensualidad', etc.
  tipo        ENUM('ingreso','mensualidad','otro') NOT NULL,
  monto_base  DECIMAL(10,2) NOT NULL,
  nivel       ENUM('Primaria','Secundaria') NOT NULL,
  anio_lectivo YEAR NOT NULL,
  activo      BOOLEAN DEFAULT TRUE
);

-- NUEVA: Registro formal de matrículas por año
CREATE TABLE matriculas (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_estudiante   VARCHAR(50) NOT NULL,   -- FK -> estudiantes.id
  anio_lectivo    YEAR NOT NULL,
  nivel           ENUM('Primaria','Secundaria') NOT NULL,
  grado           TINYINT NOT NULL,
  seccion         VARCHAR(5) NOT NULL,
  fecha_matricula DATE NOT NULL,
  estado          ENUM('activo','retirado','trasladado') DEFAULT 'activo',
  registrado_por  VARCHAR(50),            -- id del admin/secretaria
  observaciones   TEXT,
  UNIQUE KEY uq_matricula (id_estudiante, anio_lectivo),
  FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id)
);
```

---

### 3.3 Módulo de Pagos de Estudiantes (Pensiones y Cuotas)

```sql
-- NUEVA: Cuotas y pagos de estudiantes
CREATE TABLE pagos_estudiantes (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_matricula    INT NOT NULL,           -- FK -> matriculas.id
  id_concepto     INT NOT NULL,           -- FK -> conceptos_pago.id
  mes             TINYINT,               -- 1-12 (NULL si no es mensualidad)
  monto_total     DECIMAL(10,2) NOT NULL,
  monto_pagado    DECIMAL(10,2) DEFAULT 0.00,
  saldo           DECIMAL(10,2) GENERATED ALWAYS AS (monto_total - monto_pagado) STORED,
  fecha_vencimiento DATE NOT NULL,
  fecha_pago      DATETIME,
  estado          ENUM('pendiente','pagado','parcial','vencido') DEFAULT 'pendiente',
  recibo_numero   VARCHAR(30),
  registrado_por  VARCHAR(50),
  observaciones   TEXT,
  FOREIGN KEY (id_matricula) REFERENCES matriculas(id),
  FOREIGN KEY (id_concepto) REFERENCES conceptos_pago(id)
);
```

---

### 3.4 Módulo de Pago a Docentes

```sql
-- NUEVA: Tipos de contrato docente
CREATE TABLE contratos_docentes (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_profesor     VARCHAR(50) NOT NULL,   -- FK -> profesores.id
  tipo_contrato   ENUM('sueldo_fijo','por_horas') NOT NULL,
  sueldo_mensual  DECIMAL(10,2),          -- Si tipo = 'sueldo_fijo'
  tarifa_hora     DECIMAL(10,2),          -- Si tipo = 'por_horas'
  unidad_tiempo   ENUM('45min','60min') DEFAULT '60min',
  fecha_inicio    DATE NOT NULL,
  fecha_fin       DATE,                   -- NULL = vigente
  activo          BOOLEAN DEFAULT TRUE,
  FOREIGN KEY (id_profesor) REFERENCES profesores(id)
);

-- NUEVA: Registro de horas trabajadas (para docentes por horas)
CREATE TABLE horas_docentes (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_contrato     INT NOT NULL,
  id_asignacion   INT,                    -- FK -> asignaciones_area (opcional)
  fecha           DATE NOT NULL,
  horas_dictadas  DECIMAL(4,2) NOT NULL,
  aprobado_por    VARCHAR(50),
  estado          ENUM('pendiente','aprobado','rechazado') DEFAULT 'pendiente',
  FOREIGN KEY (id_contrato) REFERENCES contratos_docentes(id)
);

-- NUEVA: Pagos mensuales a docentes
CREATE TABLE pagos_docentes (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_contrato     INT NOT NULL,
  mes             TINYINT NOT NULL,       -- 1-12
  anio            YEAR NOT NULL,
  monto_base      DECIMAL(10,2) NOT NULL,
  total_horas     DECIMAL(6,2),           -- Solo si por_horas
  total_calculado DECIMAL(10,2) NOT NULL,
  deducciones     DECIMAL(10,2) DEFAULT 0.00,
  monto_pagado    DECIMAL(10,2) DEFAULT 0.00,
  fecha_pago      DATETIME,
  estado          ENUM('calculado','aprobado','pagado') DEFAULT 'calculado',
  aprobado_por    VARCHAR(50),
  FOREIGN KEY (id_contrato) REFERENCES contratos_docentes(id)
);
```

---

### 3.5 Módulo de Asistencia — AMPLIADO (con QR entrada/salida)

```sql
-- MODIFICAR: registros_asistencia (agregar tipo y timestamp exacto)
-- NUEVO campo tipo: 'entrada' | 'salida' (para QR de puerta)
-- NUEVO campo hora_marcacion: DATETIME exacto
ALTER TABLE registros_asistencia
  ADD COLUMN tipo        ENUM('entrada','salida','clase') DEFAULT 'clase' AFTER estado,
  ADD COLUMN hora_marcacion DATETIME AFTER tipo,
  ADD COLUMN token_qr_id INT AFTER hora_marcacion;

-- NUEVA: Tokens QR para control de acceso
CREATE TABLE tokens_qr (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_estudiante   VARCHAR(50),            -- FK -> estudiantes.id (si es alumno)
  id_profesor     VARCHAR(50),            -- FK -> profesores.id (si es docente)
  token_hash      VARCHAR(255) NOT NULL UNIQUE, -- Token opaco hasheado (sin datos visibles)
  fecha_emision   DATETIME DEFAULT CURRENT_TIMESTAMP,
  fecha_expiracion DATETIME NOT NULL,
  activo          BOOLEAN DEFAULT TRUE,
  INDEX idx_token (token_hash)
);

-- NUEVA: Asistencia de DOCENTES (separada de la de alumnos)
CREATE TABLE asistencia_docentes (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_profesor     VARCHAR(50) NOT NULL,   -- FK -> profesores.id
  fecha           DATE NOT NULL,
  hora_entrada    DATETIME,
  hora_salida     DATETIME,
  estado          ENUM('presente','ausente','tardanza','justificado') DEFAULT 'presente',
  tipo_marcacion  ENUM('qr','manual') DEFAULT 'manual',
  token_qr_id     INT,                   -- FK -> tokens_qr.id
  justificacion   TEXT,
  registrado_por  VARCHAR(50),
  UNIQUE KEY uq_asistencia_doc (id_profesor, fecha),
  FOREIGN KEY (id_profesor) REFERENCES profesores(id)
);

-- FUTURA: Vector biométrico facial (estructura vacía, implementación pendiente)
CREATE TABLE perfiles_biometricos (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario      VARCHAR(50) NOT NULL UNIQUE,
  tipo            ENUM('estudiante','docente') NOT NULL,
  vector_facial   JSON,                  -- Almacena embeddings cuando se implemente
  foto_referencia VARCHAR(255),          -- URL Cloudinary de la foto capturada
  fecha_captura   DATETIME,
  activo          BOOLEAN DEFAULT FALSE  -- Desactivado hasta implementar detección
);
```

---

### 3.6 Módulo de Apoderado — NUEVO ROL Y PORTAL

```sql
-- NUEVA: Tabla de apoderados (perfil propio, no solo texto en estudiantes)
CREATE TABLE apoderados (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  identificador   VARCHAR(50) NOT NULL UNIQUE,  -- DNI o código
  primer_nombre   VARCHAR(50) NOT NULL,
  apellido        VARCHAR(100) NOT NULL,
  dni             VARCHAR(20),
  correo          VARCHAR(100) UNIQUE,
  telefono        VARCHAR(20),
  direccion       VARCHAR(255),
  url_avatar      VARCHAR(255),
  activo          BOOLEAN DEFAULT TRUE
);

-- NUEVA: Vinculación apoderado ↔ uno o más estudiantes
CREATE TABLE apoderado_estudiante (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_apoderado    INT NOT NULL,            -- FK -> apoderados.id
  id_estudiante   VARCHAR(50) NOT NULL,    -- FK -> estudiantes.id
  parentesco      ENUM('padre','madre','apoderado','otro') NOT NULL,
  es_principal    BOOLEAN DEFAULT FALSE,  -- Apoderado principal de contacto
  puede_ver_pagos BOOLEAN DEFAULT TRUE,
  puede_ver_notas BOOLEAN DEFAULT TRUE,
  puede_ver_asistencia BOOLEAN DEFAULT TRUE,
  UNIQUE KEY uq_vinculo (id_apoderado, id_estudiante),
  FOREIGN KEY (id_apoderado) REFERENCES apoderados(id),
  FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id)
);

-- MODIFICAR: tabla usuarios para agregar rol 'apoderado'
-- usuarios.rol: ENUM('admin','profesor','estudiante','propietario','apoderado')
```

---

### 3.7 Bitácora de Gestión de Usuarios (Admin)

```sql
-- NUEVA: Auditoría completa de acciones sobre cuentas de usuarios
CREATE TABLE bitacora_usuarios (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  id_admin        INT NOT NULL,           -- FK -> usuarios.id (quien realizó la acción)
  accion          ENUM(
                    'crear_usuario',
                    'restablecer_contrasena',
                    'cambiar_rol',
                    'desactivar_cuenta',
                    'activar_cuenta',
                    'cambiar_correo',
                    'forzar_cierre_sesion'
                  ) NOT NULL,
  id_usuario_afectado INT,               -- FK -> usuarios.id (a quien le hicieron algo)
  descripcion     TEXT,                  -- Detalle libre de la acción
  ip_origen       VARCHAR(45),           -- IP de la solicitud
  fecha_accion    DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_admin) REFERENCES usuarios(id)
);
```

---

### 3.8 Generación de Documentos

```sql
-- NUEVA: Historial de documentos generados por el sistema
CREATE TABLE documentos_generados (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  tipo            ENUM(
                    'libreta_notas',
                    'reporte_asistencia',
                    'constancia_matricula',
                    'recibo_pago',
                    'nomina_estudiantes',
                    'boleta_pago_docente',
                    'reporte_siagie'
                  ) NOT NULL,
  id_referencia   VARCHAR(50),           -- ID del recurso principal (estudiante, curso, etc.)
  nombre_archivo  VARCHAR(255),
  url_archivo     VARCHAR(500),          -- URL de descarga (Cloudinary o local)
  formato         ENUM('pdf','xlsx') NOT NULL,
  generado_por    INT,                   -- FK -> usuarios.id
  fecha_generacion DATETIME DEFAULT CURRENT_TIMESTAMP,
  parametros      JSON,                  -- Filtros usados: bimestre, grado, fechas, etc.
  FOREIGN KEY (generado_por) REFERENCES usuarios(id)
);
```

---

## 4. Resumen de Cambios: ¿La BD Actual Cambia?

| Categoría | Tablas Actuales | Cambio Requerido |
|:---|:---|:---|
| **Calificaciones** | `notas_bimestre`, `entradas_notas`, `puntuaciones_notas`, `valores_puntuaciones_notas`, `materias_reportes_notas`, `reportes_notas` | ⚠️ **REEMPLAZAR** con 3 tablas nuevas: `areas_curriculares`, `capacidades_area`, `asignaciones_area` + `calificaciones` |
| **Matrícula** | Campo `fecha_matricula` en `estudiantes` | ✅ **NUEVA** tabla `matriculas` + `conceptos_pago` |
| **Pagos estudiantes** | Ninguna | ✅ **NUEVA** tabla `pagos_estudiantes` |
| **Pagos docentes** | Ninguna | ✅ **NUEVAS** tablas `contratos_docentes`, `horas_docentes`, `pagos_docentes` |
| **Asistencia alumnos** | `registros_asistencia` (funciona, falta QR y timestamp exacto) | ⚠️ **MODIFICAR** (añadir campos `tipo`, `hora_marcacion`) |
| **Asistencia docentes** | Ninguna | ✅ **NUEVA** tabla `asistencia_docentes` |
| **QR de acceso** | Ninguna | ✅ **NUEVA** tabla `tokens_qr` |
| **Biometría facial** | Ninguna | ✅ **NUEVA** tabla `perfiles_biometricos` (desactivada hasta futuro) |
| **Apoderado** | Texto plano en `estudiantes` | ✅ **NUEVAS** tablas `apoderados` + `apoderado_estudiante` |
| **Rol apoderado** | Falta en `usuarios.rol` ENUM | ⚠️ **MODIFICAR** ENUM en `usuarios` |
| **Bitácora admin** | Ninguna | ✅ **NUEVA** tabla `bitacora_usuarios` |
| **Documentos generados** | Ninguna | ✅ **NUEVA** tabla `documentos_generados` |

---

## 5. Diagrama del Nuevo Modelo de Datos (Entidad-Relación)

```mermaid
erDiagram
    %% === USUARIOS Y ROLES ===
    usuarios {
        int id PK
        varchar identificador UK
        varchar correo UK
        varchar contrasena
        enum rol "admin|profesor|estudiante|apoderado|propietario"
        enum tema
        boolean activo
        datetime ultimo_acceso
    }

    estudiantes {
        varchar id PK
        varchar nombre
        varchar primer_nombre
        varchar apellido
        varchar correo
        date fecha_nacimiento
        enum genero
        varchar dni
        varchar telefono
        varchar url_avatar
    }

    profesores {
        varchar id PK
        varchar primer_nombre
        varchar apellido
        varchar correo
        varchar materia_relacionada
        varchar estado
    }

    apoderados {
        int id PK
        varchar identificador UK
        varchar primer_nombre
        varchar apellido
        varchar correo UK
        varchar telefono
        varchar dni
    }

    %% === MATRÍCULA ===
    matriculas {
        int id PK
        varchar id_estudiante FK
        year anio_lectivo
        enum nivel
        tinyint grado
        varchar seccion
        date fecha_matricula
        enum estado
    }

    conceptos_pago {
        int id PK
        varchar nombre
        enum tipo
        decimal monto_base
        enum nivel
        year anio_lectivo
    }

    pagos_estudiantes {
        int id PK
        int id_matricula FK
        int id_concepto FK
        tinyint mes
        decimal monto_total
        decimal monto_pagado
        decimal saldo
        enum estado
        varchar recibo_numero
    }

    %% === CALIFICACIONES ===
    areas_curriculares {
        int id PK
        varchar codigo_siagie UK
        varchar nombre
        enum nivel
        boolean activo
    }

    capacidades_area {
        int id PK
        int id_area FK
        tinyint numero
        varchar descripcion
    }

    asignaciones_area {
        int id PK
        int id_area FK
        varchar id_instructor FK
        tinyint grado
        varchar seccion
        year anio_lectivo
    }

    calificaciones {
        int id PK
        varchar id_estudiante FK
        int id_asignacion_area FK
        int id_capacidad FK
        tinyint bimestre
        enum nota "C|B|A|AD"
        text conclusion_descriptiva
        year anio_lectivo
    }

    %% === ASISTENCIA ===
    registros_asistencia {
        varchar id PK
        varchar id_estudiante FK
        varchar id_curso FK
        date fecha
        enum estado
        enum tipo "entrada|salida|clase"
        datetime hora_marcacion
        int token_qr_id FK
    }

    asistencia_docentes {
        int id PK
        varchar id_profesor FK
        date fecha
        datetime hora_entrada
        datetime hora_salida
        enum estado
        enum tipo_marcacion
    }

    tokens_qr {
        int id PK
        varchar id_estudiante FK
        varchar id_profesor FK
        varchar token_hash UK
        datetime fecha_expiracion
        boolean activo
    }

    perfiles_biometricos {
        int id PK
        varchar id_usuario UK
        enum tipo
        json vector_facial
        varchar foto_referencia
        boolean activo
    }

    %% === DOCENTES Y PAGOS ===
    contratos_docentes {
        int id PK
        varchar id_profesor FK
        enum tipo_contrato
        decimal sueldo_mensual
        decimal tarifa_hora
        date fecha_inicio
        date fecha_fin
        boolean activo
    }

    horas_docentes {
        int id PK
        int id_contrato FK
        date fecha
        decimal horas_dictadas
        enum estado
    }

    pagos_docentes {
        int id PK
        int id_contrato FK
        tinyint mes
        year anio
        decimal total_calculado
        decimal monto_pagado
        enum estado
    }

    %% === ADMIN Y DOCUMENTOS ===
    bitacora_usuarios {
        int id PK
        int id_admin FK
        enum accion
        int id_usuario_afectado
        text descripcion
        datetime fecha_accion
    }

    documentos_generados {
        int id PK
        enum tipo
        varchar id_referencia
        enum formato
        int generado_por FK
        datetime fecha_generacion
        json parametros
    }

    apoderado_estudiante {
        int id PK
        int id_apoderado FK
        varchar id_estudiante FK
        enum parentesco
        boolean puede_ver_pagos
        boolean puede_ver_notas
        boolean puede_ver_asistencia
    }

    %% === RELACIONES ===
    usuarios ||--o| estudiantes : "perfil_estudiante"
    usuarios ||--o| profesores : "perfil_docente"
    usuarios ||--o| apoderados : "perfil_apoderado"

    estudiantes ||--o{ matriculas : "matriculado_en"
    matriculas ||--o{ pagos_estudiantes : "genera_cobros"
    conceptos_pago ||--o{ pagos_estudiantes : "tipo_de_pago"

    areas_curriculares ||--o{ capacidades_area : "tiene_capacidades"
    areas_curriculares ||--o{ asignaciones_area : "asignada_a"
    profesores ||--o{ asignaciones_area : "dicta"
    asignaciones_area ||--o{ calificaciones : "evaluada_en"
    capacidades_area ||--o{ calificaciones : "capacidad_calificada"
    estudiantes ||--o{ calificaciones : "recibe_nota"

    estudiantes ||--o{ registros_asistencia : "registra_asistencia"
    profesores ||--o{ asistencia_docentes : "registra_asistencia"
    tokens_qr ||--o{ registros_asistencia : "genera"
    tokens_qr ||--o{ asistencia_docentes : "genera"

    profesores ||--o{ contratos_docentes : "tiene_contrato"
    contratos_docentes ||--o{ horas_docentes : "registra_horas"
    contratos_docentes ||--o{ pagos_docentes : "genera_pago"

    apoderados ||--o{ apoderado_estudiante : "vinculado_a"
    estudiantes ||--o{ apoderado_estudiante : "tiene_apoderado"

    usuarios ||--o{ bitacora_usuarios : "realiza_accion"
    usuarios ||--o{ documentos_generados : "genera_documento"
```

---

## 6. KPIs e Indicadores del Dashboard Principal

Los siguientes indicadores se calcularán mediante **vistas SQL** en tiempo real:

### Para el Panel del Administrador:

| KPI | Consulta Base | Visualización Sugerida |
|:---|:---|:---|
| **Total de alumnos matriculados** (por nivel y grado) | `COUNT(*)` en `matriculas WHERE estado='activo'` agrupado por `nivel`, `grado` | Tarjeta de métrica + Gráfico de barras |
| **Tasa de asistencia del día** | `% de 'presente'` en `registros_asistencia WHERE fecha = CURDATE()` | Medidor circular (%) |
| **Pagos pendientes del mes** | `SUM(saldo)` de `pagos_estudiantes WHERE estado IN ('pendiente','vencido')` | Tarjeta con monto \$PEN |
| **Pagos recaudados del mes** | `SUM(monto_pagado)` en `pagos_estudiantes WHERE mes=MONTH(NOW())` | Gráfico de líneas temporal |
| **Docentes presentes hoy** | `COUNT(*)` de `asistencia_docentes WHERE fecha=CURDATE() AND estado='presente'` | Tarjeta ratio presente/total |
| **Alumnos con notas pendientes** | Calificaciones sin `nota` en el bimestre actual | Tabla de alertas |
| **Ocupación de aulas** | `cantidad_estudiantes_matriculados / capacidad * 100` en `cursos` | Barras de progreso por aula |

### Para el Portal del Apoderado:

| KPI | Descripción |
|:---|:---|
| **Pagos pendientes de mi hijo** | Saldo pendiente por mes y concepto |
| **Notas por bimestre** | Calificaciones C/B/A/AD por área y capacidad |
| **Asistencia del mes** | % asistencia y días de falta/tardanza |
| **Observaciones del docente** | Retroalimentaciones autorizadas a su hijo |

---

## 7. Nuevas Pantallas / Módulos Requeridos

| Módulo | Portal | Descripción |
|:---|:---|:---|
| **Matrícula y cuota de ingreso** | Admin | Formalizar inscripción anual, registrar cuota de ingreso y generar constancia PDF |
| **Gestión de pagos de alumnos** | Admin | Registrar mensualidades, marcar pagos parciales/completos, generar recibo |
| **Portal del Apoderado** | Apoderado | Notas, asistencia, pagos pendientes y observaciones de sus hijos |
| **Calificaciones por capacidades** | Docente | Grilla de entrada de notas C/B/A/AD por capacidad, área y bimestre |
| **Asistencia de docentes** | Admin / Docente | Pase de lista de profesores, entrada/salida QR |
| **Pago a docentes** | Admin | Gestión de contratos (fijo/horas), aprobación de horas y liquidación mensual |
| **Escáner QR (entrada/salida)** | Puerta/Admin | Interfaz de cámara para lectura de QR de alumnos y docentes |
| **Bitácora de usuarios** | Admin | Historial de acciones sobre cuentas (reseteo de contraseñas, etc.) |
| **Centro de documentos** | Admin | Generación bajo demanda de PDF/Excel: libretas, nóminas, recibos, reportes SIAGIE |
| **Configuración de áreas** | Admin | Catálogo de áreas SIAGIE, capacidades por área y asignaciones docentes |

---

## 8. Tablas Actuales que Se CONSERVAN Sin Cambios

| Tabla | Motivo |
|:---|:---|
| `estudiantes` | Se conserva. Se recomienda añadir campo `dni` y `codigo_siagie` |
| `profesores` | Se conserva. Se recomienda añadir `dni` |
| `usuarios` | Se conserva. Se modifica el ENUM de `rol` |
| `cursos` | Se conserva. Continúa como catálogo de horarios y aulas |
| `estudiantes_cursos` | Se conserva. Mapeo de alumnos a cursos |
| `registros_asistencia` | Se conserva con modificaciones (añadir campos `tipo`, `hora_marcacion`) |
| `comunicados` | Se conserva |
| `eventos_escolares` | Se conserva |
| `tareas` / `entregas` | Se conservan (módulo de tareas escolares del docente) |
| `solicitudes_licencia_estudiantes` | Se conserva (justificaciones de alumnos) |
| `permisos` | Se conserva (permisos de docentes) |
| `avisos`, `anuncios_cursos`, `recordatorios` | Se conservan |
| `actividades_recientes` | Se conserva (feed de actividad del dashboard) |

## 9. Tablas Actuales que SE REEMPLAZAN o DEPRECAN

| Tabla | Motivo del Reemplazo |
|:---|:---|
| `notas_bimestre` | Reemplazada por `calificaciones` (escala C/B/A/AD) |
| `entradas_notas` | Reemplazada por `calificaciones` (por capacidad) |
| `puntuaciones_notas` | Reemplazada por `calificaciones` |
| `valores_puntuaciones_notas` | Reemplazada por `calificaciones` |
| `materias_reportes_notas` | Reemplazada por `areas_curriculares` |
| `reportes_notas` | Reemplazada por `documentos_generados` |
| `estadisticas_asistencia` | Reemplazada por vistas SQL dinámicas |
| `comentarios_estudiantes` | Integrada en `calificaciones.conclusion_descriptiva` |

---

*Documento elaborado por el Equipo de Desarrollo del ERP Excelencia Seruna.*  
*Fecha: 25 de noviembre de 2026.*

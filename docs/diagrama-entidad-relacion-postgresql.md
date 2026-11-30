# Diagrama entidad-relación de Excelencia Seruna

Esquema `excelencia_seruna` de PostgreSQL. **95 tablas, 13 módulos y 229 claves foráneas.** Incluye las migraciones 001 a 007.

## Cómo leerlo

- Cada tabla aparece en su módulo principal. El prefijo `ext_` señala una referencia a una tabla definida en otro módulo.
- `PK` es clave primaria, `FK` es clave foránea y `UK` identifica una restricción única de una sola columna. Se muestran las columnas que forman claves. La tabla bajo cada diagrama detalla el orden de las columnas en claves compuestas.
- En el extremo de la tabla referenciada, la barra doble indica una referencia obligatoria y el círculo con barra, una opcional. En el extremo dependiente, círculo con pata de gallo indica cero a muchos y círculo con barra indica cero a uno. La línea sólida indica que la FK forma parte de la identidad primaria de la tabla dependiente.
- La cardinalidad refleja nulabilidad y unicidad del catálogo. Reglas condicionales, índices parciales, vigencias y validaciones de disparadores se consultan en las migraciones.
- Los vínculos muestran FK físicas. El dashboard y las funciones de preparación de documentos también consultan matrícula, pagos, notas y asistencia.

## Mapa de módulos

Las flechas van del módulo que contiene la FK al módulo referenciado. Cada flecha agrupa las FK entre ese par de módulos.

```mermaid
flowchart LR
    M01["Identidad y acceso (14)"]
    M02["Año escolar y matrícula (10)"]
    M03["Expediente y documentos institucionales (6)"]
    M04["Tesorería escolar (16)"]
    M05["Currículo y cursos (10)"]
    M06["Docentes y horarios (4)"]
    M07["Evaluación bimestral (3)"]
    M08["Exportación SIAGIE (3)"]
    M09["Asistencia y QR (9)"]
    M10["Planilla docente (7)"]
    M11["Reportes y emisiones (3)"]
    M12["Cierre anual y mérito (6)"]
    M13["Conciliación histórica (4)"]
M02 --> M01
M03 --> M02
M03 --> M01
M04 --> M02
M04 --> M03
M04 --> M01
M05 --> M02
M06 --> M05
M06 --> M01
M07 --> M01
M07 --> M02
M07 --> M05
M08 --> M01
M08 --> M02
M08 --> M05
M09 --> M02
M09 --> M01
M09 --> M06
M10 --> M01
M10 --> M06
M11 --> M01
M11 --> M02
M12 --> M02
M12 --> M01
M12 --> M05
M12 --> M07
M13 --> M01
M13 --> M05
M13 --> M02
```

| Módulo | Migración | Tablas |
|---|---:|---:|
| [01 Identidad y acceso](#01-identidad-y-acceso) | 001 | 14 |
| [02 Año escolar y matrícula](#02-año-escolar-y-matrícula) | 001 | 10 |
| [03 Expediente y documentos institucionales](#03-expediente-y-documentos-institucionales) | 001 | 6 |
| [04 Tesorería escolar](#04-tesorería-escolar) | 001 | 16 |
| [05 Currículo y cursos](#05-currículo-y-cursos) | 002 | 10 |
| [06 Docentes y horarios](#06-docentes-y-horarios) | 002 | 4 |
| [07 Evaluación bimestral](#07-evaluación-bimestral) | 002 | 3 |
| [08 Exportación SIAGIE](#08-exportación-siagie) | 002 | 3 |
| [09 Asistencia y QR](#09-asistencia-y-qr) | 003 | 9 |
| [10 Planilla docente](#10-planilla-docente) | 004 | 7 |
| [11 Reportes y emisiones](#11-reportes-y-emisiones) | 005 | 3 |
| [12 Cierre anual y mérito](#12-cierre-anual-y-mérito) | 006 | 6 |
| [13 Conciliación histórica](#13-conciliación-histórica) | 007 | 4 |
| **Total** | | **95** |

## 01 Identidad y acceso

**14 tablas propias · Migración 001.** Una persona puede tener una cuenta y perfiles independientes. Los permisos pasan por los roles y el acceso familiar pasa por el vínculo con el estudiante.

```mermaid
erDiagram
    direction LR
    personas {
        bigint id PK
    }
    documentos_identidad {
        bigint id PK
        bigint persona_id FK
    }
    estudiantes {
        bigint id PK
        bigint persona_id FK,UK
        text codigo UK
        text codigo_siagie UK
    }
    docentes {
        bigint id PK
        bigint persona_id FK,UK
        text codigo UK
    }
    usuarios {
        bigint id PK
        bigint persona_id FK,UK
        text login UK
    }
    roles {
        bigint id PK
        text codigo UK
    }
    permisos {
        bigint id PK
        text codigo UK
    }
    usuario_roles {
        bigint usuario_id PK,FK
        bigint rol_id PK,FK
    }
    rol_permisos {
        bigint rol_id PK,FK
        bigint permiso_id PK,FK
    }
    tokens_acceso {
        bigint id PK
        bigint usuario_id FK
        bigint emisor_id FK
        bytea token_hash UK
    }
    sesiones {
        bigint id PK
        bigint usuario_id FK
        bytea token_hash UK
    }
    bitacora {
        bigint id PK
        bigint actor_id FK
        bigint usuario_afectado_id FK
    }
    archivos {
        bigint id PK
        text clave_almacenamiento UK
    }
    estudiante_apoderado {
        bigint id PK
        bigint estudiante_id FK
        bigint persona_id FK
        bigint verificado_por FK
        bigint evidencia_id FK
    }
    personas ||..o{ documentos_identidad : "persona_id"
    personas ||..o| estudiantes : "persona_id"
    personas ||..o| docentes : "persona_id"
    personas ||..o| usuarios : "persona_id"
    usuarios ||--o{ usuario_roles : "usuario_id"
    roles ||--o{ usuario_roles : "rol_id"
    roles ||--o{ rol_permisos : "rol_id"
    permisos ||--o{ rol_permisos : "permiso_id"
    usuarios ||..o{ tokens_acceso : "usuario_id"
    usuarios |o..o{ tokens_acceso : "emisor_id"
    usuarios ||..o{ sesiones : "usuario_id"
    usuarios |o..o{ bitacora : "actor_id"
    usuarios |o..o{ bitacora : "usuario_afectado_id"
    estudiantes ||..o{ estudiante_apoderado : "estudiante_id"
    personas ||..o{ estudiante_apoderado : "persona_id"
    usuarios |o..o{ estudiante_apoderado : "verificado_por"
    archivos |o..o{ estudiante_apoderado : "evidencia_id"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `documentos_identidad` | `persona_id` | `personas` | `id` |
| `estudiantes` | `persona_id` | `personas` | `id` |
| `docentes` | `persona_id` | `personas` | `id` |
| `usuarios` | `persona_id` | `personas` | `id` |
| `usuario_roles` | `usuario_id` | `usuarios` | `id` |
| `usuario_roles` | `rol_id` | `roles` | `id` |
| `rol_permisos` | `rol_id` | `roles` | `id` |
| `rol_permisos` | `permiso_id` | `permisos` | `id` |
| `tokens_acceso` | `usuario_id` | `usuarios` | `id` |
| `tokens_acceso` | `emisor_id` | `usuarios` | `id` |
| `sesiones` | `usuario_id` | `usuarios` | `id` |
| `bitacora` | `actor_id` | `usuarios` | `id` |
| `bitacora` | `usuario_afectado_id` | `usuarios` | `id` |
| `estudiante_apoderado` | `estudiante_id` | `estudiantes` | `id` |
| `estudiante_apoderado` | `persona_id` | `personas` | `id` |
| `estudiante_apoderado` | `verificado_por` | `usuarios` | `id` |
| `estudiante_apoderado` | `evidencia_id` | `archivos` | `id` |

## 02 Año escolar y matrícula

**10 tablas propias · Migración 001.** La sección pertenece a un grado y año. La matrícula identifica al estudiante durante el año y conserva sus cambios de sección mediante vigencias.

Conecta con [01 Identidad y acceso](#01-identidad-y-acceso).

```mermaid
erDiagram
    direction LR
    anios_academicos {
        bigint id PK
        smallint anio UK
    }
    bimestres {
        bigint id PK
        bigint anio_id FK
    }
    calendario_escolar {
        bigint anio_id PK,FK
        date fecha PK
    }
    niveles {
        bigint id PK
        text codigo UK
    }
    grados {
        bigint id PK
        bigint nivel_id FK
    }
    secciones {
        bigint id PK
        bigint anio_id FK
        bigint grado_id FK
    }
    reglas_matricula {
        bigint id PK
        bigint anio_id FK
        bigint grado_id FK
    }
    matriculas {
        bigint id PK
        bigint estudiante_id FK
        bigint anio_id FK
        bigint grado_id FK
        bigint regla_id FK
        text tipo_ingreso FK
        bigint registrado_por FK
    }
    matricula_secciones {
        bigint id PK
        bigint matricula_id FK
        bigint seccion_id FK
        bigint anio_id FK
        bigint grado_id FK
        bigint registrado_por FK
    }
    movimientos_matricula {
        bigint id PK
        bigint matricula_id FK
        bigint evidencia_id FK
        bigint registrado_por FK
    }
    ext_archivos
    ext_estudiantes
    ext_usuarios
    anios_academicos ||..o{ bimestres : "anio_id"
    anios_academicos ||--o{ calendario_escolar : "anio_id"
    niveles ||..o{ grados : "nivel_id"
    anios_academicos ||..o{ secciones : "anio_id"
    grados ||..o{ secciones : "grado_id"
    anios_academicos ||..o{ reglas_matricula : "anio_id"
    grados ||..o{ reglas_matricula : "grado_id"
    ext_estudiantes ||..o{ matriculas : "estudiante_id"
    anios_academicos ||..o{ matriculas : "anio_id"
    grados ||..o{ matriculas : "grado_id"
    ext_usuarios ||..o{ matriculas : "registrado_por"
    reglas_matricula ||..o{ matriculas : "regla_id + anio_id + grado_id + tipo_ingreso"
    ext_usuarios ||..o{ matricula_secciones : "registrado_por"
    matriculas ||..o{ matricula_secciones : "matricula_id + anio_id + grado_id"
    secciones ||..o{ matricula_secciones : "seccion_id + anio_id + grado_id"
    matriculas ||..o{ movimientos_matricula : "matricula_id"
    ext_archivos |o..o{ movimientos_matricula : "evidencia_id"
    ext_usuarios ||..o{ movimientos_matricula : "registrado_por"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `bimestres` | `anio_id` | `anios_academicos` | `id` |
| `calendario_escolar` | `anio_id` | `anios_academicos` | `id` |
| `grados` | `nivel_id` | `niveles` | `id` |
| `secciones` | `anio_id` | `anios_academicos` | `id` |
| `secciones` | `grado_id` | `grados` | `id` |
| `reglas_matricula` | `anio_id` | `anios_academicos` | `id` |
| `reglas_matricula` | `grado_id` | `grados` | `id` |
| `matriculas` | `estudiante_id` | `estudiantes` | `id` |
| `matriculas` | `anio_id` | `anios_academicos` | `id` |
| `matriculas` | `grado_id` | `grados` | `id` |
| `matriculas` | `registrado_por` | `usuarios` | `id` |
| `matriculas` | `regla_id, anio_id, grado_id, tipo_ingreso` | `reglas_matricula` | `id, anio_id, grado_id, tipo_ingreso` |
| `matricula_secciones` | `registrado_por` | `usuarios` | `id` |
| `matricula_secciones` | `matricula_id, anio_id, grado_id` | `matriculas` | `id, anio_id, grado_id` |
| `matricula_secciones` | `seccion_id, anio_id, grado_id` | `secciones` | `id, anio_id, grado_id` |
| `movimientos_matricula` | `matricula_id` | `matriculas` | `id` |
| `movimientos_matricula` | `evidencia_id` | `archivos` | `id` |
| `movimientos_matricula` | `registrado_por` | `usuarios` | `id` |

## 03 Expediente y documentos institucionales

**6 tablas propias · Migración 001.** El expediente conserva archivos del alumno. Las comunicaciones y aceptaciones apuntan a la versión exacta del documento institucional.

Conecta con [01 Identidad y acceso](#01-identidad-y-acceso), [02 Año escolar y matrícula](#02-año-escolar-y-matrícula).

```mermaid
erDiagram
    direction LR
    tipos_documento {
        bigint id PK
        text codigo UK
    }
    requisitos_matricula {
        bigint regla_id PK,FK
        bigint tipo_documento_id PK,FK
    }
    documentos_expediente {
        bigint id PK
        bigint estudiante_id FK
        bigint matricula_id FK
        bigint tipo_documento_id FK
        bigint archivo_id FK
        bigint cargado_por FK
        bigint revisado_por FK
    }
    documentos_institucionales {
        bigint id PK
        bigint anio_id FK
        bigint archivo_id FK
    }
    comunicaciones_documento {
        bigint id PK
        bigint documento_id FK
        bigint destinatario_id FK
        bigint evidencia_id FK
        bigint registrado_por FK
    }
    aceptaciones_documento {
        bigint id PK
        bigint matricula_id FK
        bigint grado_id FK
        bigint documento_id FK
        bigint anio_id FK
        bigint firmante_id FK
        bigint evidencia_id FK
    }
    ext_anios_academicos
    ext_archivos
    ext_estudiantes
    ext_matriculas
    ext_personas
    ext_reglas_matricula
    ext_usuarios
    ext_reglas_matricula ||--o{ requisitos_matricula : "regla_id"
    tipos_documento ||--o{ requisitos_matricula : "tipo_documento_id"
    ext_estudiantes ||..o{ documentos_expediente : "estudiante_id"
    tipos_documento ||..o{ documentos_expediente : "tipo_documento_id"
    ext_archivos ||..o{ documentos_expediente : "archivo_id"
    ext_usuarios ||..o{ documentos_expediente : "cargado_por"
    ext_usuarios |o..o{ documentos_expediente : "revisado_por"
    ext_matriculas |o..o{ documentos_expediente : "matricula_id + estudiante_id"
    ext_anios_academicos ||..o{ documentos_institucionales : "anio_id"
    ext_archivos ||..o{ documentos_institucionales : "archivo_id"
    documentos_institucionales ||..o{ comunicaciones_documento : "documento_id"
    ext_personas |o..o{ comunicaciones_documento : "destinatario_id"
    ext_archivos |o..o{ comunicaciones_documento : "evidencia_id"
    ext_usuarios ||..o{ comunicaciones_documento : "registrado_por"
    ext_personas ||..o{ aceptaciones_documento : "firmante_id"
    ext_archivos |o..o{ aceptaciones_documento : "evidencia_id"
    ext_matriculas ||..o{ aceptaciones_documento : "matricula_id + anio_id + grado_id"
    documentos_institucionales ||..o{ aceptaciones_documento : "documento_id + anio_id"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `requisitos_matricula` | `regla_id` | `reglas_matricula` | `id` |
| `requisitos_matricula` | `tipo_documento_id` | `tipos_documento` | `id` |
| `documentos_expediente` | `estudiante_id` | `estudiantes` | `id` |
| `documentos_expediente` | `tipo_documento_id` | `tipos_documento` | `id` |
| `documentos_expediente` | `archivo_id` | `archivos` | `id` |
| `documentos_expediente` | `cargado_por` | `usuarios` | `id` |
| `documentos_expediente` | `revisado_por` | `usuarios` | `id` |
| `documentos_expediente` | `matricula_id, estudiante_id` | `matriculas` | `id, estudiante_id` |
| `documentos_institucionales` | `anio_id` | `anios_academicos` | `id` |
| `documentos_institucionales` | `archivo_id` | `archivos` | `id` |
| `comunicaciones_documento` | `documento_id` | `documentos_institucionales` | `id` |
| `comunicaciones_documento` | `destinatario_id` | `personas` | `id` |
| `comunicaciones_documento` | `evidencia_id` | `archivos` | `id` |
| `comunicaciones_documento` | `registrado_por` | `usuarios` | `id` |
| `aceptaciones_documento` | `firmante_id` | `personas` | `id` |
| `aceptaciones_documento` | `evidencia_id` | `archivos` | `id` |
| `aceptaciones_documento` | `matricula_id, anio_id, grado_id` | `matriculas` | `id, anio_id, grado_id` |
| `aceptaciones_documento` | `documento_id, anio_id` | `documentos_institucionales` | `id, anio_id` |

## 04 Tesorería escolar

**16 tablas propias · Migración 001.** La cuota pertenece a una matrícula. Las aplicaciones distribuyen un pago entre cuotas y los recibos internos se numeran por serie.

Conecta con [01 Identidad y acceso](#01-identidad-y-acceso), [02 Año escolar y matrícula](#02-año-escolar-y-matrícula), [03 Expediente y documentos institucionales](#03-expediente-y-documentos-institucionales).

```mermaid
erDiagram
    direction LR
    conceptos_cobro {
        text codigo PK
    }
    planes_cobro {
        bigint id PK
        bigint anio_id FK
        bigint grado_id FK
        bigint condiciones_id FK
    }
    tramos_plan_cobro {
        bigint id PK
        bigint plan_id FK
        bigint anio_id FK
        bigint grado_id FK
        text concepto FK
    }
    responsables_economicos {
        bigint id PK
        bigint matricula_id FK
        bigint persona_id FK
    }
    obligaciones_ingreso {
        bigint id PK
        bigint estudiante_id FK,UK
        bigint matricula_ingreso_id FK
        bigint condiciones_id FK
    }
    cuotas {
        bigint id PK
        bigint matricula_id FK
        bigint estudiante_id FK
        bigint tramo_id FK
        bigint anio_id FK
        bigint grado_id FK
        text concepto FK
        bigint obligacion_ingreso_id FK
    }
    ajustes_cuota {
        bigint id PK
        bigint cuota_id FK
        bigint autorizado_por FK
    }
    cajas {
        bigint id PK
        text nombre UK
    }
    sesiones_caja {
        bigint id PK
        bigint caja_id FK
        bigint operador_id FK
    }
    pagos {
        bigint id PK
        uuid clave_idempotencia UK
        bigint sesion_caja_id FK
        bigint registrado_por FK
        bigint pagante_persona_id FK
    }
    aplicaciones_pago {
        bigint id PK
        bigint pago_id FK
        bigint cuota_id FK
    }
    reversiones_pago {
        bigint id PK
        bigint pago_id FK,UK
        bigint autorizado_por FK
    }
    devoluciones {
        bigint id PK
        bigint pago_id FK
        bigint aplicacion_id FK
        bigint sesion_caja_id FK
        bigint evidencia_id FK
        bigint autorizado_por FK
    }
    series_recibos {
        bigint id PK
        text codigo UK
    }
    recibos_caja {
        bigint id PK
        bigint pago_id FK,UK
        bigint serie_id FK
        bigint emitido_por FK
    }
    comprobantes_externos {
        bigint id PK
        bigint pago_id FK
        bigint archivo_id FK
    }
    ext_anios_academicos
    ext_archivos
    ext_documentos_institucionales
    ext_grados
    ext_matriculas
    ext_personas
    ext_usuarios
    ext_anios_academicos ||..o{ planes_cobro : "anio_id"
    ext_grados ||..o{ planes_cobro : "grado_id"
    ext_documentos_institucionales |o..o{ planes_cobro : "condiciones_id + anio_id"
    conceptos_cobro ||..o{ tramos_plan_cobro : "concepto"
    planes_cobro ||..o{ tramos_plan_cobro : "plan_id + anio_id + grado_id"
    ext_matriculas ||..o{ responsables_economicos : "matricula_id"
    ext_personas |o..o{ responsables_economicos : "persona_id"
    ext_documentos_institucionales ||..o{ obligaciones_ingreso : "condiciones_id"
    ext_matriculas ||..o| obligaciones_ingreso : "matricula_ingreso_id + estudiante_id"
    ext_matriculas ||..o{ cuotas : "matricula_id + anio_id + grado_id"
    ext_matriculas ||..o{ cuotas : "matricula_id + estudiante_id"
    tramos_plan_cobro ||..o{ cuotas : "tramo_id + anio_id + grado_id + concepto"
    obligaciones_ingreso |o..o{ cuotas : "obligacion_ingreso_id + estudiante_id"
    cuotas ||..o{ ajustes_cuota : "cuota_id"
    ext_usuarios ||..o{ ajustes_cuota : "autorizado_por"
    cajas ||..o{ sesiones_caja : "caja_id"
    ext_usuarios ||..o{ sesiones_caja : "operador_id"
    sesiones_caja |o..o{ pagos : "sesion_caja_id"
    ext_usuarios ||..o{ pagos : "registrado_por"
    ext_personas |o..o{ pagos : "pagante_persona_id"
    pagos ||..o{ aplicaciones_pago : "pago_id"
    cuotas ||..o{ aplicaciones_pago : "cuota_id"
    pagos ||..o| reversiones_pago : "pago_id"
    ext_usuarios ||..o{ reversiones_pago : "autorizado_por"
    pagos ||..o{ devoluciones : "pago_id"
    sesiones_caja |o..o{ devoluciones : "sesion_caja_id"
    ext_archivos |o..o{ devoluciones : "evidencia_id"
    ext_usuarios ||..o{ devoluciones : "autorizado_por"
    aplicaciones_pago ||..o{ devoluciones : "aplicacion_id + pago_id"
    pagos ||..o| recibos_caja : "pago_id"
    series_recibos ||..o{ recibos_caja : "serie_id"
    ext_usuarios ||..o{ recibos_caja : "emitido_por"
    pagos ||..o{ comprobantes_externos : "pago_id"
    ext_archivos |o..o{ comprobantes_externos : "archivo_id"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `planes_cobro` | `anio_id` | `anios_academicos` | `id` |
| `planes_cobro` | `grado_id` | `grados` | `id` |
| `planes_cobro` | `condiciones_id, anio_id` | `documentos_institucionales` | `id, anio_id` |
| `tramos_plan_cobro` | `concepto` | `conceptos_cobro` | `codigo` |
| `tramos_plan_cobro` | `plan_id, anio_id, grado_id` | `planes_cobro` | `id, anio_id, grado_id` |
| `responsables_economicos` | `matricula_id` | `matriculas` | `id` |
| `responsables_economicos` | `persona_id` | `personas` | `id` |
| `obligaciones_ingreso` | `condiciones_id` | `documentos_institucionales` | `id` |
| `obligaciones_ingreso` | `matricula_ingreso_id, estudiante_id` | `matriculas` | `id, estudiante_id` |
| `cuotas` | `matricula_id, anio_id, grado_id` | `matriculas` | `id, anio_id, grado_id` |
| `cuotas` | `matricula_id, estudiante_id` | `matriculas` | `id, estudiante_id` |
| `cuotas` | `tramo_id, anio_id, grado_id, concepto` | `tramos_plan_cobro` | `id, anio_id, grado_id, concepto` |
| `cuotas` | `obligacion_ingreso_id, estudiante_id` | `obligaciones_ingreso` | `id, estudiante_id` |
| `ajustes_cuota` | `cuota_id` | `cuotas` | `id` |
| `ajustes_cuota` | `autorizado_por` | `usuarios` | `id` |
| `sesiones_caja` | `caja_id` | `cajas` | `id` |
| `sesiones_caja` | `operador_id` | `usuarios` | `id` |
| `pagos` | `sesion_caja_id` | `sesiones_caja` | `id` |
| `pagos` | `registrado_por` | `usuarios` | `id` |
| `pagos` | `pagante_persona_id` | `personas` | `id` |
| `aplicaciones_pago` | `pago_id` | `pagos` | `id` |
| `aplicaciones_pago` | `cuota_id` | `cuotas` | `id` |
| `reversiones_pago` | `pago_id` | `pagos` | `id` |
| `reversiones_pago` | `autorizado_por` | `usuarios` | `id` |
| `devoluciones` | `pago_id` | `pagos` | `id` |
| `devoluciones` | `sesion_caja_id` | `sesiones_caja` | `id` |
| `devoluciones` | `evidencia_id` | `archivos` | `id` |
| `devoluciones` | `autorizado_por` | `usuarios` | `id` |
| `devoluciones` | `aplicacion_id, pago_id` | `aplicaciones_pago` | `id, pago_id` |
| `recibos_caja` | `pago_id` | `pagos` | `id` |
| `recibos_caja` | `serie_id` | `series_recibos` | `id` |
| `recibos_caja` | `emitido_por` | `usuarios` | `id` |
| `comprobantes_externos` | `pago_id` | `pagos` | `id` |
| `comprobantes_externos` | `archivo_id` | `archivos` | `id` |

## 05 Currículo y cursos

**10 tablas propias · Migración 002.** El plan asigna materias y competencias a un grado. Los cursos se abren para una sección con una versión vigente del plan.

Conecta con [02 Año escolar y matrícula](#02-año-escolar-y-matrícula).

```mermaid
erDiagram
    direction LR
    areas_curriculares {
        bigint id PK
        text codigo UK
    }
    competencias {
        bigint id PK
        bigint area_id FK
    }
    capacidades {
        bigint id PK
        bigint competencia_id FK
    }
    asignaturas {
        bigint id PK
        bigint area_id FK
        text codigo UK
    }
    planes_estudio {
        bigint id PK
        bigint anio_id FK
        bigint grado_id FK
    }
    plan_asignaturas {
        bigint plan_id PK,FK
        bigint asignatura_id PK,FK
    }
    plan_competencias {
        bigint plan_id PK,FK
        bigint competencia_id PK,FK
    }
    asignatura_competencias {
        bigint plan_id PK,FK
        bigint asignatura_id PK,FK
        bigint competencia_id PK,FK
    }
    seccion_planes_estudio {
        bigint id PK
        bigint seccion_id FK
        bigint plan_id FK
        bigint anio_id FK
        bigint grado_id FK
    }
    cursos_seccion {
        bigint id PK
        bigint seccion_plan_id FK
        bigint plan_id FK
        bigint seccion_id FK
        bigint asignatura_id FK
    }
    ext_anios_academicos
    ext_grados
    ext_secciones
    areas_curriculares |o..o{ competencias : "area_id"
    competencias ||..o{ capacidades : "competencia_id"
    areas_curriculares |o..o{ asignaturas : "area_id"
    ext_anios_academicos ||..o{ planes_estudio : "anio_id"
    ext_grados ||..o{ planes_estudio : "grado_id"
    planes_estudio ||--o{ plan_asignaturas : "plan_id"
    asignaturas ||--o{ plan_asignaturas : "asignatura_id"
    planes_estudio ||--o{ plan_competencias : "plan_id"
    competencias ||--o{ plan_competencias : "competencia_id"
    plan_asignaturas ||--o{ asignatura_competencias : "plan_id + asignatura_id"
    plan_competencias ||--o{ asignatura_competencias : "plan_id + competencia_id"
    ext_secciones ||..o{ seccion_planes_estudio : "seccion_id + anio_id + grado_id"
    planes_estudio ||..o{ seccion_planes_estudio : "plan_id + anio_id + grado_id"
    seccion_planes_estudio ||..o{ cursos_seccion : "seccion_plan_id + plan_id + seccion_id"
    plan_asignaturas ||..o{ cursos_seccion : "plan_id + asignatura_id"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `competencias` | `area_id` | `areas_curriculares` | `id` |
| `capacidades` | `competencia_id` | `competencias` | `id` |
| `asignaturas` | `area_id` | `areas_curriculares` | `id` |
| `planes_estudio` | `anio_id` | `anios_academicos` | `id` |
| `planes_estudio` | `grado_id` | `grados` | `id` |
| `plan_asignaturas` | `plan_id` | `planes_estudio` | `id` |
| `plan_asignaturas` | `asignatura_id` | `asignaturas` | `id` |
| `plan_competencias` | `plan_id` | `planes_estudio` | `id` |
| `plan_competencias` | `competencia_id` | `competencias` | `id` |
| `asignatura_competencias` | `plan_id, asignatura_id` | `plan_asignaturas` | `plan_id, asignatura_id` |
| `asignatura_competencias` | `plan_id, competencia_id` | `plan_competencias` | `plan_id, competencia_id` |
| `seccion_planes_estudio` | `seccion_id, anio_id, grado_id` | `secciones` | `id, anio_id, grado_id` |
| `seccion_planes_estudio` | `plan_id, anio_id, grado_id` | `planes_estudio` | `id, anio_id, grado_id` |
| `cursos_seccion` | `seccion_plan_id, plan_id, seccion_id` | `seccion_planes_estudio` | `id, plan_id, seccion_id` |
| `cursos_seccion` | `plan_id, asignatura_id` | `plan_asignaturas` | `plan_id, asignatura_id` |

## 06 Docentes y horarios

**4 tablas propias · Migración 002.** Una asignación vincula docente y curso. Los bloques son recurrentes y las sesiones registran fechas concretas.

Conecta con [01 Identidad y acceso](#01-identidad-y-acceso), [05 Currículo y cursos](#05-currículo-y-cursos).

```mermaid
erDiagram
    direction LR
    asignaciones_docentes {
        bigint id PK
        bigint curso_id FK
        bigint docente_id FK
    }
    aulas {
        bigint id PK
        text codigo UK
    }
    bloques_horario {
        bigint id PK
        bigint curso_id FK
        bigint asignacion_id FK
        bigint seccion_id FK
        bigint docente_id FK
        bigint aula_id FK
    }
    sesiones_clase {
        bigint id PK
        bigint curso_id FK
        bigint seccion_id FK
        bigint bloque_id FK
        bigint asignacion_id FK
        bigint docente_id FK
        bigint aula_id FK
    }
    ext_cursos_seccion
    ext_docentes
    ext_cursos_seccion ||..o{ asignaciones_docentes : "curso_id"
    ext_docentes ||..o{ asignaciones_docentes : "docente_id"
    aulas |o..o{ bloques_horario : "aula_id"
    ext_cursos_seccion ||..o{ bloques_horario : "curso_id + seccion_id"
    asignaciones_docentes ||..o{ bloques_horario : "asignacion_id + curso_id + docente_id"
    aulas |o..o{ sesiones_clase : "aula_id"
    ext_cursos_seccion ||..o{ sesiones_clase : "curso_id + seccion_id"
    bloques_horario |o..o{ sesiones_clase : "bloque_id + curso_id"
    asignaciones_docentes ||..o{ sesiones_clase : "asignacion_id + curso_id + docente_id"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `asignaciones_docentes` | `curso_id` | `cursos_seccion` | `id` |
| `asignaciones_docentes` | `docente_id` | `docentes` | `id` |
| `bloques_horario` | `aula_id` | `aulas` | `id` |
| `bloques_horario` | `curso_id, seccion_id` | `cursos_seccion` | `id, seccion_id` |
| `bloques_horario` | `asignacion_id, curso_id, docente_id` | `asignaciones_docentes` | `id, curso_id, docente_id` |
| `sesiones_clase` | `aula_id` | `aulas` | `id` |
| `sesiones_clase` | `curso_id, seccion_id` | `cursos_seccion` | `id, seccion_id` |
| `sesiones_clase` | `bloque_id, curso_id` | `bloques_horario` | `id, curso_id` |
| `sesiones_clase` | `asignacion_id, curso_id, docente_id` | `asignaciones_docentes` | `id, curso_id, docente_id` |

## 07 Evaluación bimestral

**3 tablas propias · Migración 002.** La nota relaciona matrícula, bimestre y competencia. El cierre organiza la publicación por sección y las revisiones conservan rectificaciones.

Conecta con [01 Identidad y acceso](#01-identidad-y-acceso), [02 Año escolar y matrícula](#02-año-escolar-y-matrícula), [05 Currículo y cursos](#05-currículo-y-cursos).

```mermaid
erDiagram
    direction LR
    cierres_evaluacion {
        bigint id PK
        bigint seccion_id FK
        bigint bimestre_id FK
        bigint anio_id FK
        bigint grado_id FK
        bigint responsable_id FK
    }
    calificaciones_competencia {
        bigint id PK
        bigint matricula_id FK
        bigint bimestre_id FK
        bigint competencia_id FK
        bigint plan_id FK
        bigint cierre_id FK
        bigint anio_id FK
        bigint grado_id FK
        bigint autor_id FK
    }
    revisiones_calificacion {
        bigint id PK
        bigint calificacion_id FK
        bigint autor_id FK
    }
    ext_bimestres
    ext_matriculas
    ext_plan_competencias
    ext_planes_estudio
    ext_secciones
    ext_usuarios
    ext_usuarios ||..o{ cierres_evaluacion : "responsable_id"
    ext_bimestres ||..o{ cierres_evaluacion : "bimestre_id + anio_id"
    ext_secciones ||..o{ cierres_evaluacion : "seccion_id + anio_id + grado_id"
    ext_usuarios ||..o{ calificaciones_competencia : "autor_id"
    ext_matriculas ||..o{ calificaciones_competencia : "matricula_id + anio_id + grado_id"
    ext_planes_estudio ||..o{ calificaciones_competencia : "plan_id + anio_id + grado_id"
    ext_plan_competencias ||..o{ calificaciones_competencia : "plan_id + competencia_id"
    cierres_evaluacion ||..o{ calificaciones_competencia : "cierre_id + bimestre_id + anio_id + grado_id"
    calificaciones_competencia ||..o{ revisiones_calificacion : "calificacion_id"
    ext_usuarios ||..o{ revisiones_calificacion : "autor_id"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `cierres_evaluacion` | `responsable_id` | `usuarios` | `id` |
| `cierres_evaluacion` | `bimestre_id, anio_id` | `bimestres` | `id, anio_id` |
| `cierres_evaluacion` | `seccion_id, anio_id, grado_id` | `secciones` | `id, anio_id, grado_id` |
| `calificaciones_competencia` | `autor_id` | `usuarios` | `id` |
| `calificaciones_competencia` | `matricula_id, anio_id, grado_id` | `matriculas` | `id, anio_id, grado_id` |
| `calificaciones_competencia` | `plan_id, anio_id, grado_id` | `planes_estudio` | `id, anio_id, grado_id` |
| `calificaciones_competencia` | `plan_id, competencia_id` | `plan_competencias` | `plan_id, competencia_id` |
| `calificaciones_competencia` | `cierre_id, bimestre_id, anio_id, grado_id` | `cierres_evaluacion` | `id, bimestre_id, anio_id, grado_id` |
| `revisiones_calificacion` | `calificacion_id` | `calificaciones_competencia` | `id` |
| `revisiones_calificacion` | `autor_id` | `usuarios` | `id` |

## 08 Exportación SIAGIE

**3 tablas propias · Migración 002.** La plantilla corresponde a una sección y bimestre. El mapeo identifica el par de columnas de cada competencia.

Conecta con [01 Identidad y acceso](#01-identidad-y-acceso), [02 Año escolar y matrícula](#02-año-escolar-y-matrícula), [05 Currículo y cursos](#05-currículo-y-cursos).

```mermaid
erDiagram
    direction LR
    plantillas_siagie {
        bigint id PK
        bigint archivo_id FK
        bigint seccion_id FK
        bigint bimestre_id FK
        bigint anio_id FK
        bigint grado_id FK
    }
    mapeos_siagie {
        bigint id PK
        bigint plantilla_id FK
        bigint competencia_id FK
    }
    exportaciones_siagie {
        bigint id PK
        bigint plantilla_id FK
        bigint seccion_id FK
        bigint bimestre_id FK
        bigint solicitado_por FK
        bigint resultado_archivo_id FK
    }
    ext_archivos
    ext_bimestres
    ext_competencias
    ext_secciones
    ext_usuarios
    ext_archivos ||..o{ plantillas_siagie : "archivo_id"
    ext_secciones ||..o{ plantillas_siagie : "seccion_id + anio_id + grado_id"
    ext_bimestres ||..o{ plantillas_siagie : "bimestre_id + anio_id"
    plantillas_siagie ||..o{ mapeos_siagie : "plantilla_id"
    ext_competencias ||..o{ mapeos_siagie : "competencia_id"
    ext_usuarios ||..o{ exportaciones_siagie : "solicitado_por"
    ext_archivos |o..o{ exportaciones_siagie : "resultado_archivo_id"
    plantillas_siagie ||..o{ exportaciones_siagie : "plantilla_id + seccion_id + bimestre_id"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `plantillas_siagie` | `archivo_id` | `archivos` | `id` |
| `plantillas_siagie` | `seccion_id, anio_id, grado_id` | `secciones` | `id, anio_id, grado_id` |
| `plantillas_siagie` | `bimestre_id, anio_id` | `bimestres` | `id, anio_id` |
| `mapeos_siagie` | `plantilla_id` | `plantillas_siagie` | `id` |
| `mapeos_siagie` | `competencia_id` | `competencias` | `id` |
| `exportaciones_siagie` | `solicitado_por` | `usuarios` | `id` |
| `exportaciones_siagie` | `resultado_archivo_id` | `archivos` | `id` |
| `exportaciones_siagie` | `plantilla_id, seccion_id, bimestre_id` | `plantillas_siagie` | `id, seccion_id, bimestre_id` |

## 09 Asistencia y QR

**9 tablas propias · Migración 003.** La lectura QR identifica a la persona. La asistencia oficial se registra contra una jornada o sesión y admite una justificación auditada.

Conecta con [01 Identidad y acceso](#01-identidad-y-acceso), [02 Año escolar y matrícula](#02-año-escolar-y-matrícula), [06 Docentes y horarios](#06-docentes-y-horarios).

```mermaid
erDiagram
    direction LR
    politicas_asistencia {
        bigint id PK
        bigint anio_id FK
    }
    jornadas_seccion {
        bigint id PK
        bigint seccion_id FK
        bigint anio_id FK
        bigint grado_id FK
        bigint politica_id FK
        text alcance FK
    }
    jornadas_docente {
        bigint id PK
        bigint docente_id FK
        bigint anio_id FK
        bigint politica_id FK
        text alcance FK
    }
    lectores_qr {
        bigint id PK
        text codigo UK
    }
    credenciales_qr {
        bigint id PK
        bigint persona_id FK
        bytea token_hash UK
        bigint emitida_por FK
        bigint revocada_por FK
    }
    marcaciones {
        bigint id PK
        uuid evento_uuid UK
        bigint persona_id FK
        bigint credencial_id FK
        bigint lector_id FK
        bigint actor_id FK
    }
    asistencia_estudiantes {
        bigint id PK
        bigint matricula_id FK
        bigint matricula_seccion_id FK
        bigint jornada_id FK
        bigint sesion_id FK
        bigint entrada_id FK
        bigint salida_id FK
        bigint registrado_por FK
    }
    asistencia_docentes {
        bigint id PK
        bigint jornada_id FK,UK
        bigint entrada_id FK
        bigint salida_id FK
        bigint registrado_por FK
    }
    justificaciones_asistencia {
        bigint id PK
        bigint asistencia_estudiante_id FK
        bigint asistencia_docente_id FK
        bigint solicitada_por FK
        bigint evidencia_id FK
        bigint resuelta_por FK
    }
    ext_anios_academicos
    ext_archivos
    ext_docentes
    ext_matricula_secciones
    ext_matriculas
    ext_personas
    ext_secciones
    ext_sesiones_clase
    ext_usuarios
    ext_anios_academicos ||..o{ politicas_asistencia : "anio_id"
    ext_secciones ||..o{ jornadas_seccion : "seccion_id + anio_id + grado_id"
    politicas_asistencia |o..o{ jornadas_seccion : "politica_id + anio_id + alcance"
    ext_docentes ||..o{ jornadas_docente : "docente_id"
    ext_anios_academicos ||..o{ jornadas_docente : "anio_id"
    politicas_asistencia |o..o{ jornadas_docente : "politica_id + anio_id + alcance"
    ext_personas ||..o{ credenciales_qr : "persona_id"
    ext_usuarios ||..o{ credenciales_qr : "emitida_por"
    ext_usuarios |o..o{ credenciales_qr : "revocada_por"
    ext_personas ||..o{ marcaciones : "persona_id"
    lectores_qr |o..o{ marcaciones : "lector_id"
    ext_usuarios ||..o{ marcaciones : "actor_id"
    credenciales_qr |o..o{ marcaciones : "credencial_id + persona_id"
    ext_matriculas ||..o{ asistencia_estudiantes : "matricula_id"
    ext_matricula_secciones ||..o{ asistencia_estudiantes : "matricula_seccion_id"
    jornadas_seccion ||..o{ asistencia_estudiantes : "jornada_id"
    ext_sesiones_clase |o..o{ asistencia_estudiantes : "sesion_id"
    marcaciones |o..o{ asistencia_estudiantes : "entrada_id"
    marcaciones |o..o{ asistencia_estudiantes : "salida_id"
    ext_usuarios ||..o{ asistencia_estudiantes : "registrado_por"
    jornadas_docente ||..o| asistencia_docentes : "jornada_id"
    marcaciones |o..o{ asistencia_docentes : "entrada_id"
    marcaciones |o..o{ asistencia_docentes : "salida_id"
    ext_usuarios ||..o{ asistencia_docentes : "registrado_por"
    asistencia_estudiantes |o..o{ justificaciones_asistencia : "asistencia_estudiante_id"
    asistencia_docentes |o..o{ justificaciones_asistencia : "asistencia_docente_id"
    ext_usuarios ||..o{ justificaciones_asistencia : "solicitada_por"
    ext_archivos |o..o{ justificaciones_asistencia : "evidencia_id"
    ext_usuarios |o..o{ justificaciones_asistencia : "resuelta_por"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `politicas_asistencia` | `anio_id` | `anios_academicos` | `id` |
| `jornadas_seccion` | `seccion_id, anio_id, grado_id` | `secciones` | `id, anio_id, grado_id` |
| `jornadas_seccion` | `politica_id, anio_id, alcance` | `politicas_asistencia` | `id, anio_id, alcance` |
| `jornadas_docente` | `docente_id` | `docentes` | `id` |
| `jornadas_docente` | `anio_id` | `anios_academicos` | `id` |
| `jornadas_docente` | `politica_id, anio_id, alcance` | `politicas_asistencia` | `id, anio_id, alcance` |
| `credenciales_qr` | `persona_id` | `personas` | `id` |
| `credenciales_qr` | `emitida_por` | `usuarios` | `id` |
| `credenciales_qr` | `revocada_por` | `usuarios` | `id` |
| `marcaciones` | `persona_id` | `personas` | `id` |
| `marcaciones` | `lector_id` | `lectores_qr` | `id` |
| `marcaciones` | `actor_id` | `usuarios` | `id` |
| `marcaciones` | `credencial_id, persona_id` | `credenciales_qr` | `id, persona_id` |
| `asistencia_estudiantes` | `matricula_id` | `matriculas` | `id` |
| `asistencia_estudiantes` | `matricula_seccion_id` | `matricula_secciones` | `id` |
| `asistencia_estudiantes` | `jornada_id` | `jornadas_seccion` | `id` |
| `asistencia_estudiantes` | `sesion_id` | `sesiones_clase` | `id` |
| `asistencia_estudiantes` | `entrada_id` | `marcaciones` | `id` |
| `asistencia_estudiantes` | `salida_id` | `marcaciones` | `id` |
| `asistencia_estudiantes` | `registrado_por` | `usuarios` | `id` |
| `asistencia_docentes` | `jornada_id` | `jornadas_docente` | `id` |
| `asistencia_docentes` | `entrada_id` | `marcaciones` | `id` |
| `asistencia_docentes` | `salida_id` | `marcaciones` | `id` |
| `asistencia_docentes` | `registrado_por` | `usuarios` | `id` |
| `justificaciones_asistencia` | `asistencia_estudiante_id` | `asistencia_estudiantes` | `id` |
| `justificaciones_asistencia` | `asistencia_docente_id` | `asistencia_docentes` | `id` |
| `justificaciones_asistencia` | `solicitada_por` | `usuarios` | `id` |
| `justificaciones_asistencia` | `evidencia_id` | `archivos` | `id` |
| `justificaciones_asistencia` | `resuelta_por` | `usuarios` | `id` |

## 10 Planilla docente

**7 tablas propias · Migración 004.** El contrato fija las condiciones. La liquidación mensual incorpora horas aprobadas o sueldo fijo y puede recibir varios abonos.

Conecta con [01 Identidad y acceso](#01-identidad-y-acceso), [06 Docentes y horarios](#06-docentes-y-horarios).

```mermaid
erDiagram
    direction LR
    contratos_docentes {
        bigint id PK
        bigint docente_id FK
        bigint documento_id FK
        bigint registrado_por FK
    }
    horas_docentes {
        bigint id PK
        bigint contrato_id FK
        bigint sesion_id FK
        bigint evidencia_id FK
        bigint registrado_por FK
        bigint resuelto_por FK
    }
    periodos_liquidacion {
        bigint id PK
        date mes UK
        bigint registrado_por FK
        bigint cerrado_por FK
    }
    liquidaciones_docentes {
        bigint id PK
        bigint contrato_id FK
        bigint periodo_id FK
        bigint registrado_por FK
        bigint aprobado_por FK
    }
    detalle_liquidacion_docente {
        bigint id PK
        bigint liquidacion_id FK
        bigint hora_docente_id FK,UK
        bigint registrado_por FK
    }
    pagos_docentes {
        bigint id PK
        bigint liquidacion_id FK
        uuid clave_idempotencia UK
        bigint evidencia_id FK
        bigint registrado_por FK
    }
    reversiones_pago_docente {
        bigint id PK
        bigint pago_id FK,UK
        bigint evidencia_id FK
        bigint autorizado_por FK
    }
    ext_archivos
    ext_docentes
    ext_sesiones_clase
    ext_usuarios
    ext_docentes ||..o{ contratos_docentes : "docente_id"
    ext_archivos |o..o{ contratos_docentes : "documento_id"
    ext_usuarios ||..o{ contratos_docentes : "registrado_por"
    contratos_docentes ||..o{ horas_docentes : "contrato_id"
    ext_sesiones_clase |o..o{ horas_docentes : "sesion_id"
    ext_archivos |o..o{ horas_docentes : "evidencia_id"
    ext_usuarios ||..o{ horas_docentes : "registrado_por"
    ext_usuarios |o..o{ horas_docentes : "resuelto_por"
    ext_usuarios ||..o{ periodos_liquidacion : "registrado_por"
    ext_usuarios |o..o{ periodos_liquidacion : "cerrado_por"
    contratos_docentes ||..o{ liquidaciones_docentes : "contrato_id"
    periodos_liquidacion ||..o{ liquidaciones_docentes : "periodo_id"
    ext_usuarios ||..o{ liquidaciones_docentes : "registrado_por"
    ext_usuarios |o..o{ liquidaciones_docentes : "aprobado_por"
    liquidaciones_docentes ||..o{ detalle_liquidacion_docente : "liquidacion_id"
    horas_docentes |o..o| detalle_liquidacion_docente : "hora_docente_id"
    ext_usuarios ||..o{ detalle_liquidacion_docente : "registrado_por"
    liquidaciones_docentes ||..o{ pagos_docentes : "liquidacion_id"
    ext_archivos |o..o{ pagos_docentes : "evidencia_id"
    ext_usuarios ||..o{ pagos_docentes : "registrado_por"
    pagos_docentes ||..o| reversiones_pago_docente : "pago_id"
    ext_archivos |o..o{ reversiones_pago_docente : "evidencia_id"
    ext_usuarios ||..o{ reversiones_pago_docente : "autorizado_por"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `contratos_docentes` | `docente_id` | `docentes` | `id` |
| `contratos_docentes` | `documento_id` | `archivos` | `id` |
| `contratos_docentes` | `registrado_por` | `usuarios` | `id` |
| `horas_docentes` | `contrato_id` | `contratos_docentes` | `id` |
| `horas_docentes` | `sesion_id` | `sesiones_clase` | `id` |
| `horas_docentes` | `evidencia_id` | `archivos` | `id` |
| `horas_docentes` | `registrado_por` | `usuarios` | `id` |
| `horas_docentes` | `resuelto_por` | `usuarios` | `id` |
| `periodos_liquidacion` | `registrado_por` | `usuarios` | `id` |
| `periodos_liquidacion` | `cerrado_por` | `usuarios` | `id` |
| `liquidaciones_docentes` | `contrato_id` | `contratos_docentes` | `id` |
| `liquidaciones_docentes` | `periodo_id` | `periodos_liquidacion` | `id` |
| `liquidaciones_docentes` | `registrado_por` | `usuarios` | `id` |
| `liquidaciones_docentes` | `aprobado_por` | `usuarios` | `id` |
| `detalle_liquidacion_docente` | `liquidacion_id` | `liquidaciones_docentes` | `id` |
| `detalle_liquidacion_docente` | `hora_docente_id` | `horas_docentes` | `id` |
| `detalle_liquidacion_docente` | `registrado_por` | `usuarios` | `id` |
| `pagos_docentes` | `liquidacion_id` | `liquidaciones_docentes` | `id` |
| `pagos_docentes` | `evidencia_id` | `archivos` | `id` |
| `pagos_docentes` | `registrado_por` | `usuarios` | `id` |
| `reversiones_pago_docente` | `pago_id` | `pagos_docentes` | `id` |
| `reversiones_pago_docente` | `evidencia_id` | `archivos` | `id` |
| `reversiones_pago_docente` | `autorizado_por` | `usuarios` | `id` |

## 11 Reportes y emisiones

**3 tablas propias · Migración 005.** Cada emisión conserva la plantilla y los datos usados. Las consultas de reportes y dashboard leen tablas de otros módulos mediante vistas y funciones.

Conecta con [01 Identidad y acceso](#01-identidad-y-acceso), [02 Año escolar y matrícula](#02-año-escolar-y-matrícula).

```mermaid
erDiagram
    direction LR
    tipos_reporte {
        text codigo PK
        text permiso FK
    }
    plantillas_documento {
        bigint id PK
        text tipo FK
        bigint anio_id FK
        bigint archivo_id FK
        bigint creada_por FK
    }
    documentos_emitidos {
        bigint id PK
        uuid solicitud_uuid UK
        bigint plantilla_id FK
        text tipo FK
        bigint anio_id FK
        text formato FK
        bigint solicitado_por FK
        bigint archivo_id FK,UK
        bigint procesado_por FK
        bigint anulado_por FK
    }
    ext_anios_academicos
    ext_archivos
    ext_permisos
    ext_usuarios
    ext_permisos ||..o{ tipos_reporte : "permiso"
    tipos_reporte ||..o{ plantillas_documento : "tipo"
    ext_anios_academicos ||..o{ plantillas_documento : "anio_id"
    ext_archivos |o..o{ plantillas_documento : "archivo_id"
    ext_usuarios ||..o{ plantillas_documento : "creada_por"
    ext_usuarios ||..o{ documentos_emitidos : "solicitado_por"
    ext_archivos |o..o| documentos_emitidos : "archivo_id"
    ext_usuarios |o..o{ documentos_emitidos : "procesado_por"
    ext_usuarios |o..o{ documentos_emitidos : "anulado_por"
    plantillas_documento ||..o{ documentos_emitidos : "plantilla_id + tipo + anio_id + formato"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `tipos_reporte` | `permiso` | `permisos` | `codigo` |
| `plantillas_documento` | `tipo` | `tipos_reporte` | `codigo` |
| `plantillas_documento` | `anio_id` | `anios_academicos` | `id` |
| `plantillas_documento` | `archivo_id` | `archivos` | `id` |
| `plantillas_documento` | `creada_por` | `usuarios` | `id` |
| `documentos_emitidos` | `solicitado_por` | `usuarios` | `id` |
| `documentos_emitidos` | `archivo_id` | `archivos` | `id` |
| `documentos_emitidos` | `procesado_por` | `usuarios` | `id` |
| `documentos_emitidos` | `anulado_por` | `usuarios` | `id` |
| `documentos_emitidos` | `plantilla_id, tipo, anio_id, formato` | `plantillas_documento` | `id, tipo, anio_id, formato` |

## 12 Cierre anual y mérito

**6 tablas propias · Migración 006.** El resultado anual enlaza la nota publicada o la recuperación aprobada. El mérito apunta al cierre lectivo correspondiente y conserva la referencia oficial.

Conecta con [01 Identidad y acceso](#01-identidad-y-acceso), [02 Año escolar y matrícula](#02-año-escolar-y-matrícula), [05 Currículo y cursos](#05-currículo-y-cursos), [07 Evaluación bimestral](#07-evaluación-bimestral).

```mermaid
erDiagram
    direction LR
    reglas_evaluacion {
        bigint id PK
        bigint anio_id FK
        bigint grado_id FK
        bigint evidencia_id FK
        bigint aprobado_por FK
    }
    cierres_anuales {
        bigint id PK
        bigint matricula_id FK
        bigint anio_id FK
        bigint grado_id FK
        bigint seccion_id FK
        bigint plan_id FK
        bigint regla_id FK
        bigint anterior_id FK
        bigint evidencia_id FK
        bigint registrado_por FK
        bigint aprobado_por FK
    }
    resultados_anuales_competencia {
        bigint id PK
        bigint cierre_anual_id FK
        bigint plan_id FK
        bigint competencia_id FK
        bigint calificacion_id FK
        bigint resultado_anterior_id FK
        bigint recuperacion_id FK
    }
    evaluaciones_recuperacion {
        bigint id PK
        bigint resultado_origen_id FK
        bigint evidencia_id FK
        bigint registrado_por FK
        bigint aprobado_por FK
    }
    publicaciones_merito {
        bigint id PK
        bigint anio_id FK
        bigint grado_id FK
        bigint regla_id FK
        bigint archivo_siagie_id FK
        bigint registrado_por FK
        bigint publicado_por FK
    }
    orden_merito {
        bigint publicacion_id PK,FK
        bigint matricula_id PK,FK
        bigint cierre_anual_id FK
    }
    ext_anios_academicos
    ext_archivos
    ext_calificaciones_competencia
    ext_grados
    ext_matriculas
    ext_plan_competencias
    ext_planes_estudio
    ext_secciones
    ext_usuarios
    ext_anios_academicos ||..o{ reglas_evaluacion : "anio_id"
    ext_grados ||..o{ reglas_evaluacion : "grado_id"
    ext_archivos |o..o{ reglas_evaluacion : "evidencia_id"
    ext_usuarios |o..o{ reglas_evaluacion : "aprobado_por"
    ext_archivos |o..o{ cierres_anuales : "evidencia_id"
    ext_usuarios ||..o{ cierres_anuales : "registrado_por"
    ext_usuarios |o..o{ cierres_anuales : "aprobado_por"
    ext_matriculas ||..o{ cierres_anuales : "matricula_id + anio_id + grado_id"
    ext_secciones ||..o{ cierres_anuales : "seccion_id + anio_id + grado_id"
    ext_planes_estudio ||..o{ cierres_anuales : "plan_id + anio_id + grado_id"
    reglas_evaluacion ||..o{ cierres_anuales : "regla_id + anio_id + grado_id"
    cierres_anuales |o..o{ cierres_anuales : "anterior_id + matricula_id"
    ext_calificaciones_competencia |o..o{ resultados_anuales_competencia : "calificacion_id"
    resultados_anuales_competencia |o..o{ resultados_anuales_competencia : "resultado_anterior_id"
    cierres_anuales ||..o{ resultados_anuales_competencia : "cierre_anual_id + plan_id"
    ext_plan_competencias ||..o{ resultados_anuales_competencia : "plan_id + competencia_id"
    evaluaciones_recuperacion |o..o{ resultados_anuales_competencia : "recuperacion_id"
    resultados_anuales_competencia ||..o{ evaluaciones_recuperacion : "resultado_origen_id"
    ext_archivos |o..o{ evaluaciones_recuperacion : "evidencia_id"
    ext_usuarios ||..o{ evaluaciones_recuperacion : "registrado_por"
    ext_usuarios |o..o{ evaluaciones_recuperacion : "aprobado_por"
    ext_anios_academicos ||..o{ publicaciones_merito : "anio_id"
    ext_grados ||..o{ publicaciones_merito : "grado_id"
    ext_archivos ||..o{ publicaciones_merito : "archivo_siagie_id"
    ext_usuarios ||..o{ publicaciones_merito : "registrado_por"
    ext_usuarios |o..o{ publicaciones_merito : "publicado_por"
    reglas_evaluacion ||..o{ publicaciones_merito : "regla_id + anio_id + grado_id"
    publicaciones_merito ||--o{ orden_merito : "publicacion_id"
    cierres_anuales ||..o{ orden_merito : "cierre_anual_id + matricula_id"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `reglas_evaluacion` | `anio_id` | `anios_academicos` | `id` |
| `reglas_evaluacion` | `grado_id` | `grados` | `id` |
| `reglas_evaluacion` | `evidencia_id` | `archivos` | `id` |
| `reglas_evaluacion` | `aprobado_por` | `usuarios` | `id` |
| `cierres_anuales` | `evidencia_id` | `archivos` | `id` |
| `cierres_anuales` | `registrado_por` | `usuarios` | `id` |
| `cierres_anuales` | `aprobado_por` | `usuarios` | `id` |
| `cierres_anuales` | `matricula_id, anio_id, grado_id` | `matriculas` | `id, anio_id, grado_id` |
| `cierres_anuales` | `seccion_id, anio_id, grado_id` | `secciones` | `id, anio_id, grado_id` |
| `cierres_anuales` | `plan_id, anio_id, grado_id` | `planes_estudio` | `id, anio_id, grado_id` |
| `cierres_anuales` | `regla_id, anio_id, grado_id` | `reglas_evaluacion` | `id, anio_id, grado_id` |
| `cierres_anuales` | `anterior_id, matricula_id` | `cierres_anuales` | `id, matricula_id` |
| `resultados_anuales_competencia` | `calificacion_id` | `calificaciones_competencia` | `id` |
| `resultados_anuales_competencia` | `resultado_anterior_id` | `resultados_anuales_competencia` | `id` |
| `resultados_anuales_competencia` | `cierre_anual_id, plan_id` | `cierres_anuales` | `id, plan_id` |
| `resultados_anuales_competencia` | `plan_id, competencia_id` | `plan_competencias` | `plan_id, competencia_id` |
| `resultados_anuales_competencia` | `recuperacion_id` | `evaluaciones_recuperacion` | `id` |
| `evaluaciones_recuperacion` | `resultado_origen_id` | `resultados_anuales_competencia` | `id` |
| `evaluaciones_recuperacion` | `evidencia_id` | `archivos` | `id` |
| `evaluaciones_recuperacion` | `registrado_por` | `usuarios` | `id` |
| `evaluaciones_recuperacion` | `aprobado_por` | `usuarios` | `id` |
| `publicaciones_merito` | `anio_id` | `anios_academicos` | `id` |
| `publicaciones_merito` | `grado_id` | `grados` | `id` |
| `publicaciones_merito` | `archivo_siagie_id` | `archivos` | `id` |
| `publicaciones_merito` | `registrado_por` | `usuarios` | `id` |
| `publicaciones_merito` | `publicado_por` | `usuarios` | `id` |
| `publicaciones_merito` | `regla_id, anio_id, grado_id` | `reglas_evaluacion` | `id, anio_id, grado_id` |
| `orden_merito` | `publicacion_id` | `publicaciones_merito` | `id` |
| `orden_merito` | `cierre_anual_id, matricula_id` | `cierres_anuales` | `id, matricula_id` |

## 13 Conciliación histórica

**4 tablas propias · Migración 007.** El lote conserva las filas originales. Las decisiones de revisión y sus equivalencias vinculan solo los registros conciliados con el sistema.

Conecta con [01 Identidad y acceso](#01-identidad-y-acceso), [02 Año escolar y matrícula](#02-año-escolar-y-matrícula), [05 Currículo y cursos](#05-currículo-y-cursos).

```mermaid
erDiagram
    direction LR
    lotes_importacion {
        bigint id PK
        bigint creado_por FK
    }
    filas_importacion {
        bigint lote_id PK,FK
        text entidad PK
        text clave_origen PK
    }
    equivalencias_historicas {
        text sistema PK
        text entidad PK,FK
        text clave_origen PK,FK
        bigint lote_id FK
        bigint estudiante_id FK
        bigint docente_id FK
        bigint curso_id FK
        bigint matricula_id FK
    }
    conciliaciones_historicas {
        bigint lote_id PK,FK
        text entidad PK,FK
        text clave_origen PK,FK
        bigint revisada_por FK
    }
    ext_cursos_seccion
    ext_docentes
    ext_estudiantes
    ext_matriculas
    ext_usuarios
    ext_usuarios ||..o{ lotes_importacion : "creado_por"
    lotes_importacion ||--o{ filas_importacion : "lote_id"
    ext_estudiantes |o..o{ equivalencias_historicas : "estudiante_id"
    ext_docentes |o..o{ equivalencias_historicas : "docente_id"
    ext_cursos_seccion |o..o{ equivalencias_historicas : "curso_id"
    ext_matriculas |o..o{ equivalencias_historicas : "matricula_id"
    filas_importacion ||..o{ equivalencias_historicas : "lote_id + entidad + clave_origen"
    ext_usuarios ||..o{ conciliaciones_historicas : "revisada_por"
    filas_importacion ||--o| conciliaciones_historicas : "lote_id + entidad + clave_origen"
```

**Claves foráneas del módulo**

| Tabla origen | Columnas FK | Tabla referenciada | Columnas referenciadas |
|---|---|---|---|
| `lotes_importacion` | `creado_por` | `usuarios` | `id` |
| `filas_importacion` | `lote_id` | `lotes_importacion` | `id` |
| `equivalencias_historicas` | `estudiante_id` | `estudiantes` | `id` |
| `equivalencias_historicas` | `docente_id` | `docentes` | `id` |
| `equivalencias_historicas` | `curso_id` | `cursos_seccion` | `id` |
| `equivalencias_historicas` | `matricula_id` | `matriculas` | `id` |
| `equivalencias_historicas` | `lote_id, entidad, clave_origen` | `filas_importacion` | `lote_id, entidad, clave_origen` |
| `conciliaciones_historicas` | `revisada_por` | `usuarios` | `id` |
| `conciliaciones_historicas` | `lote_id, entidad, clave_origen` | `filas_importacion` | `lote_id, entidad, clave_origen` |

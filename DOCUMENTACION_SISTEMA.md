# Documentación Técnica y Funcional del Sistema (v3.2)
## Sistema de Gestión Escolar (ERP) — Colegio Particular Excelencia Seruna S.R.L.
### Sede Central Juliaca (Jr. 2 de Mayo N.° 374) — Niveles Primaria y Secundaria (y soporte futuro Inicial)

---

## 1. Ficha Técnica y Resumen Ejecutivo

* **Nombre del Sistema:** Sistema de Gestión Escolar / ERP Académico y Administrativo "Excelencia Seruna".
* **Institución:** Colegio Particular Excelencia Seruna S.R.L.
* **Sede Operativa:** Sede Central Juliaca (Jr. 2 de Mayo N.° 374, San Román, Puno).
* **Alcance Académico:** Educación Básica Regular (EBR) — Turno único (Mañana):
  * **Nivel Inicial (futuro):** 3, 4 y 5 años (preparado en esquema e inactivo por defecto).
  * **Nivel Primaria:** 1.° a 6.° grado (Sección A, con aforo base de 30 vacantes por aula).
  * **Nivel Secundaria:** 1.° a 5.° grado (Sección A, con aforo base de 35 vacantes por aula).
* **Tipo de Aplicación:** Plataforma Web Full-Stack Monolítica Modular (Next.js App Router + Pages API + MySQL 8.0).
* **Versión de Base de Datos:** `seruna_db` v3.2 (`database/seruna_db_v3.2_completa.sql` — 42 tablas, 5 Stored Procedures, 7 Triggers, 11 Vistas, sin EVENTs).
* **Propósito del Sistema:** Centralizar y automatizar los procesos académicos, financieros y administrativos del colegio: matrícula formal (incluyendo traslados de entrada y salida), cobranza de cuota de ingreso, matrícula y pensiones, evaluación bimestral por capacidades según CNEB/SIAGIE (`C`, `B`, `A`, `AD`), planilla docente (sueldo fijo y por horas), asistencia por código QR (estudiantes y docentes), expediente digital, incidencias disciplinarias, auditoría, reportes PDF/Excel y portal dedicado para apoderados.

---

## 2. Arquitectura del Sistema

El sistema implementa una **Arquitectura en Capas Basada en Monolito Modular** sobre **Next.js 15**, unificando la interfaz de usuario (App Router), la capa de servicios REST (actualmente en `pages/api/*` y en evolución hacia los nuevos módulos de v3.2) y la persistencia transaccional en **MySQL 8.0** mediante pool de conexiones (`mysql2/promise`).

### 2.1 Diagrama de Arquitectura en Capas (v3.2)

```mermaid
flowchart TD
    subgraph Cliente["1. Capa de Presentación (Frontend / Cliente)"]
        Browser["Navegador Web (Desktop / Tablet / Móvil)"]
        UI_Admin["Portal Administrador (/admin/*)"]
        UI_Docente["Portal Docente (/teacher/*)"]
        UI_Estudiante["Portal Estudiante (/student/*)"]
        UI_Apoderado["Portal Apoderado (/apoderado/* — v3.2)"]
        UI_Public["Landing & Auth (/login, /forgot-password, /reset-password)"]
    end

    subgraph Enrutamiento["2. Capa de Enrutamiento y Sesión"]
        AppRouter["Next.js App Router & Layouts"]
        AuthSession["Sesión con Cookies HttpOnly (auth_token)"]
        RBAC["Control de Acceso por Roles (admin, docente, estudiante, apoderado)"]
    end

    subgraph LogicaNegocio["3. Capa de Servicios API y Lógica de Negocio"]
        API_Auth["Auth & Bitácora (/api/login, /api/logout, /api/user)"]
        API_Matriculas["Matrículas, Traslados y Grados"]
        API_Finanzas["Cuotas, Pagos y Planilla Docente"]
        API_Notas["Calificaciones CNEB (C/B/A/AD) y SIAGIE"]
        API_Asistencia["Asistencia QR (Estudiantes/Docentes) & Licencias"]
        API_Docs["Generación de Documentos PDF/Excel y Reportes"]
        Service_AI["Google Genkit AI SDK"]
    end

    subgraph Persistencia["4. Capa de Datos e Infraestructura"]
        PoolMySQL["Pool MySQL (src/lib/db.ts — mysql2/promise)"]
        DB_MySQL[("MySQL 8.0: seruna_db v3.2\n42 Tablas | 5 SPs | 7 Triggers | 11 Views")]
        StorageExt["Almacenamiento Externo (Cloudinary / S3 / R2)\nSolo URLs en BD"]
    end

    Browser --> UI_Public
    Browser --> UI_Admin
    Browser --> UI_Docente
    Browser --> UI_Estudiante
    Browser --> UI_Apoderado

    UI_Public --> AppRouter
    UI_Admin --> AppRouter
    UI_Docente --> AppRouter
    UI_Estudiante --> AppRouter
    UI_Apoderado --> AppRouter

    AppRouter --> AuthSession --> RBAC
    RBAC --> API_Auth
    RBAC --> API_Matriculas
    RBAC --> API_Finanzas
    RBAC --> API_Notas
    RBAC --> API_Asistencia
    RBAC --> API_Docs

    API_Notas -.-> Service_AI
    API_Docs -.-> StorageExt
    API_Matriculas -.-> StorageExt

    API_Auth --> PoolMySQL
    API_Matriculas --> PoolMySQL
    API_Finanzas --> PoolMySQL
    API_Notas --> PoolMySQL
    API_Asistencia --> PoolMySQL
    API_Docs --> PoolMySQL

    PoolMySQL --> DB_MySQL
```

### 2.2 Principios de Diseño Arquitectónico

1. **Separación por Rol (4 Actores):** `admin`, `docente`, `estudiante` y `apoderado`. El apoderado tiene permisos granulares por hijo (`puede_ver_pagos`, `puede_ver_notas`, `puede_ver_asistencia`, `puede_ver_obs`).
2. **Soft Delete Transversal:** Las entidades críticas (`usuarios`, `estudiantes`, `profesores`, `apoderados`) no se eliminan físicamente; utilizan `deleted_at` junto con el procedimiento `sp_soft_delete_usuario` y las vistas `v_*_activos`.
3. **Reglas Financieras y Académicas en Motor de BD:** Validaciones críticas (`matrícula <= pensión`, `tipo_contrato`, rangos de bimestre/mes) viven como `CHECK` constraints, `GENERATED ALWAYS AS` columns, Stored Procedures y Triggers directamente en MySQL 8.0.
4. **Auditoría Automática:** Cambios en cuotas, anulaciones de pagos, modificaciones de notas y acciones administrativas de cuentas quedan registrados en `auditoria_financiera`, `historial_cuotas`, `historial_calificaciones` y `bitacora_usuarios`.
5. **Almacenamiento Descentralizado:** La base de datos nunca guarda binarios; almacena únicamente `url_archivo` o `foto_url` apuntando a almacenamiento externo (Cloudinary / S3 / MinIO / R2).

---

## 3. Stack Tecnológico

Basado en [`package.json`](file:///d:/W_ARCH/CONCURSO%20DE%20PROYECOS%202025%20-%20I/PROJECT%20-%20CRS/proyecto-U/package.json):

| Capa / Dominio | Tecnología / Librería | Versión | Propósito en el Sistema |
| :--- | :--- | :--- | :--- |
| **Framework Core** | **Next.js** | `^15.3.3` | Framework full-stack con App Router y Pages API. |
| **Lenguaje** | **TypeScript** | `^5` | Tipado estático para modelos, hooks, APIs y UI. |
| **Librería UI** | **React** | `^18.3.1` | Construcción de interfaces interactivas. |
| **Estilos y UI** | **Tailwind CSS + Radix UI** | `^3.4.17` / `^1.x` | Diseño responsivo y componentes accesibles (`src/components/ui`). |
| **Formularios** | **React Hook Form + Zod** | `^7.54.2` / `^3.24.2` | Validación tipada de formularios y payloads. |
| **Gráficos BI** | **Recharts** | `^2.15.1` | Gráficos e indicadores KPI del dashboard. |
| **Generación PDF** | **jsPDF + jspdf-autotable + html2canvas** | `^2.5.1` / `^3.8.2` | Emisión de boletas, recibos, constancias, reportes y carnets. |
| **Base de Datos** | **MySQL** | `8.0` | Motor relacional transaccional (`seruna_db` v3.2). |
| **Conector BD** | **mysql2/promise** | `^3.14.1` | Pool de conexiones asíncrono en `src/lib/db.ts`. |
| **Seguridad** | **bcrypt / bcryptjs** | `^6.0.0` / `^3.0.2` | Hashing de contraseñas. |
| **Multimedia** | **Cloudinary SDK** | `^2.2.0` | Gestión externa de imágenes y archivos. |
| **IA (Opcional)** | **Google Genkit AI** | `^1.8.0` | Asistencia inteligente en retroalimentación (`src/ai/`). |

---

## 4. Módulos del Sistema y Funcionalidades por Rol

### 4.1 Portal Administrador (`/admin/*`)
* **Dashboard KPI (`v_dashboard_kpi`, `v_ocupacion_aulas`, `v_cobros_mes_actual`):** Estudiantes activos, docentes activos, asistencia/tardanzas del día, ingresos del mes, cuotas vencidas, nuevos ingresos y % de ocupación por aula.
* **Matrículas y Traslados:** Registro anual por grado/sección, manejo de alumnos nuevos, promoción, reingreso, `traslado_entrada` (con `mes_inicio_cobro` y `notas_bimestres_ant` en JSON) y `traslado_salida`/retiro.
* **Cobranzas y Caja:** Cuota de ingreso (solo nuevos), matrícula (≤ pensión) y pensiones mensuales; registro de pagos parciales o totales (`efectivo`, `transferencia`, `yape`, `plin`) con número de recibo correlativo, control de morosos (`v_morosos`) y auditoría.
* **Planilla Docente:** Gestión de contratos (`sueldo_fijo` o `por_horas`), aprobación mensual de horas dictadas y registro de pagos netos.
* **Gestión de Usuarios y Bitácora:** Altas, bajas lógicas (`sp_soft_delete_usuario`), reseteo de contraseñas, permisos granulares por módulo (`permisos`) y trazabilidad en `bitacora_usuarios`.
* **Configuración Institucional y Anual:** Datos del colegio (`configuracion_colegio`), montos anuales (`anio_escolar_config`), grados/aforos (`grados_secciones`) y áreas/capacidades SIAGIE.
* **Expediente Digital y Documentos:** Carga de documentos del alumno (`documentos_estudiante`) e historial de reportes PDF/Excel emitidos (`documentos_generados`).

### 4.2 Portal Docente (`/teacher/*`)
* **Calificaciones CNEB por Capacidades:** Registro bimestral (1 a 4) con escala literal **`C`, `B`, `A`, `AD`** por cada capacidad de las 13 áreas curriculares SIAGIE + `conclusion_desc`, con historial automático de cambios.
* **Asistencia e Incidencias:** Marcación propia (QR/manual), consulta de asistencia de aula, registro de observaciones académicas (`observaciones_estudiantes`) e incidencias disciplinarias (`incidencias_estudiantes`).
* **LMS / Aulas Virtuales:** Gestión de cursos, tareas, entregas con retroalimentación y anuncios de curso.

### 4.3 Portal Estudiante (`/student/*`)
* **Académico y LMS:** Consulta de cursos inscritos, tareas pendientes, entregas, calificaciones bimestrales y recordatorios.
* **Asistencia y Licencias:** Visualización de su historial de entrada/salida, QR de identificación y solicitudes de licencia.

### 4.4 Portal Apoderado (`/apoderado/*` — Nuevo en v3.2)
* **Multihijo con Permisos Granulares:** Acceso filtrado según `apoderado_estudiante` (`puede_ver_pagos`, `puede_ver_notas`, `puede_ver_asistencia`, `puede_ver_obs`).
* **Estado de Cuenta y Alertas:** Consulta de cuotas pendientes, vencidas y pagos realizados; recepción de notificaciones consolidadas generadas por `sp_procesar_cuotas_vencidas()`.
* **Seguimiento Escolar:** Boleta de notas (`v_boleta_notas`), asistencia diaria, observaciones docentes e incidencias notificadas.

---

## 5. Estado de Endpoints API y Migración

> [!NOTE]
> El código actual en `pages/api/*` y `src/hooks/*` fue construido originalmente sobre el esquema antiguo de 24 tablas. Al migrar sobre la rama `feat/seruna-v3`, los endpoints existentes deben adaptarse progresivamente al esquema `seruna_db` v3.2.

* **Endpoints actuales en `pages/api/`:** `login.ts`, `logout.ts`, `admin/`, `estudiantes/`, `maestros/`, `clases/`, `cursos/`, `asignaturas/`, `calificaciones/`, `asistencia/`, `entregas/`, `horarios/`, `comunicados/`, `configuracion/`, `notices/`, `permisos/`, `programas-estudio/`, `retroalimentacion/`, `student-dashboard/`, `teacher-dashboard/`, `user/`.
* **Nuevos módulos de API requeridos para v3.2:**
  * `/api/matriculas` (alta, traslados, retiro/anulación de cuotas vía `sp_generar_cuotas_matricula`).
  * `/api/cobranzas` (cuotas, pagos vía `sp_registrar_pago_estudiante`, morosos).
  * `/api/planilla-docente` (contratos, aprobación de horas, pagos docentes).
  * `/api/asistencia-qr` (validación y marcación vía `sp_registrar_asistencia_qr`).
  * `/api/apoderado/*` (resumen por hijo, notas, pagos, asistencia, notificaciones).
  * `/api/reportes/*` (boletas SIAGIE, constancias, recibos y registro en `documentos_generados`).

---

## 6. Modelo de Datos `seruna_db` v3.2

Fuente autorizada: [`database/seruna_db_v3.2_completa.sql`](file:///d:/W_ARCH/CONCURSO%20DE%20PROYECOS%202025%20-%20I/PROJECT%20-%20CRS/proyecto-U/database/seruna_db_v3.2_completa.sql).

### 6.1 Inventario de Tablas por Dominio (42 Tablas)

| Dominio | Tablas | Descripción clave |
| :--- | :--- | :--- |
| **Configuración** | `configuracion_colegio`, `anio_escolar_config`, `grados_secciones` | Datos institucionales (RUC, logo, firma), montos anuales (`matrícula <= pensión`, incluye `inicial`) y aulas con `capacidad_max > 0`. |
| **Actores y Seguridad** | `usuarios`, `estudiantes`, `profesores`, `apoderados`, `apoderado_estudiante`, `permisos`, `bitacora_usuarios` | 4 roles (`admin`, `docente`, `estudiante`, `apoderado`), soft delete (`deleted_at` + `activo = 0`), vínculo apoderado-hijo y bitácora admin. |
| **Currículo y Notas (CNEB)** | `areas_curriculares`, `capacidades_area`, `cursos`, `calificaciones`, `historial_calificaciones` | 13 áreas SIAGIE (1 área = 1 curso unificado en `cursos`), 1–4 capacidades por área, notas `C/B/A/AD` por bimestre (1–4) y trazabilidad de cambios. |
| **Matrículas y Cobranzas** | `matriculas`, `cuotas_estudiante`, `historial_cuotas`, `pagos_estudiantes`, `auditoria_financiera` | Soporte de `traslado_entrada`/`traslado_salida`, `cuota_ingreso` solo nuevos, `estado` separado de `es_vencida`, abonos validados, recibos únicos y auditoría JSON. |
| **Planilla Docente** | `contratos_docentes`, `horas_docentes`, `pagos_docentes` | Contratos `sueldo_fijo` o `por_horas`, flujo de aprobación de horas y cálculo de `monto_neto`. |
| **Asistencia y Biometría** | `tokens_qr`, `registros_asistencia`, `asistencia_docentes`, `perfiles_biometricos` | Marcación `entrada`/`salida` por QR para alumnos y docentes; `perfiles_biometricos` lista (`activo = 0`) para reconocimiento facial futuro. |
| **Expediente y Conducta** | `documentos_estudiante`, `incidencias_estudiantes`, `observaciones_estudiantes`, `solicitudes_licencia_estudiantes` | Documentos escaneados del alumno, libro disciplinario, observaciones visibles al apoderado y licencias. |
| **LMS (Aulas Virtuales)** | `estudiantes_cursos`, `tareas`, `entregas`, `anuncios_cursos` | Tareas, entregas y anuncios enlazados directamente al curso oficial (`cursos`). |
| **Comunicación y Docs** | `comunicados`, `eventos_escolares`, `avisos`, `recordatorios`, `actividades_recientes`, `notificaciones`, `documentos_generados` | Comunicación institucional, alertas consolidadas para apoderados y registro de PDFs/Excel generados. |

### 6.2 Stored Procedures (5)

| Procedimiento | Propósito |
| :--- | :--- |
| `sp_generar_cuotas_matricula(p_id_matricula, p_anio)` | Idempotente (`INSERT IGNORE` + `uk_cuota_unica`). Valida año y `mes_inicio` (1–12); soporta `inicial`, `primaria` y `secundaria`. |
| `sp_registrar_pago_estudiante(...)` | Transaccional (`FOR UPDATE`): valida monto > 0 y saldo pendiente, y genera recibo único `REC-YYYY-XXXXXXX` vía `LAST_INSERT_ID()`. |
| `sp_registrar_asistencia_qr(p_token_hash, p_tipo)` | Valida el token SHA-256 activo y registra entrada/salida en `registros_asistencia` o `asistencia_docentes` evitando duplicados en el día. |
| `sp_soft_delete_usuario(p_id_usuario, p_id_admin, p_motivo)` | Marca `deleted_at = NOW()` y `activo = 0` en `usuarios` y en su perfil (`estudiantes`/`profesores`/`apoderados`), dejando registro en `bitacora_usuarios`. |
| `sp_procesar_cuotas_vencidas()` | Reemplaza a los `EVENT`s (para compatibilidad phpMyAdmin/hosting). Marca `es_vencida = 1` sin perder `pagado_parcial` y genera 1 notificación diaria consolidada por apoderado. |

### 6.3 Triggers (7)

| Trigger | Tabla / Evento | Acción |
| :--- | :--- | :--- |
| `tr_anular_cuotas_al_retirar` | `matriculas` (`AFTER UPDATE`) | Anula pensiones futuras del **mismo año** (`anio = NEW.anio`) cuando el alumno pasa a `retirado` o `trasladado_salida`. |
| `tr_actualizar_estado_cuota` | `pagos_estudiantes` (`AFTER INSERT`) | Recalcula suma de pagos no anulados y actualiza la cuota a `pagado_parcial` o `pagado` (limpiando `es_vencida`). |
| `tr_recalcular_cuota_al_anular` | `pagos_estudiantes` (`AFTER UPDATE`) | Si un pago pasa a `anulado = 1`, recalcula pagos válidos y devuelve la cuota a `pagado_parcial` o `pendiente` (y actualiza `es_vencida`). |
| `tr_audit_cuota_update` | `cuotas_estudiante` (`BEFORE UPDATE`) | Guarda snapshot JSON en `auditoria_financiera` y detalle campo a campo en `historial_cuotas`. |
| `tr_audit_pago_anulado` | `pagos_estudiantes` (`BEFORE UPDATE`) | Registra en `auditoria_financiera` cualquier anulación de recibo. |
| `tr_historial_calificacion` | `calificaciones` (`BEFORE UPDATE`) | Guarda nota/conclusión anterior y nueva en `historial_calificaciones`. |
| `tr_log_password_change` | `usuarios` (`AFTER UPDATE`) | Registra actualización de contraseña en `actividades_recientes`. |

### 6.4 Vistas (11) y Proceso Periódico

* **Vistas de Soft Delete:** `v_usuarios_activos`, `v_estudiantes_activos`, `v_profesores_activos`, `v_apoderados_activos` (filtran `deleted_at IS NULL` y `activo = 1`).
* **Vistas Operativas y de Reporte:** `v_historial_escolar`, `v_cobros_mes_actual` (suma pagos reales abonados en `pagos_estudiantes`), `v_morosos`, `v_boleta_notas`.
* **Vistas Analíticas / KPI (compatibles con Data Mart Kimball):** `v_dashboard_kpi`, `v_ocupacion_aulas` (usa `capacidad_max`), `v_rendimiento_academico`.
* **Proceso periódico de vencimientos:** el backend Next.js invoca periódicamente `CALL sp_procesar_cuotas_vencidas()` (en lugar de `CREATE EVENT`, evitando errores `#130` en XAMPP/phpMyAdmin y restricciones de privilegios en hosting).

---

## 7. Flujos Operativos Principales (v3.2)

1. **Matrícula y Traslado de Entrada:** Se crea el registro en `matriculas` (`nuevo`, `promocion`, `reingreso` o `traslado_entrada`). Para traslados se indica `colegio_origen`, `codigo_modular_origen`, `bimestre_ingreso`, `mes_inicio_cobro` y `notas_bimestres_ant`. Luego `sp_generar_cuotas_matricula` genera únicamente las cuotas correspondientes de forma idempotente.
2. **Retiro / Traslado de Salida:** Al actualizar `matriculas.estado` a `retirado` o `trasladado_salida`, el trigger `tr_anular_cuotas_al_retirar` anula automáticamente las pensiones de meses posteriores del mismo año.
3. **Cobro en Caja y Anulación:** Se invoca `sp_registrar_pago_estudiante`; el trigger `tr_actualizar_estado_cuota` cambia el estado de la cuota (`pagado_parcial` / `pagado`), y si se anula un recibo, `tr_recalcular_cuota_al_anular` recalcula el estado real.
4. **Evaluación Bimestral SIAGIE:** El docente asignado en `cursos` registra `C/B/A/AD` y conclusión descriptiva por capacidad. Las boletas se consultan desde `v_boleta_notas`.
5. **Control de Asistencia por QR:** El lector envía el hash SHA-256 a `sp_registrar_asistencia_qr`, registrando entrada o salida diaria para estudiantes o docentes.

---

## 8. Configuración y Despliegue de la Nueva BD

1. **Crear la base de datos en MySQL 8.0 (solo instalación inicial):**
   ```bash
   mysql -u root -p < database/seruna_db_v3.2_completa.sql
   ```
2. **Configurar variables de entorno (`.env`):** apuntar `DB_NAME=seruna_db` y las credenciales de MySQL en `src/lib/db.ts`.
3. **Ajustes obligatorios pre-producción:**
   * Reemplazar el `password_hash` placeholder de `admin@seruna.edu.pe` por un hash `bcrypt` real.
   * Actualizar `configuracion_colegio` con el RUC, código modular, dirección y firma/sello reales.
   * Verificar montos de `anio_escolar_config` (2026) y aforos `capacidad_max` en `grados_secciones`.
4. **Ejecución en desarrollo:**
   ```bash
   npm install
   npm run dev
   ```

---

## 9. Matriz de Reglas de Negocio Garantizadas

| Regla de Negocio | Mecanismo en `seruna_db` v3.2 |
| :--- | :--- |
| Matrícula no puede superar la pensión mensual (D.S. N.° 004-98-ED) | `CHECK` constraints `chk_matricula_inicial`, `chk_matricula_primaria` y `chk_matricula_secundaria` en `anio_escolar_config`. |
| Cuota de ingreso solo para alumnos nuevos | Validación condicional en `sp_generar_cuotas_matricula` (`tipo_ingreso = 'nuevo' AND cuota_ingreso_aplicada = 1`) + idempotencia con `uk_cuota_unica`. |
| Contrato docente consistente con su modalidad | `CHECK` `chk_sueldo_o_tarifa` en `contratos_docentes`. |
| Escala literal CNEB obligatoria | `ENUM('C','B','A','AD')` en `calificaciones` y `CHECK (bimestre BETWEEN 1 AND 4)`. |
| Cero duplicidad de asistencia diaria por tipo | `UNIQUE KEY uk_asist_est (id_estudiante, fecha, tipo)` y `uk_asist_doc (id_profesor, fecha, tipo)`. |
| Trazabilidad de cambios financieros y académicos | Triggers `tr_audit_cuota_update`, `tr_audit_pago_anulado`, `tr_recalcular_cuota_al_anular` y `tr_historial_calificacion`. |
| Recuperación ante borrado accidental | Soft delete (`deleted_at` + `activo = 0`) vía `sp_soft_delete_usuario` + vistas `v_*_activos`. |

---

## 10. Plan de Desarrollo por Fases y Guía para Implementación (Codex / Devs)

> [!IMPORTANT]
> **Contexto técnico obligatorio antes de editar código:**
> - **Rama de trabajo:** `feat/seruna-v3` (no modificar `main` directamente).
> - **Base de datos autorizada:** `seruna_db` creada desde [`database/seruna_db_v3.2_completa.sql`](file:///d:/W_ARCH/CONCURSO%20DE%20PROYECOS%202025%20-%20I/PROJECT%20-%20CRS/proyecto-U/database/seruna_db_v3.2_completa.sql).
> - **Desfase actual del código legado:** `src/lib/db.ts` apunta por defecto a `bd_seruna`; `pages/api/login.ts` y `src/hooks/useAuth.tsx` aún usan columnas antiguas (`correo`, `contrasena`, `identificador`, `tema`, rol `'profesor'`). En `seruna_db` v3.2 se usan **`email`**, **`password_hash`**, **`activo = 1`**, **`deleted_at IS NULL`**, enlace por **`id_usuario`** y roles **`admin` | `docente` | `estudiante` | `apoderado`**.
> - **Reglas al escribir endpoints:** usar `v_*_activos` (o filtrar `deleted_at IS NULL AND activo = 1`); delegar lógica crítica a los Stored Procedures (`sp_generar_cuotas_matricula`, `sp_registrar_pago_estudiante`, `sp_registrar_asistencia_qr`, `sp_soft_delete_usuario`, `sp_procesar_cuotas_vencidas`); validar asignación docente-curso antes de insertar calificaciones; guardar solo URLs de archivos en BD.

### Fases de Ejecución

1. **Fase 0 — Conexión y Datos Iniciales:** Configurar `.env` (`DB_NAME=seruna_db`), actualizar `src/lib/db.ts`, reemplazar `password_hash` placeholder de `admin@seruna.edu.pe` por hash `bcrypt` real, actualizar `configuracion_colegio` y `anio_escolar_config`.
2. **Fase 1 — Auth, 4 Roles, Soft Delete y Bitácora:** Adaptar `pages/api/login.ts`, `pages/api/user/*` y `src/hooks/useAuth.tsx` a `seruna_db` v3.2 (incluyendo rol `apoderado` -> `/apoderado/dashboard`); implementar CRUD de usuarios admin con `sp_soft_delete_usuario` y `bitacora_usuarios`, más pantallas de `configuracion_colegio`, `anio_escolar_config` y `grados_secciones`.
3. **Fase 2 — Estudiantes, Apoderados, Matrículas y Traslados:** CRUD de `estudiantes`, `apoderados` y `apoderado_estudiante`; expediente digital (`documentos_estudiante`); flujo de `matriculas` (`nuevo`, `promocion`, `reingreso`, `traslado_entrada` con `mes_inicio_cobro` y `notas_bimestres_ant`) llamando a `sp_generar_cuotas_matricula`; retiros/traslados de salida.
4. **Fase 3 — Módulo Financiero (Cobranzas y Planilla Docente):** Caja y abonos vía `sp_registrar_pago_estudiante`, descuentos/recargos/anulaciones, morosos (`v_morosos`), ejecución periódica de `sp_procesar_cuotas_vencidas()`, y gestión de `contratos_docentes`, `horas_docentes` y `pagos_docentes`.
5. **Fase 4 — Académico CNEB/SIAGIE, Asistencia QR e Incidencias:** Gestión de `cursos` (1 área SIAGIE = 1 curso), registro de `calificaciones` (`C/B/A/AD` por capacidad y bimestre + `conclusion_desc`), carnets y lector QR vía `sp_registrar_asistencia_qr`, `observaciones_estudiantes` e `incidencias_estudiantes`.
6. **Fase 5 — Portal Apoderado y Dashboard KPI:** Vistas en `src/app/apoderado/*` filtradas por permisos granulares + `notificaciones`; dashboard admin con `recharts` conectado a `v_dashboard_kpi`, `v_ocupacion_aulas`, `v_cobros_mes_actual`, `v_morosos` y `v_rendimiento_academico`.
7. **Fase 6 — Documentos PDF/Excel y Verificación:** Generación de boletas (`v_boleta_notas`), constancias, recibos y reportes SIAGIE con membrete de `configuracion_colegio` (`jspdf`, `jspdf-autotable`), registro en `documentos_generados` y validación con `npm run typecheck`, `npm run lint` y `npm run build`.

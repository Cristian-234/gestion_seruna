# Excelencia Seruna | Especificación funcional y técnica

**Versión 1.0 · 17 de noviembre de 2026 · Propuesta para aprobación de Dirección**

Documento de trabajo para construir, probar y operar el nuevo sistema escolar. El modelo de PostgreSQL ya existe; las pantallas, servicios, controles de aplicación y despliegue que se describen aquí son trabajo por implementar. Las fechas, montos, vacantes y reglas de cada año las confirma el colegio.

## 1. Objetivo y alcance

Unificar en un solo sistema la matrícula, la gestión académica, la asistencia y la administración del colegio privado de Juliaca. Se atiende **1.º a 6.º de primaria y 1.º a 5.º de secundaria**. El componente ERP comprende tesorería escolar, liquidación interna de docentes, reportes, documentos e indicadores de gestión.

- El nuevo sistema parte de los datos oficiales que entregue el colegio. El MySQL anterior y su aplicación quedan separados. Las 734 filas del respaldo anterior no se cargan, concilian ni usan como datos de prueba; la migración 007 se conserva como infraestructura inactiva.
- La primera entrega usable cubre acceso, configuración anual, secciones, ficha de estudiante, vínculo de apoderados, matrícula y nómina interna. Los otros módulos se incorporan por entregas verificables.
- Quedan fuera de la primera versión: inicial, academia, otras sedes, reconocimiento facial, pagos en línea, facturación electrónica, integración automática con SIAGIE y declaraciones o cálculos laborales oficiales. El sistema acompaña al SIAGIE; no sustituye sus registros oficiales.

## 2. Usuarios y permisos

| Perfil | Operaciones | Condición de acceso |
| --- | --- | --- |
| Administrador | Apertura anual, matrícula, documentos, habilitación de usuarios, recuperación, bitácora. Según permiso: tesorería, validación académica o planilla. | Dirección, secretaría y caja reciben permisos diferenciados cuando se habiliten esas tareas; no asignar el permiso completo de administrador por defecto a personal operativo. |
| Docente | Horario, grupos asignados, asistencia de aula, registro de logros y retroalimentación. Consulta de su asistencia y horas, cuando se habilite. | Solo cursos, secciones y vigencias asignados; no puede aprobar su propio pago. |
| Estudiante | Horario, notas publicadas, asistencia consolidada y retroalimentación autorizada. | Solo su información. El acceso académico no depende de deuda. |
| Madre, padre o apoderado | Selección de hijo, notas publicadas, asistencia, observaciones compartidas, cuotas y pagos según autorización. | Relación verificada y vigente. Los permisos académico y económico son independientes y se revisan por hijo en cada petición. |

Una persona se registra una sola vez y puede tener varios roles o perfiles. El rol no sustituye el vínculo con el recurso: ser docente no permite calificar otra sección; ser apoderado no permite consultar cualquier matrícula. La migración 001 siembra los cuatro roles básicos; los permisos de operación diferenciados que falten se agregan en migraciones posteriores, antes de abrir el acceso al personal correspondiente.

## 3. Arquitectura y tecnologías

**Decisión propuesta: monolito modular con Next.js.** Un repositorio nuevo y privado contiene interfaz, API y lógica de negocio. Un solo despliegue web atiende al navegador; los informes pesados usan un proceso de trabajos del mismo repositorio cuando se implemente ese módulo. PostgreSQL y el almacenamiento de archivos no se exponen al navegador. Esto mantiene la infraestructura inicial pequeña sin mezclar la lógica de caja, matrícula o evaluación dentro de las pantallas.

```text
Navegador / lector QR -> HTTPS -> proxy -> Next.js (pantallas y API)
                                           -> servicios de negocio -> PostgreSQL
                                           -> trabajos -> generador PDF/XLSX -> archivos privados
```

| Componente | Elección | Uso |
| --- | --- | --- |
| Entorno | **Node.js 24 LTS**, TypeScript estricto, npm con `package-lock.json` | Una versión mayor compartida por desarrollo, CI y servidor. [Node.js LTS](https://nodejs.org/en/about/previous-releases) |
| Frontend | **Next.js 16 App Router + React 19** compatible, **Tailwind CSS 4** | Renderizado en servidor para lectura autenticada; componentes cliente para formularios y escáner. React Hook Form y Zod para formularios; Lucide para iconos y Recharts para gráficos cuando aporten información. [Soporte de Next.js](https://nextjs.org/support-policy) · [Tailwind con Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs) |
| Backend | **Next.js Route Handlers**, TypeScript y validación Zod | API interna del mismo dominio; servicios separados del transporte y de los componentes de interfaz. [Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers) |
| Base de datos | **PostgreSQL 18**, último parche de su rama, `pg` (`node-postgres`), SQL versionado y `btree_gist` | Usar las migraciones, restricciones, funciones y vistas existentes. No generar el esquema mediante un ORM. [PostgreSQL](https://www.postgresql.org/docs/18/) · [Transacciones con `pg`](https://node-postgres.com/features/transactions) |
| Archivos | Almacenamiento privado, Chromium con Playwright para PDF y ExcelJS para Excel interno | Renderizar PDF a partir de HTML de impresión; generar XLSX internos sin usar la plantilla oficial del SIAGIE. Para SIAGIE, conservar el script Python existente. [PDF con Playwright](https://playwright.dev/docs/api/class-page#page-pdf) · [ExcelJS](https://github.com/exceljs/exceljs) |
| Pruebas y entrega | Vitest, Playwright Test, PostgreSQL real en CI, GitHub Actions | Pruebas unitarias, integración de transacciones y recorridos de usuario con datos sintéticos. |
| Operación | VPS Linux de Hostinger, Docker Compose y proxy Caddy con TLS | Servicios web y base en red privada de Compose. Añadir proceso de documentos cuando corresponda. [Compose en producción](https://docs.docker.com/compose/how-tos/production/) |

Estas versiones son para el **proyecto nuevo**, no una orden de actualizar el `package.json` anterior. Fijar los parches soportados y las dependencias compatibles al iniciar el código; reproducir las instalaciones con `npm ci`. Dimensionar la VPS según usuarios concurrentes, generación de archivos, almacenamiento y copias, no por el número de tablas.

## 4. Frontend: pantallas y comportamiento

| Pantalla | Flujo principal |
| --- | --- |
| Acceso y cuenta | Inicio de sesión, invitación de un solo uso, activación, recuperación y cierre de sesión. Administración consulta estado de cuenta y eventos de gestión sin ver credenciales. |
| Inicio administrativo | Filtros de año, nivel, sección y periodo según disponibilidad. Ocupación, vacantes, cobranza, avance de notas y asistencia. Mostrar fecha de corte, denominador y estado sin datos. |
| Configuración anual | Año y fechas → cuatro bimestres → calendario → secciones, turnos y vacantes → reglas y documentos. Borrador, revisión y apertura autorizada. |
| Estudiantes y matrícula | Buscar antes de crear, revisar identidad y apoderado, seleccionar año y grado, verificar expediente y cupo, confirmar sección y emitir ficha o nómina interna. Historial de cambios, retiro y traslado. |
| Gestión académica | Plan de estudios, áreas, competencias, cursos internos, asignaciones docentes, horario por fecha y sección. Registro de notas en grilla por competencia y bimestre, revisión, publicación y rectificación. |
| Asistencia | Lector de puerta con modo entrada/salida; registro manual con motivo. Lista de aula por sección y fecha; bandeja de justificaciones con resolución y trazabilidad. |
| Tesorería | Cuotas por matrícula, selección de aplicación, pago parcial/completo, recibo interno, cierre de caja, devolución o reversión con autorización. |
| Portal familiar y estudiante | Vista móvil, selector de hijo para familia y pestañas de notas, asistencia, observaciones y, cuando corresponda, estado de cuenta. Mostrar solo publicaciones autorizadas. |
| Planilla y reportes | Horas por aprobar, contratos, liquidación por mes, pagos y saldos; emisión y descarga privada de documentos con estado pendiente, emitido o fallido. |

Usar navegación por permisos, formularios con etiquetas y mensajes en español, tablas paginadas y controles accesibles por teclado. Las listas deben distinguir **cargando**, **sin datos**, **sin acceso** y **error**. Los filtros de asistencia y horario envían el `seccion_id` y una fecha, no un texto ambiguo como `2A`. La interfaz muestra fechas opcionales sin intentar formatear `null` ni fechas inválidas; las filas usan identificadores estables y únicos.

## 5. Backend: estructura, API y transacciones

Estructura propuesta para el repositorio nuevo:

```text
src/app/                 pantallas, layouts y api/v1/
src/components/          componentes de interfaz compartidos
src/modules/             identidad, matricula, academico, asistencia, caja, planilla, reportes
src/server/              sesión, autorización, conexión PostgreSQL, archivos y auditoría
database/postgresql/     migraciones SQL versionadas
scripts/                 tareas operativas y exportador SIAGIE
tests/                   integración y recorridos de usuario
```

Un Route Handler autentica, valida el cuerpo y delega en un servicio. El servicio comprueba permisos **y alcance**, aplica reglas de negocio y abre la transacción. El repositorio ejecuta SQL parametrizado mediante un cliente del pool; toda la transacción usa el mismo cliente. Los componentes de servidor pueden llamar servicios directamente sin hacer peticiones a su propia API. No devolver filas completas ni detalles de PostgreSQL al cliente; devolver datos explícitos y mensajes accionables.

| Contrato inicial, bajo `/api/v1` | Validación importante |
| --- | --- |
| `POST /sesiones`, `DELETE /sesiones/actual`, `POST /cuentas/recuperacion` | Respuestas genéricas en acceso y recuperación, límites de intentos, revocación y bitácora. |
| `POST /anios`, `POST /anios/{id}/secciones`, `POST /anios/{id}/apertura` | Borrador primero. Apertura con calendario, bimestres, reglas y secciones revisados. |
| `POST /estudiantes`, `POST /matriculas`, `POST /matriculas/{id}/confirmacion` | El actor sale de la sesión. La confirmación bloquea el registro y valida edad, expediente, cupo y vigencia antes de guardar matrícula, asignación y movimiento juntos. |
| `GET /secciones/{id}/horario`, `GET /secciones/{id}/asistencia` | Verificar asignación y alcance; filtrar por fecha y devolver estados vacíos explícitos. |
| `PUT /matriculas/{id}/calificaciones/{bimestreId}/{competenciaId}` | Docente asignado; guardar borrador, validar escala y proteger notas publicadas. Cierre y rectificación tienen comandos separados. |
| `POST /asistencia/marcaciones`, `POST /pagos`, `POST /documentos` | Reintentos con el mismo UUID o clave de idempotencia, validados según operación. Si una clave existente llega con otros datos, responder conflicto. |
| `GET /familia/hijos/{id}/resumen`, `GET /documentos/{id}/descarga` | Validar relación y permisos actuales, incluso si el documento ya se generó o el usuario conoce su ID. |

Contratos propuestos, aún no implementados. Documentar en OpenAPI al construirlos. Usar `401` sin sesión, `403` sin permiso, `404` si el recurso no es visible, `409` para conflictos de estado/cupo/duplicidad y `422` para validación de datos. Usar fechas civiles `YYYY-MM-DD`, instantes ISO con zona, hora operativa `America/Lima`, importes PEN exactos (decimales como texto en JSON) y serializar IDs `bigint` como texto.

## 6. PostgreSQL: reutilización y trabajo pendiente

La [guía de migraciones](../database/postgresql/README.md) explica la ejecución; el [modelo lógico](modelo-postgresql-excelencia-seruna.md) y el [diagrama entidad-relación](diagrama-entidad-relacion-postgresql.md) detallan el esquema de **95 tablas** creado por los SQL 001 a 007. Son la referencia de datos, no una lista de pantallas terminadas.

| Migración | Qué aporta | Qué implementa la aplicación |
| --- | --- | --- |
| 001 · Identidad, matrícula, expediente y caja | Personas, roles, periodos, secciones con cupos, historial, cuotas y funciones de pago. | Activación/recuperación, apertura anual, control de edad y expediente, confirmación atómica de matrícula, comprobación de reglas de cobro y gestión de caja. |
| 002 · Currículo, horarios y SIAGIE | Competencias, sesiones, calificaciones, publicaciones, plantillas y mapeos. | Pantallas docentes, permisos por asignación, publicación, rectificación, gestión/exportación de cada plantilla y resultado de su carga oficial. |
| 003 · Asistencia | Marcaciones QR/manuales, jornadas, consolidación y justificaciones. | Escáner, credenciales, operación de puerta y aula, consolidación por responsable y flujo de contingencia. |
| 004 · Planilla docente | Contratos, horas, liquidaciones y pagos. | Revisión de horas y prorrateos, autorizaciones y recibos internos. |
| 005 · Reportes | Plantillas, datos de emisión e indicadores. | Generar PDF/XLSX, publicar plantillas, controlar descargas y presentar indicadores con sus cortes. |
| 006 · Cierre anual | Resultados versionados, recuperación, promoción y orden de mérito. | Coordinar decisiones y excepciones aprobadas por Dirección. No inventar promoción, mérito ni actas a partir de promedios simples. |
| 007 · Histórico | Infraestructura aislada para conciliación. | No se activa en esta implementación ni se ejecuta el importador MySQL. |

Antes de habilitar cada flujo, revisar si requiere una **migración adicional**: identificación institucional y códigos modulares por nivel para los reportes, permisos diferenciados, retroalimentación dirigida con audiencia/estado de publicación y posibles reglas o tipos de ingreso no cubiertos, como reincorporación. La observación del expediente y la conclusión descriptiva de una nota no sustituyen la retroalimentación independiente. Si se automatiza la carga de nóminas oficiales, diseñar su preparación y validación sin depender de la conciliación histórica de MySQL. No reescribir los SQL ya aplicados.

**Carga oficial:** solicitar calendario, bimestres, códigos modulares, secciones/cupos, reglas, nómina validada, responsable por operación y formatos que usa el colegio. Configurar primero un año en borrador. Probar en desarrollo una matrícula sintética de cada nivel. Para la carga real, validar por código SIAGIE y documento cuando corresponda; revisar duplicados, fechas y asignaciones, y comparar los totales por sección contra la nómina aprobada. Empezar con una sección de cada nivel. Importar un registro interno no modifica el SIAGIE. Cambios de monto, calendario, currículo y condiciones se configuran por año o versión, sin perder antecedentes.

## 7. Reglas por módulo

- **Matrícula.** Respetar edad al corte, requisitos y vías de regularización o excepción validadas con Dirección. Mantener una matrícula por estudiante y año. Un cambio de sección cierra la vigencia anterior e inicia la nueva sin solaparlas; registrar fecha efectiva, actor y motivo. Conservar la versión de reglamento, contrato y condiciones económicas comunicadas y las aceptaciones que correspondan. [RM N.° 010-2026-MINEDU](https://www.gob.pe/institucion/minedu/normas-legales/7603336-010-2026-minedu) · [Instructivo de matrícula 2027](https://ugelarequipanorte.gob.pe/wp/disposiciones-especificas-para-cada-tipo-de-matricula-para-el-ano-escolar-2027/)
- **Evaluación.** Calificar por **competencia y bimestre** en `AD`, `A`, `B` y `C`. Las capacidades desagregadas pueden servir como evidencias internas si el colegio lo solicita; no equivalen por sí mismas a una columna oficial ni se promedian automáticamente. Distinguir pendiente de no desarrollada, exigir las conclusiones aplicables y publicar solo tras revisar cobertura. La rectificación crea una revisión trazable. Verificar las reglas de promoción y recuperación por año, y cotejar el orden de mérito oficial antes de publicarlo. [RVM N.° 094-2020-MINEDU](https://www.gob.pe/institucion/minedu/normas-legales/541161-094-2020) · [RVM N.° 048-2024-MINEDU](https://www.gob.pe/institucion/minedu/normas-legales/5518274-048-2-24-minedu)
- **Exportación SIAGIE.** Usar el [exportador existente](../scripts/exportar_siagie.py) con la plantilla real descargada para la sección y bimestre. Validar huella SHA-256, códigos de estudiante, nómina y mapeos por hoja. Los códigos con cero inicial son texto. El script completa una copia; la persona autorizada la sube a SIAGIE y registra aceptación o rechazo. El Excel de referencia sirve para verificar el formato, no para inferir el currículo de todos los grados.
- **Asistencia.** Mantener separado el evento de puerta (entrada/salida) de la asistencia consolidada de estudiante o docente. El QR contiene un token opaco, sin DNI ni datos visibles; la BD guarda su huella. Validar lector, operador, estado de credencial y UUID de lectura. Conservar una salida faltante como tal. La alternativa manual requiere hora, actor y motivo; una caída de internet no debe generar una entrada automática ni impedir registrar la incidencia más tarde.
- **Tesorería.** Conceptos directos: cuota de ingreso cuando corresponde, matrícula y pensión. Validar matrícula contra una pensión de referencia y el cronograma aprobado; el flujo ordinario no cobra pensiones antes de fin del mes de servicio. No automatizar excepciones ni mora hasta que las valide el colegio. Permitir selección expresa de cuotas y proponer imputación a vencidas antiguas cuando proceda. Registrar pago, aplicaciones y recibo en una transacción; correlativo interno único y configurable. Correcciones mediante reversión, ajuste o devolución autorizados, sin borrar el original. El recibo se rotula **Recibo de Caja** o **Constancia de Pago**, no documento electrónico SUNAT. No bloquear acceso académico por deuda y mostrar el enlace institucional al Libro de Reclamaciones. [Régimen económico de colegios privados](https://www.gob.pe/32471-instituciones-educativas-privadas-de-educacion-basica-regimen-economico)
- **Planilla.** Versionar condiciones por docente: sueldo fijo mensual o tarifa por unidad de tiempo, incluyendo si la unidad contractual es de 45 o 60 minutos. Las marcaciones QR no son horas pagables automáticamente. Aprobar horas, ajustes y prorrateos antes de liquidar; conservar saldos y pagos parciales. Retenciones, aportes y reportes laborales quedan sujetos a revisión contable antes de incorporarlos.
- **Documentos e indicadores.** Emitir ficha/nómina interna, informe de progreso, asistencia y estado de cuenta a partir de datos autorizados y plantillas versionadas. Conservar filtros, corte, plantilla y archivo emitido. El dashboard separa ocupación y cupos, cobros y saldos vencidos, progreso de notas y jornadas esperadas/consolidadas de alumnos y docentes. Un valor sin denominador se muestra como no disponible, no como 0 %.

## 8. Seguridad, privacidad y archivo

- **Cuentas.** Nunca usar DNI ni año de nacimiento como contraseña. Usar invitaciones o recuperación de un solo uso con vencimiento, entregadas por un canal verificado. Guardar contraseñas con Argon2id; guardar verificadores de sesión y tokens aleatorios como huellas, revocar sesiones en el restablecimiento y registrar las acciones administrativas sin guardar secretos. Cookies `HttpOnly`, `Secure` en HTTPS, `SameSite` explícito y protección CSRF para operaciones de escritura. [OWASP: contraseñas](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) · [Sesiones](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- **Autorización.** Probar permisos en cada llamada del servidor. Usar cuentas PostgreSQL distintas para migración y aplicación; la cuenta de aplicación no es propietaria ni superusuario. Revisar permisos implícitos de `PUBLIC`, incluidos los de ejecución de funciones, y conceder solo lo necesario. No cachear respuestas privadas de un usuario para otros.
- **Archivos.** Validar tamaño y tipo, controlar nombres y rutas, y descargar previa autorización. Guardar evidencias, nóminas, recibos y exportaciones fuera de rutas públicas. Los datos textuales exportados a Excel se escriben como texto, sin convertir entradas del usuario en fórmulas. Logs y pruebas no incluyen DNI, tokens, contraseñas ni documentos de alumnos.
- **Datos de menores.** Dirección define tratamiento, aviso de privacidad, responsables, períodos de conservación, control de accesos y respuesta a incidentes. La nómina real no se sube a GitHub ni se reutiliza en desarrollo. No almacenar fotos ni vectores biométricos para reconocimiento en esta versión; si se evalúa a futuro, revisar necesidad, base jurídica, seguridad y alternativa sin biometría antes de decidir si usar `pgvector`. [Ley 29733 y reglamento](https://www.gob.pe/institucion/minjus/noticias/1067368-ejecutivo-aprueba-nuevo-reglamento-de-la-ley-de-proteccion-de-datos-personales) · [Orientación de la ANPD para colegios](https://www.gob.pe/institucion/minjus/noticias/961170-instituciones-educativas-tienen-la-obligacion-de-informar-adecuadamente-sobre-el-tratamiento-de-datos-personales-de-los-estudiantes)

## 9. Entornos, publicación y mantenimiento

| Entorno | Datos y uso |
| --- | --- |
| Desarrollo local | PostgreSQL independiente, datos sintéticos, `.env.example` sin valores sensibles. pgAdmin o `psql` para inspección, no como interfaz operativa de secretaría. |
| CI y ensayo | PostgreSQL descartable para validar SQL, pruebas con datos ficticios y ensayo de migración/restauración. Credenciales y archivos separados de producción. |
| Producción | VPS con dominio y HTTPS, puertos internos protegidos y PostgreSQL sin puerto público. Volúmenes persistentes, secretos fuera de Git, y administración solo por acceso seguro. |

Aplicar migraciones numeradas en orden y una sola vez por base. En cada entrega verificar destino, versión aplicada, permisos y estado de la migración antes de reintentar. La CI debe ejecutar instalación reproducible, lint, chequeo de tipos, pruebas unitarias, integración sobre PostgreSQL nativo limpio y compilación. El despliegue es aprobado: preservar respaldo, aplicar cambios, iniciar versión nueva y hacer prueba rápida de inicio de sesión y matrícula. Volver a la imagen anterior solo si sigue siendo compatible con el esquema; acordar recuperación de datos antes de cambios incompatibles.

Definir con Dirección cuánto dato se puede perder y cuánto tiempo puede estar caído el sistema. Como punto de partida para el piloto: respaldo diario cifrado de PostgreSQL y archivos, una copia fuera de la VPS, prueba de restauración antes de abrir producción y repetición periódica con evidencia. Medir tiempos de respuesta de las listas y del lector con carga representativa. Vigilar espacio, errores HTTP, conexiones, sesiones de caja pendientes, trabajos fallidos y vigencia del último respaldo. [Herramientas de respaldo PostgreSQL](https://www.postgresql.org/docs/18/backup.html)

## 10. Pruebas de aceptación y plan de entregas

| Área | Casos que deben pasar antes de liberar el módulo |
| --- | --- |
| Acceso | Activación de un uso, recuperación sin revelar cuentas, sesión anterior revocada; docente sin acceso a otra sección, apoderado sin acceso a otro hijo y permisos económicos independientes. |
| Matrícula | Alta de primaria y secundaria; duplicado rechazado; cupo y reserva respetados incluso con dos confirmaciones simultáneas; retiro/cambio conserva el historial; totales coinciden con nómina oficial. |
| Académico y SIAGIE | Horario y asistencia devuelven la sección correcta, incluida `2.º A`; fechas opcionales no rompen la vista. Nota por competencia/bimestre, conclusión cuando corresponde, borrador invisible al portal y XLSX verificado con la plantilla y nómina correctas. |
| Asistencia | Dos reintentos del mismo QR no duplican la marca, credencial revocada se rechaza, falta de salida sigue visible y la justificación conserva su historial. |
| Caja y planilla | Dos reintentos de un pago no generan doble abono; saldo coincide al revertir; usuario con deuda sigue viendo notas. Sueldo fijo y por horas se prueban con ejemplos validados por Tesorería. |
| Documentos y operación | PDF y XLSX legibles, datos correctos al corte, descarga prohibida sin permiso y restauración de BD más archivos verificada. |

1. **Preparación.** Repositorio nuevo, entorno local, migraciones, autenticación y prueba de permisos. Entregable: aplicación vacía reproducible sin conexión a MySQL.
2. **Primer piloto: matrícula.** Año, bimestres, secciones, estudiantes, apoderados, expediente, confirmación y nómina. Entregable: una sección de cada nivel validada por secretaría, con aprobación previa a usar datos reales.
3. **Operación académica y caja.** Cursos, horarios, notas, Excel SIAGIE y tesorería. Se pueden desarrollar en paralelo después de tener matrículas estables. Entregable: publicación de un bimestre y cobro de ensayo comprobados por sus responsables.
4. **Asistencia, portal y reportes.** Apertura gradual tras validar permisos por hijo, operación manual y lector QR, documentos e indicadores. Entregable: recorrido de docente, estudiante y apoderado en escritorio y móvil.
5. **Planilla y cierre anual.** Liquidación interna, pago docente, promoción, recuperación y mérito. Entregable: resultados cotejados con Tesorería y Dirección antes de publicar.

**Para iniciar:** Dirección confirma año objetivo, calendario, cuadro de secciones/cupos y responsable de matrícula. El equipo técnico crea el entorno nuevo y demuestra con dos estudiantes ficticios que se puede abrir el año, confirmar sus matrículas y obtener una nómina por sección. No se requieren aún credenciales del SIAGIE, datos reales de menores ni la compra de la VPS para esta primera prueba local.

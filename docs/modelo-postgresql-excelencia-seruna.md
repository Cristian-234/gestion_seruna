# Modelo lógico de PostgreSQL para Excelencia Seruna

Colegio privado de Juliaca, Educación Básica Regular en Primaria y Secundaria. El modelo cubre gestión académica, secretaría, tesorería, remuneraciones y portal familiar. El año académico organiza la oferta escolar. La matrícula y sus movimientos permiten reconstruir la trayectoria del estudiante.

## Convenciones

- Cada tabla tiene `id` como PK `bigint generated always as identity`, salvo las relaciones cuya PK compuesta se indica. Los campos con sufijo `_id` son FK a la entidad indicada. Los códigos de estudiante, documento, SIAGIE y series son texto para conservar ceros iniciales.
- Usar `date` para días lectivos, `timestamptz` para eventos y `time` para horarios locales. La zona operativa es `America/Lima`. Usar `numeric(12,2)` para importes en PEN y precisión adicional para tarifas por hora.
- Los estados incluyen transiciones autorizadas. Usar `CHECK` para reglas de una fila, FK y claves únicas para integridad, rangos y restricciones de exclusión para vigencias incompatibles, y transacciones con bloqueo para operaciones concurrentes. Los rangos de vigencia se interpretan con inicio incluido y fin excluido.
- El historial académico, financiero y de auditoría usa referencias restrictivas y bajas lógicas o movimientos de reversión. Las tablas de consulta tienen índices sobre sus filtros y FK de acceso frecuente.

## Relaciones principales

```mermaid
erDiagram
    PERSONAS ||--o| USUARIOS : "puede tener cuenta"
    PERSONAS ||--o| ESTUDIANTES : "puede tener perfil"
    PERSONAS ||--o| DOCENTES : "puede tener perfil"
    PERSONAS ||--o{ ESTUDIANTE_APODERADO : "representa"
    ESTUDIANTES ||--o{ ESTUDIANTE_APODERADO : "tiene apoderados"
    USUARIOS ||--o{ USUARIO_ROLES : "recibe roles"
    ROLES ||--o{ USUARIO_ROLES : "se asigna"
    NIVELES ||--o{ GRADOS : "agrupa"
    GRADOS ||--o{ SECCIONES : "se ofrece en"
    ANIOS_ACADEMICOS ||--o{ SECCIONES : "abre"
    ANIOS_ACADEMICOS ||--o{ BIMESTRES : "organiza"
    ANIOS_ACADEMICOS ||--o{ MATRICULAS : "registra"
    ESTUDIANTES ||--o{ MATRICULAS : "se matricula"
    MATRICULAS ||--o{ MATRICULA_SECCIONES : "conserva historial"
    SECCIONES ||--o{ MATRICULA_SECCIONES : "recibe"
    MATRICULAS ||--o{ CALIFICACIONES_COMPETENCIA : "obtiene"
    BIMESTRES ||--o{ CALIFICACIONES_COMPETENCIA : "agrupa"
    MATRICULAS ||--o{ ASISTENCIA_ESTUDIANTES : "tiene"
    MATRICULAS ||--o{ CUOTAS : "genera"
    CUOTAS ||--o{ APLICACIONES_PAGO : "recibe abonos"
    PAGOS ||--o{ APLICACIONES_PAGO : "se distribuye"
    DOCENTES ||--o{ CONTRATOS_DOCENTES : "suscribe"
    CONTRATOS_DOCENTES ||--o{ LIQUIDACIONES_DOCENTES : "se liquida"
```

## Personas, acceso y portal familiar

| Tabla | Datos y relaciones |
|---|---|
| `personas` | Nombres, apellidos, nacimiento, contacto y dirección. El contacto personal puede compartirse. |
| `documentos_identidad` | Persona, tipo, país emisor, número normalizado y fecha de verificación. Único por tipo, país y número. Una persona puede registrarse antes de regularizar su documento. |
| `estudiantes` | Persona única, código interno único, código de estudiante SIAGIE único cuando exista y estado del perfil. |
| `docentes` | Persona única, código de personal único y estado del perfil. |
| `estudiante_apoderado` | Estudiante, persona apoderada, parentesco, vigencia, evidencia de autorización y permisos de consulta académica y económica. Una misma persona puede representar a varios alumnos. |
| `usuarios` | Persona única, usuario de acceso único, correo de recuperación verificado cuando exista, hash de contraseña, estado y última actividad. Los perfiles pueden existir antes de habilitar la cuenta. |
| `roles`, `permisos` | Catálogos de códigos únicos. Roles iniciales Admin, Docente, Alumno y Apoderado. Los permisos describen acciones como cobrar, publicar notas o gestionar cuentas. |
| `usuario_roles`, `rol_permisos` | PK compuestas `(usuario_id, rol_id)` y `(rol_id, permiso_id)`. |
| `tokens_acceso`, `sesiones` | Usuario, hash del token, propósito de activación o recuperación en el primero, emisión, expiración, consumo o revocación y emisor cuando aplique. |
| `bitacora` | Actor, cuenta afectada si corresponde, acción, tipo e ID del registro, fecha, motivo, resultado y cambios permitidos. Inserción controlada, sin contraseñas, tokens ni copias de datos sensibles. |
| `observaciones_estudiante` | Matrícula, autor, texto, visibilidad, estado, publicación y fecha. Separar notas internas y observaciones publicadas a familias. |

La autorización del servidor combina permiso y alcance. El docente consulta sus asignaciones vigentes, el alumno su registro y el apoderado los hijos autorizados. Tesorería y Secretaría pueden recibir permisos operativos específicos. Al completar un restablecimiento se consume el token y se revocan las sesiones anteriores.

## Calendario, matrícula y expediente

| Tabla | Datos y relaciones |
|---|---|
| `anios_academicos` | Año único, inicio, fin y estado borrador, abierto o cerrado. |
| `bimestres` | Año, número del 1 al 4, inicio, fin y ventana de registro. Único por año y número. Fechas dentro del año lectivo y sin superposición. |
| `niveles`, `grados` | Primaria y Secundaria. Grado único por nivel y número. Catálogo inicial de seis grados de Primaria y cinco de Secundaria. |
| `secciones` | Año, grado, nombre, turno, cupo total y reserva de vacantes. Única por año, grado y nombre. El horario y el aula física pueden configurarse por separado. |
| `calendario_escolar` | Año, fecha, tipo de día y descripción. Único por año y fecha. Registra días lectivos, feriados y excepciones. |
| `reglas_matricula` | Año, grado, tipo de ingreso, fechas de solicitud, fecha de corte y parámetros de edad según norma aplicable. Guardar versión y referencia normativa. |
| `matriculas` | Estudiante, año, versión de `reglas_matricula` aplicada, fecha de solicitud y confirmación, tipo de ingreso, estado, actor y referencia SIAGIE si existe. Única por estudiante y año. |
| `matricula_secciones` | Matrícula, sección, inicio, fin, modalidad de vacante cuando corresponda y actor. Vigencias sin solapamiento por matrícula. |
| `movimientos_matricula` | Matrícula, tipo de movimiento, fecha efectiva, motivo, origen o destino cuando corresponda, evidencia y actor. Incluye cambio de sección, traslado, retiro y reincorporación. |
| `tipos_documento`, `requisitos_matricula` | Catálogo documental y requisitos por regla de matrícula con plazo y opción de regularización según el caso. |
| `archivos` | Clave privada de almacenamiento, tipo, tamaño, huella y fecha. Los archivos se sirven tras verificar permisos. |
| `documentos_expediente` | Estudiante, matrícula cuando el documento corresponde a un año, tipo, archivo, revisión, estado, fecha y revisor. Un documento personal puede seguir vigente en años siguientes. |
| `documentos_institucionales` | Año, tipo, versión, archivo, vigencia, publicación y estado. Incluye reglamento interno, contrato y condiciones económicas. |
| `comunicaciones_documento` | Versión, persona destinataria o alcance de difusión, fecha, canal y evidencia. Permite acreditar cuándo se comunicaron las condiciones. |
| `aceptaciones_documento` | Matrícula, versión del documento, persona firmante, fecha, método y evidencia. Registrar también la comunicación de condiciones cuando corresponda. |

Confirmar una matrícula y reservar capacidad en una transacción que bloquee la sección y revalide las vacantes. Un cambio de aula cierra la vigencia anterior y crea otra para la misma matrícula. Los registros vinculados a una fecha usan la sección vigente en esa fecha. Aplicar reglas de edad y reserva según la norma vigente del año y permitir el trámite de excepciones o documentación pendiente cuando corresponda. [RM 010-2026-MINEDU](https://www.gob.pe/institucion/minedu/normas-legales/7603336-010-2026-minedu) · [Orientación de matrícula inclusiva](https://www.minedu.gob.pe/educacionbasicaespecial/pdf/matricula/2026/preguntas-frecuentes.pdf)

## Currículo, horarios y evaluación

| Tabla | Datos y relaciones |
|---|---|
| `areas_curriculares`, `competencias` | Área con código oficial cuando aplique y competencias con códigos de origen. Permitir competencias transversales sin área obligatoria. Conservar versiones del catálogo cuando cambien códigos o significados. |
| `capacidades` | Competencia y catálogo de capacidades para seguimiento pedagógico interno si se usa. |
| `planes_estudio` | Año, grado, versión, estado y vigencia. Publicar una versión antes de asociarla a secciones. |
| `seccion_planes_estudio` | Sección, plan publicado del mismo año y grado, inicio y fin. Permite versionar el plan de la sección con una sola asignación vigente en cada fecha. |
| `asignaturas` | Catálogo de asignaturas y talleres, con área curricular de referencia cuando corresponda. |
| `plan_asignaturas`, `plan_competencias` | Asignaturas de un plan y competencias evaluables de ese plan. Unicidad por plan y asignatura o competencia. |
| `asignatura_competencias` | Relación entre una asignatura del plan y las competencias de ese mismo plan. Varias asignaturas pueden aportar evidencias a la misma competencia. |
| `cursos_seccion` | Asignación de plan a la sección, asignatura de ese mismo plan y estado. Único por asignación de plan y asignatura. |
| `asignaciones_docentes` | Curso de sección, docente, función y vigencia. Permite reemplazos y registra responsabilidades de evaluación. |
| `aulas`, `bloques_horario` | Espacio físico y bloque con curso, asignación, día de semana, inicio, fin y vigencia. Detectar cruces de aula, docente y sección. |
| `sesiones_clase` | Curso, bloque de origen opcional, fecha y horas efectivas, docente y estado. Permite clases reprogramadas y asistencia por sesión. |
| `cierres_evaluacion` | Sección, bimestre, estado, responsable y fechas de cierre y publicación. Único por sección y bimestre. Reapertura autorizada y auditada. |
| `calificaciones_competencia` | Matrícula, bimestre, competencia del plan, cierre responsable, nivel `C/B/A/AD`, conclusión, estado y autor. Un resultado por matrícula, bimestre y competencia del catálogo. La competencia, matrícula y cierre deben pertenecer al plan y año aplicables. |
| `revisiones_calificacion` | Calificación, valor y conclusión anteriores y nuevos, autor, motivo y fecha. Mantiene cambios de resultados publicados. |
| `resultados_anuales_competencia`, `situaciones_finales` | Resultado anual por matrícula y competencia, y situación final por matrícula con regla aplicada, versión, fecha y responsable. |
| `evaluaciones_recuperacion` | Resultado anual de origen, fecha, resultado de recuperación, responsable y evidencia. La revisión conserva el resultado anterior. |
| `reglas_evaluacion`, `orden_merito` | Versión de reglas por año y grado, referencia normativa y parámetros aprobados. El orden de mérito conserva año, grado, matrícula, posición, versión de regla y fecha de cálculo o publicación. |

La calificación corresponde al nivel alcanzado en una competencia. Una competencia por evaluar o aún no desarrollada tiene estado propio. Al cerrar, validar conclusiones para B y C en Primaria y C en Secundaria, y completar la cobertura anual según la norma. Promoción, recuperación, permanencia y orden de mérito requieren reglas versionadas y resultados reproducibles. Los talleres internos pueden publicar resultados propios cuando el colegio los defina. [RVM 094-2020-MINEDU](https://www.gob.pe/institucion/minedu/normas-legales/541161-094-2020) · [RVM 048-2024-MINEDU](https://www.gob.pe/institucion/minedu/normas-legales/5518274-048-2-24-minedu)

Si el alumno cambia de sección durante el bimestre, la calificación sigue vinculada a su matrícula. Al cierre se verifica la sección que aprueba el resultado y se conserva el historial de los docentes que aportaron o rectificaron datos. Usar FK compuestas para las coincidencias de año, plan y grado que deban quedar garantizadas entre tablas.

## Tesorería escolar

| Tabla | Datos y relaciones |
|---|---|
| `conceptos_cobro` | Catálogo controlado para ingreso, matrícula y pensión. |
| `planes_cobro`, `tramos_plan_cobro` | Año, grado, versión, vigencia, estado y condiciones comunicadas. Cada tramo define concepto, monto, número de cuota y mes de servicio cuando aplique, exigibilidad y vencimiento. |
| `responsables_economicos` | Matrícula, persona o entidad responsable, vigencia, documento, razón social y dirección cuando corresponda. El vínculo puede ser distinto del apoderado con acceso académico. |
| `obligaciones_ingreso` | Estudiante único, matrícula de primer ingreso, monto acordado y condiciones. Permite fraccionar una sola obligación si el colegio lo comunica y corresponde. |
| `cuotas` | Matrícula, tramo aplicado, obligación de ingreso cuando corresponda, concepto, monto emitido, mes de servicio y fechas. Clave de origen única para evitar duplicar cuotas al reintentar su generación. |
| `ajustes_cuota` | Cuota, importe, tipo, fecha, autorización y motivo. Registra descuentos, exoneraciones y correcciones con trazabilidad. |
| `pagos`, `aplicaciones_pago` | Pago con importe, fecha, medio, referencia, caja, pagante, actor y clave de idempotencia. Cada aplicación asigna parte del pago a una cuota y registra si fue elegida por el pagante o imputada según regla. Puede cubrir cuotas de distintos hijos si el pagante está autorizado. |
| `reversiones_pago`, `devoluciones` | Pago y aplicaciones afectadas cuando corresponda, importe, fecha, motivo, actor y autorización. La devolución de ingreso conserva referencia a la obligación y evidencia del cálculo. |
| `series_recibos`, `recibos_caja` | Serie interna única con número inicial y siguiente número. Recibo con pago, serie, correlativo único por serie, versión de plantilla y datos congelados del pagante. Conservar los números anulados. |
| `comprobantes_externos` | Pago, emisor, tipo, serie, número, fecha, estado y referencia al documento tributario emitido externamente. |
| `cajas`, `sesiones_caja` | Caja, operador, apertura, cierre, saldo inicial y conciliación. Los pagos y devoluciones identifican sesión de caja cuando corresponda. |

Validar la matrícula frente al importe de referencia de una pensión en el plan publicado y aplicar pensiones por mes de servicio según el calendario aprobado. La app valida la imputación antes de confirmar. Caja bloquea cuotas y serie en orden estable, verifica saldo y asigna correlativo en una sola transacción. El saldo se obtiene de importe, ajustes, aplicaciones vigentes y reversiones. Mantener accesibles las notas y la asistencia con independencia de la deuda. La retención de certificados, cuando corresponda, requiere gestión específica y evidencia previa. [Régimen económico de colegios privados](https://www.gob.pe/32471-instituciones-educativas-privadas-de-educacion-basica-regimen-economico) · [Indecopi sobre deuda y evaluación](https://www.gob.pe/institucion/indecopi/noticias/1060523-el-indecopi-recuerda-a-colegios-privados-que-no-pueden-impedir-a-estudiantes-rendir-examenes-por-deuda-de-pensiones) · [Código Civil, arts. 1256–1259](https://www.sat.gob.pe/transparenciav2/Normas/descargar/DECRETO%20LEGISLATIVO%20N%20295.pdf) · [SUNAT, SEE-SOL](https://www.gob.pe/institucion/sunat/pages/7332-sistema-de-emision-electronica-see-sol)

## Asistencia y remuneraciones

| Tabla | Datos y relaciones |
|---|---|
| `politicas_asistencia` | Año, alcance alumno o docente, modalidad admitida, turno, ventanas de entrada y salida, tolerancia y vigencia. |
| `jornadas_seccion`, `jornadas_docente` | Sección o docente, fecha, turno, horas esperadas, política aplicada y estado. Registran excepciones al horario habitual y permiten reconstruir jornadas esperadas sin marcaciones. |
| `credenciales_qr` | Persona, hash del identificador opaco, emisión, expiración y revocación. El QR no contiene DNI. |
| `marcaciones` | Persona, instante, entrada o salida, método, credencial cuando exista, lector o actor, identificador de evento e idempotencia. |
| `asistencia_estudiantes` | Matrícula, sección histórica, fecha, sesión cuando aplique, estado y responsable. Índices únicos parciales para una asistencia diaria por matrícula y fecha y una por matrícula y sesión. |
| `asistencia_docentes` | Jornada docente única, estado, actor y fecha de registro. |
| `justificaciones_asistencia` | Referencia a una asistencia de estudiante o docente, motivo, evidencia, solicitud, resolución y responsable. Validar que exista exactamente una referencia. |
| `contratos_docentes` | Docente, vigencia, modalidad fija o por horas, sueldo o tarifa, unidad de hora, documentos y estado. Validar importes según modalidad. |
| `horas_docentes` | Contrato, sesión cuando aplique, tiempo aprobado, fecha, estado y aprobador. Evitar liquidar la misma hora dos veces. |
| `periodos_liquidacion`, `liquidaciones_docentes` | Período con fechas, contrato, moneda, modalidad aplicada, estado y responsable. Única por contrato y período con historial de rectificación. |
| `detalle_liquidacion_docente`, `pagos_docentes` | Detalle por concepto con cantidad, tarifa congelada e importe y referencia a horas cuando corresponda. Pago con fecha, medio, referencia e importe aplicado a la liquidación. |

Las lecturas QR se conservan como eventos. La asistencia oficial usa el calendario esperado, permite correcciones con motivo y distingue ausencia de asistencia pendiente de revisar. El pago por horas depende de horas aprobadas. La modalidad y las obligaciones laborales se validan con el colegio antes de automatizar cálculos adicionales.

La biometría queda como ampliación futura del método de marcación. Solo después de evaluar finalidad, base jurídica, acceso, conservación y alternativa sin biometría se diseñaría un almacenamiento restringido, con versión de modelo y política de eliminación. [Reglamento peruano de protección de datos](https://www.gob.pe/institucion/anpd/normas-legales/6554453-16-2024-jus)

## Documentos, SIAGIE e indicadores

| Tabla | Datos y relaciones |
|---|---|
| `plantillas_documento` | Tipo, formato PDF/XLSX, versión, archivo, vigencia y estado. Los parámetros de presentación pueden usar JSONB. |
| `documentos_emitidos` | Tipo, plantilla, año, matrícula, sección o bimestre según el documento, emisor, fecha, archivo y referencia a la revisión de datos emitida. Validar contexto por tipo. |
| `plantillas_siagie`, `mapeos_siagie` | Archivo de plantilla por año, nivel, grado y versión aplicable. Mapeo de código de área, competencia, hoja y columnas NL/conclusión. Conservar identificadores y estructura de la plantilla vigente. |
| `exportaciones_siagie` | Plantilla, sección, bimestre, archivo, huella, fecha, responsable, errores de validación y resultado de carga informado por el operador. |
| `configuracion_institucional` | Identidad del colegio, logo, enlace al Libro de Reclamaciones y códigos oficiales por nivel cuando correspondan. |

Los PDF de uso institucional incluyen ficha de matrícula, informe de progreso, asistencia y recibos internos. Las exportaciones Excel incluyen nóminas, notas y asistencia. El Excel SIAGIE se genera a partir de una plantilla oficial descargada por el colegio. En el archivo de referencia, Matemática presenta cuatro competencias y un par de columnas por competencia. Probar el archivo con la plantilla de ese año antes de dar la exportación por aceptada. [Guía de registro de calificaciones desde Excel](https://siagie.minedu.gob.pe/archivos/7_validacion_procesamiento_calificaciones.pdf)

El dashboard usa consultas o vistas. Matrículas activas y vacantes se calculan a una fecha. Asistencia de alumnos y docentes usa como denominador las jornadas esperadas y muestra por separado las pendientes. La mora se calcula con cuotas vencidas y saldo al corte. El avance de notas se calcula sobre las competencias que debían cerrarse en cada bimestre. Aplicar permisos a cada indicador y sus desgloses.

## Configuración sin cambiar el código

| Configuración | Responsable sugerido | Qué pasa con los datos emitidos |
|---|---|---|
| Año, cuatro bimestres, días lectivos y ventanas de registro | Dirección | Los períodos cerrados se rectifican mediante reapertura auditada. |
| Secciones, turnos, cupos y reservas | Secretaría / Dirección | Cada sección pertenece a su año. Cambios de cupo respetan matrículas confirmadas y reglas aplicables. |
| Admisión, fechas y requisitos permitidos | Secretaría / Dirección | Las solicitudes guardan la regla y versión que se les aplicó. |
| Plan de estudios, talleres, horarios, aulas y responsables | Coordinación académica | Los cambios de plan y asignación se publican por vigencia. Las notas conservan el plan de origen. |
| Tarifas por grado, meses de servicio, vencimientos y ajustes autorizados | Tesorería / Dirección | Publicar otra versión para cambios futuros. Ajustar cuotas emitidas mediante movimientos con motivo. |
| Serie y número inicial de recibos | Tesorería / Admin | Se fija al habilitar la serie. Continuar su secuencia o abrir otra autorizada. |
| Tolerancias, modalidades de asistencia y ventanas QR | Dirección | Las marcaciones conservan su hora y las correcciones se auditan. |
| Contratos, tarifas por hora y sueldo fijo | Personal autorizado | Cada liquidación conserva la modalidad, la tarifa y las horas aprobadas de origen. |
| Reglamento, condiciones, plantillas y mapeos SIAGIE | Dirección / Secretaría | Cada aceptación, emisión o exportación conserva su versión. |
| Acciones por rol y vínculos familiares | Admin / Secretaría | Se administra por vigencia y bitácora. Los permisos de consulta quedan sujetos al vínculo autorizado con cada alumno. |

Al abrir un año, copiar únicamente la configuración elegida del anterior como borrador. Revisar fechas, valores y catálogos antes de publicar. Los datos faltantes quedan en borrador y el módulo afectado solicita completarlos antes de emitir o confirmar operaciones.

## Validaciones para pasar a SQL

1. Confirmar cronograma de cobros, cupos, condiciones de ingreso, formatos vigentes y reglas para aprobar horas docentes. El modelo supone una matrícula anual por estudiante y una sección vigente a la vez.
2. Implementar primero identidad, calendarios, admisión, matrícula y tesorería. Luego cerrar el flujo de notas y SIAGIE, asistencia y portal familiar, y finalmente liquidaciones y reportes de Dirección.
3. Para importar datos del proyecto anterior, conservar equivalencias por entidad e identificador de origen. Verificar secciones con nóminas, saldos con Tesorería y contactos con Secretaría. Mantener como histórico las notas antiguas por curso que carezcan de equivalencia por competencia.
4. Probar con datos ficticios dos matrículas compitiendo por el último cupo, un cambio de sección a mitad de año, dos pagos concurrentes, un abono revertido y una familia con dos hijos. Verificar además un cierre de Matemática de 2.º de Secundaria y un apoderado intentando consultar una matrícula sin vínculo autorizado.

Este documento define el modelo lógico. La siguiente revisión concreta las migraciones PostgreSQL, las restricciones compuestas y los contratos de las APIs.

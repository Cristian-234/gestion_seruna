# Primera migración de Excelencia Seruna

Ejecutar en una base PostgreSQL nueva con un usuario que pueda crear el esquema y la extensión `btree_gist`. El archivo abre y cierra su propia transacción.

```sh
psql -X -v ON_ERROR_STOP=1 -d excelencia_seruna_dev -f database/postgresql/001_base_escolar.sql
```

La migración crea `excelencia_seruna` y carga los niveles, grados, cuatro roles, permisos básicos y los tres conceptos de cobro. Está diseñada para ejecutarse una vez por base. Usar nombres calificados con el esquema o configurar el `search_path` de la aplicación.

## Operaciones de la aplicación

- **Apertura anual.** Dirección configura fechas, bimestres, calendario, documentos y reglas. Secretaría abre las secciones del año con su cupo y reserva. Tesorería publica planes por grado y versión, con condiciones económicas vigentes.
- **Matrícula.** Validar permisos, edad, expediente, excepción documentada y elegibilidad para la vacante en la transacción de confirmación. Actualizar la matrícula e insertar su asignación y movimiento juntos. Para cambiar de aula, acortar la asignación anterior antes de insertar la nueva. Para retirar o trasladar, cerrar la asignación en la fecha efectiva. Al reducir cupo o cambiar la reserva, verificar la ocupación de las fechas afectadas bajo bloqueo.
- **Cuotas.** Seleccionar el plan publicado aplicable y copiar los valores del tramo a la cuota. Versionar reglas, condiciones y planes publicados mediante nuevos registros. Validar el primer ingreso y el documento económico correspondiente antes de crear la obligación de ingreso. Las devoluciones, regularizaciones y excepciones institucionales requieren autorización registrada.
- **Pago.** Registrar pago, aplicaciones y llamada a `excelencia_seruna.emitir_recibo_caja(pago_id, serie_id, usuario_id)` dentro de una sola transacción. Ordenar las aplicaciones por ID de cuota. El saldo actual está en `excelencia_seruna.saldos_cuotas`. La vista devuelve el saldo actual y la fecha de vencimiento.
- **Ajustes, reversiones y devoluciones.** Aplicar en la capa de servicio con permisos y bloqueos sobre el pago y las cuotas afectadas. Validar que una devolución acumulada no supere la aplicación, que una reversión no duplique una devolución y que un ajuste no deje una cuota por debajo de lo ya abonado. Registrar el motivo y la evidencia de caja correspondiente. Usar privilegios específicos para impedir la escritura directa desde cuentas de lectura.
- **Acceso.** Registrar las altas de usuarios con activación. Comprobar la vigencia y el permiso por hijo para el portal de apoderados. Consumir los tokens atómicamente, registrar el restablecimiento en bitácora y revocar las sesiones previas.

## Segunda migración

Después de aplicar la 001 en la misma base PostgreSQL:

```sh
psql -X -v ON_ERROR_STOP=1 -d excelencia_seruna_dev -f database/postgresql/002_curriculo_horarios_siagie.sql
```

- Publicar un plan por año y grado, asociarlo a la sección con una vigencia y crear la oferta de cursos. Asignar docentes dentro de esa vigencia. La vista `excelencia_seruna.horarios_seccion` permite consultar el horario por sección y fecha (`vigencia @> fecha`). Los bloques usan día ISO (lunes = 1) y hora local de Juliaca. Las sesiones registran fechas concretas y reprogramaciones. Evitar recortar vigencias con registros dependientes sin reconciliarlos primero.
- Registrar una fila por matrícula, competencia y bimestre. Usar `no_desarrollada` explícitamente cuando corresponda. Para cerrar, la BD comprueba la cobertura del plan con la sección vigente al último día del bimestre, rechaza notas pendientes y exige las conclusiones aplicables. La API debe autorizar la asignación docente y coordinar el cierre si hubo traslados o cambios de sección. Reabrir para rectificar y publicar una nueva revisión.
- Configurar catálogos curriculares oficiales sin reutilizar códigos internos como códigos de plantilla. Las competencias internas que no se reporten se registran con `reportable_siagie = false`. La cobertura y el orden exacto de las columnas se comprueban por archivo.

### Exportar a Excel para SIAGIE

Usar Python 3.11 o posterior. Registrar la plantilla descargada para la sección y el bimestre, guardar la huella SHA-256 en `archivos.sha256` (usar `decode(hex,'hex')`) y asociar las competencias a las columnas mediante `mapeos_siagie`. Los códigos como `01` se conservan como texto.

```sh
python scripts/exportar_siagie.py inspeccionar plantilla.xlsx
```

Para Matemática, el archivo de referencia contiene `063-MATE` con los pares `01 = D/E`, `02 = F/G`, `03 = H/I` y `04 = J/K`. El inspector devuelve los mapeos de todas las hojas reconocidas y la huella. Para emitir, acceder a la BD con un usuario autorizado y preparar un lote. Los valores de ejemplo son la plantilla 1 y el usuario 1.

```sh
psql -X -v ON_ERROR_STOP=1 -At -d excelencia_seruna_dev -c "SELECT e.contenido FROM excelencia_seruna.preparar_exportacion_siagie(1,1) AS e;" -o contenido.json
python scripts/exportar_siagie.py exportar plantilla.xlsx contenido.json notas_siagie.xlsx
```

El exportador exige la misma huella, todos los pares de columnas y la nómina exacta por código SIAGIE. Escribe solamente niveles de logro y conclusiones en una copia. El operador registra el archivo generado en `archivos`, actualiza el lote y carga el Excel en SIAGIE para registrar el resultado de aceptación o rechazo. Tratar el JSON y ambos Excel como archivos privados porque contienen información de estudiantes.

## Tercera migración

Aplicar después de la 001 y 002, en la base nueva.

```sh
psql -X -v ON_ERROR_STOP=1 -d excelencia_seruna_dev -f database/postgresql/003_asistencia_qr.sql
```

- **Jornadas previstas.** Configurar políticas por año, turno y alcance. Crear jornadas concretas por sección o docente según el calendario. La migración admite jornadas del mismo día en hora de Juliaca. Las vistas `asistencia_diaria_estudiantes` y `asistencia_diaria_docentes` muestran también jornadas pendientes sin registro. Versionar políticas y conservar jornadas utilizadas en informes.
- **QR.** La aplicación emite un token aleatorio opaco, registra solo su SHA-256 y autentica al operador y lector. Llama a `registrar_marcacion` con UUID de lectura, tipo de evento, actor, hash y lector. Usa el mismo UUID al reintentar la misma lectura. En QR la hora es del servidor. El lector identifica si está en modo entrada o salida. Revocar una credencial perdida y emitir otra.
- **Registro manual y consolidación.** El registro manual de puerta llama a la misma función con persona, hora y motivo. Un operador autorizado enlaza los eventos al estado oficial en la jornada correspondiente. Una entrada puede existir sin salida y el registro seguirá mostrando la salida faltante. Se puede tomar asistencia manual de aula por sesión sin asociarla a la lectura de puerta. La aplicación selecciona la jornada y las lecturas y registra el estado y su motivo. La BD valida pertenencia, sentido, fecha, tolerancia, orden y duplicados.
- **Justificaciones.** Registrar una solicitud pendiente por ausencia o tardanza, con evidencia opcional. Al aprobar, PostgreSQL actualiza la asistencia a `justificado` en la misma transacción. Al rechazar, conserva el estado. Los eventos QR se conservan para consulta y la resolución queda en bitácora.
- **Permisos.** Usar las funciones desde el servidor. Resolver el actor y lector a partir de la sesión autenticada, verificar el alcance del docente o apoderado y reservar la escritura de estas tablas al backend. Las vistas de asistencia se consultan con los filtros de autorización del usuario. Las marcaciones y el cierre de jornadas son operaciones distintas y se requiere consolidación desde el backend.

## Cuarta migración

Aplicar después de la 001, 002 y 003, en la base nueva.

```sh
psql -X -v ON_ERROR_STOP=1 -d excelencia_seruna_dev -f database/postgresql/004_planilla_docente.sql
```

- **Contratos.** Registrar un contrato vigente a la vez por docente. Para sueldo fijo, informar el sueldo mensual. Para pago por horas, informar tarifa y minutos de la unidad contractual, por ejemplo 45 o 60. Conservar las condiciones utilizadas en liquidaciones previas.
- **Horas trabajadas.** Registrar intervalos en hora de Juliaca con motivo y evidencia opcional. Si refieren a una sesión, debe estar realizada, pertenecer al docente y cubrir el intervalo. El responsable resuelve las horas pendientes. La marcación QR queda en asistencia y las horas pagables se aprueban por separado.
- **Liquidación.** Abrir el mes e insertar una fila de borrador por contrato con `contrato_id`, `periodo_id` y `registrado_por`. El disparador copia modalidad, tarifa o sueldo y vigencia aplicada. Para mes parcial, informar `importe_fijo` y `motivo_prorrateo` según el importe autorizado. En contratos por horas, agregar al detalle todas las horas aprobadas del mes. El cálculo redondea el importe base a centavos después de sumar los minutos. Adicionales y descuentos tienen concepto e importe explícitos.
- **Aprobación y pago.** Actualizar el borrador a `aprobada` con actor y fecha. Consultar `saldos_liquidacion_docente`. Registrar cada abono con un UUID estable. Ante un conflicto de UUID, el backend recupera el pago existente y verifica que los datos coincidan. Para corregir un abono, crear una reversión con motivo y registrar un nuevo pago. El cierre del mes permite continuar abonando liquidaciones aprobadas.
- **Alcance.** Los permisos se verifican en el backend. Esta fase registra y liquida remuneraciones internas. La parametrización de conceptos laborales, retenciones y aportes requiere validación del colegio antes de automatizarse. Resolver horas y ajustes antes de aprobar. Una rectificación posterior de la liquidación aprobada o una planilla complementaria requerirá un flujo adicional.

## Quinta migración

Aplicar después de la 001 a la 004, en la base nueva.

```sh
psql -X -v ON_ERROR_STOP=1 -d excelencia_seruna_dev -f database/postgresql/005_reportes_documentos.sql
```

**Emisión de documentos.** Registrar una plantilla por año, tipo, formato `pdf` o `xlsx` y versión. Publicarla antes de utilizarla. `configuracion` admite opciones de presentación interpretadas por el generador, que puede usar la plantilla base almacenada en `archivo_id`. Los tipos iniciales son ficha y nómina de matrícula, estado de cuenta, informe de notas, asistencia de estudiantes o docentes y dashboard. La exportación oficial para SIAGIE mantiene su propio flujo de la migración 002.

Llamar a `excelencia_seruna.preparar_documento_reporte(uuid, plantilla_id, usuario_id, desde, hasta, matricula_id, seccion_id, bimestre_id)` desde el backend. La función verifica el permiso del tipo, guarda filtros y datos de la emisión y devuelve el mismo trabajo al reintentar con el mismo UUID. La ficha y el estado de cuenta requieren matrícula. El informe de notas requiere bimestre y usa notas publicadas. La nómina usa la sección vigente al corte, con filtro de sección opcional. La ficha incluye el historial de asignaciones. Los otros filtros opcionales se pasan como NULL cuando no aplican.

El servicio de documentos consume `documentos_emitidos.datos`, genera el PDF o XLSX, registra el archivo en `archivos` y actualiza el trabajo a `emitido` con archivo, actor y fecha. Si falla, registra estado `fallido` y motivo. Una nueva emisión requiere un UUID nuevo. Se puede anular un documento emitido con motivo y conservar el archivo original. Las plantillas publicadas requieren otra versión para modificarse. El SQL prepara los datos y registra el ciclo de emisión. El generador de PDF/XLSX y las descargas autenticadas se implementan en la aplicación.

**Dashboard.** Consultar `excelencia_seruna.indicadores_dashboard(anio_id, desde, hasta, bimestre_id)` desde una cuenta de backend habilitada. Las fechas son inclusivas y los eventos se cortan a medianoche en `America/Lima`.

- **Matrícula.** Ocupación y vacantes al último día, según las secciones activas y las asignaciones vigentes. Presentar vacantes totales, regulares y reservadas por separado, sin sumar los tres indicadores.
- **Pagos.** Cobro aplicado bruto y neto en el rango, devoluciones y reversiones. Un pago que cubre varias cuotas se distribuye por sus aplicaciones, en lugar de contar el pago completo por cada alumno. La vista de saldo al corte usa emisión, ajustes, fechas de pago, devolución y reversión. Las aplicaciones heredan la fecha del pago según el flujo atómico de la 001. Una cuota que vence el día del corte todavía no cuenta como vencida.
- **Notas.** Avance de registro actual sobre la cobertura del plan al final del bimestre elegido. Distingue evaluadas o expresamente no desarrolladas de las pendientes. Las publicadas respetan la fecha indicada. El valor de avance es NULL cuando no hay bimestre, o el porcentaje es NULL cuando no hay competencias esperadas.
- **Asistencia.** Cuenta jornadas esperadas de alumnos y docentes por separado y desglosa presentes, tardanzas, ausencias, justificadas y pendientes. Usa el estado consolidado actual de cada jornada en el rango. Los informes de corte reflejan la configuración vigente disponible. Un documento preparado conserva la instantánea de su ejecución.

Otorgar `EXECUTE` de las funciones de consulta al rol técnico autorizado junto con el acceso necesario al esquema. Reservar las tablas con datos de estudiantes y documentos al backend. El servidor obtiene el actor de la sesión, verifica el alcance por matrícula o sección y autoriza cada descarga. Las cuentas de aplicación no deben conectarse como propietarias de la base.

## Sexta migración

Aplicar después de la 001 a la 005, en la base nueva.

```sh
psql -X -v ON_ERROR_STOP=1 -d excelencia_seruna_dev -f database/postgresql/006_cierre_academico_anual.sql
```

- **Regla aplicable.** Registrar y aprobar una versión por año y grado en `reglas_evaluacion`, con referencia normativa y criterios revisados por Dirección. Los criterios se guardan como datos, sin ejecución automática en esta migración. La aprobación de una situación es una decisión autorizada y sustentada. Ver [RVM 094-2020-MINEDU](https://www.gob.pe/institucion/minedu/normas-legales/541161-094-2020) y [RVM 048-2024-MINEDU](https://cdn.www.gob.pe/uploads/document/file/8031673/6744990-rvm-00048-2024-m.pdf?v=1746639808).
- **Cierre ordinario.** Configurar cuatro bimestres y usar el final del cuarto como corte para matrícula, sección y plan. Para completar `resultados_anuales_competencia`, consultar `ultimos_logros_publicados` y registrar la calificación de origen por competencia del plan. PostgreSQL copia el nivel y la conclusión, y al aprobar vuelve a verificar que coincidan con el último registro publicado. El cierre guarda la decisión de promoción, recuperación o permanencia y su sustento. La vista `situaciones_finales` muestra la última versión aprobada, aunque exista otra en borrador.
- **Recuperación y subsanación.** Marcar qué competencias requieren atención. Registrar y aprobar cada intento en `evaluaciones_recuperacion`. Para consolidarlo, crear la siguiente versión del cierre con etapa `recuperacion`, enlazar el cierre previo y referenciar la evaluación aprobada para cada resultado actualizado o la fila anterior para los que se conservan. También se admiten competencias pendientes para subsanación en un cierre con promoción si la regla aplicable lo permite. Las rectificaciones del cierre lectivo previas a recuperación usan etapa `rectificacion`. Resolver rectificaciones posteriores a una recuperación con un procedimiento institucional antes de incorporarlas al sistema.
- **Orden de mérito oficial.** Registrar un lote de Secundaria, por grado o de toda Secundaria con la cohorte de quinto. Conservar el reporte de SIAGIE y sus puestos en orden. Cada puesto apunta a un cierre lectivo aprobado, separado de las revisiones por recuperación. Antes de publicar, cotejar nómina, calificativos, estudios externos y desempates con el reporte oficial. La BD comprueba contexto y puestos consecutivos. `orden_merito_publicado` devuelve la última versión publicada de cada alcance. [Instructivo de orden de mérito del SIAGIE](https://siagie.minedu.gob.pe/archivos/orden_de_merito.pdf) · [RVM 048-2024-MINEDU, Anexo II](https://cdn.www.gob.pe/uploads/document/file/8031673/6744990-rvm-00048-2024-m.pdf?v=1746639808).
- **Integración.** Al aprobar, la aplicación identifica al responsable por su sesión y verifica el permiso y alcance correspondiente. Las reglas, los cierres y el mérito quedan disponibles para futuras pantallas y reportes. El colegio debe confirmar las reglas de cada año, los casos de traslado y convalidación y el resultado oficial del SIAGIE antes de emitir actas o constancias.

## Séptima migración

Aplicar después de la 001 a la 006 en una base PostgreSQL nueva o de ensayo.

```sh
psql -X -v ON_ERROR_STOP=1 -d excelencia_seruna_dev -f database/postgresql/007_importacion_historica.sql
python scripts/preparar_historico_mysql.py respaldo_mysql.sql tmp/historico-seruna
```

El conversor lee exportaciones phpMyAdmin en UTF-8 con columnas explícitas y valores escalares. No requiere una conexión a MySQL. Genera `filas.csv` y `manifiesto.json` con el SHA-256 del respaldo y el conteo por entidad. La carpeta de salida debe ser nueva. Mantener dump y CSV en almacenamiento privado y comprobar si el respaldo corresponde a datos institucionales o a la demo. Un nombre de sistema identifica una procedencia estable de IDs. Usar otro nombre si el respaldo usa IDs reutilizados de una procedencia distinta.

### Cargar y sellar

En `psql` conectado a la base PostgreSQL de ensayo, ejecutar lo siguiente. Sustituir el actor por el ID de un usuario activo con permiso `datos.conciliar_historico`. Pegar del manifiesto la huella y el objeto de conteos al completar el `INSERT`.

```sql
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path = excelencia_seruna, public;
CREATE TEMP TABLE entrada_historica (entidad text, clave_origen text, datos jsonb) ON COMMIT DROP;
\copy entrada_historica FROM 'tmp/historico-seruna/filas.csv' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8')
INSERT INTO lotes_importacion (sistema, sha256, conteos_esperados, creado_por)
VALUES ('sofia_colegio', decode('<sha256_del_manifiesto>', 'hex'), '<objeto_conteos>'::jsonb, 1)
RETURNING id AS lote_id \gset
INSERT INTO filas_importacion (lote_id, entidad, clave_origen, datos)
SELECT :lote_id, entidad, clave_origen, datos FROM entrada_historica;
SELECT avanzar_lote_historico(:lote_id, 1);
COMMIT;
```

Para salidas extensas, revisar primero el agregado `resumen_importacion_historica`. La carga falla si el manifiesto difiere o se repite la huella para ese sistema.

### Conciliar

Usar la función `excelencia_seruna.conciliar_fila_historica(lote, entidad, clave, actor, accion, motivo, destino, codigo, persona_existente)`. Los últimos tres argumentos son opcionales. Aplicar los permisos de revisión desde un rol técnico de confianza y reservar la escritura de decisiones para las funciones.

| Acción | Uso |
|---|---|
| `crear` | Estudiante o docente verificado. Indicar código interno y, si la persona ya existe, su ID confirmado. El perfil empieza inactivo hasta habilitación autorizada. |
| `vincular` | Asociar una fila con un ID existente del tipo correspondiente. Para una inscripción por curso, confirmar primero estudiante y matrícula anual en el sistema nuevo. Verificar año y sección con la nómina oficial antes del vínculo. |
| `archivar` | Conservar notas originales, asistencia, comentarios y otros antecedentes, consultables en `archivo_historico`. Mantener la escala o estado de origen. |
| `excluir` | Registrar el motivo por el que una fila queda fuera de los datos operativos. La evidencia de origen sigue en el lote con acceso restringido. |

Una fila de origen tiene una sola equivalencia por sistema. El importador conserva las inscripciones antiguas por curso sin deducir de ellas matrículas escolares, promociones ni niveles de logro por competencia. Las asistencias antiguas permanecen separadas de las marcaciones QR. Las cuentas se activan por el flujo nuevo. Las pensiones, saldos y remuneraciones se concilian a partir de los registros certificados de Tesorería, por lo que el conversor no inventa obligaciones ni abonos.

Revisar duplicados, registros de demo, correspondencias de perfiles y discrepancias. Cuando `pendientes` sea cero en todas las entidades, llamar otra vez a `avanzar_lote_historico(lote, actor)` para cerrar el lote. La migración crea el mecanismo de importación sin insertar datos históricos por sí misma.

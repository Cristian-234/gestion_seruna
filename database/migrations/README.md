# Migraciones incrementales de Seruna

Sobre una instalación MySQL 8 o MariaDB 10.4 de `seruna_db` v3.2, selecciona la
base existente y ejecuta `001_horarios_curso.sql`. Haz antes una copia de
seguridad y valida en una instancia de pruebas. No vuelvas a importar
`seruna_db_v3.2_completa.sql`: ese instalador recrea la base.

En phpMyAdmin, selecciona `seruna_db`, abre **Importar** y elige solo ese
archivo de migración. La migración no modifica los cursos ni exige horarios
retroactivos; crea una tabla que inicialmente queda vacía.

Registra los bloques en **Académico > Cursos por sección > Nuevo curso** o al
editar un curso. Los portales muestran el horario del año activo. El
sistema no asigna días ni horas por sí solo.

Los cruces se controlan en las escrituras de la API de Académico. Los registros
SQL directos no pasan por ese control; usa el formulario para crear,
reasignar y reactivar cursos con horario.

Para habilitar **Licencias docentes**, importa `002_licencias_docentes.sql`
en la misma base existente. Crea únicamente la tabla de solicitudes, sin
reutilizar `permisos` (accesos). La revisión está en **Docentes > Licencias**.
**Avisos** usa las tablas de v3.2 y no necesita una migración.

Para configurar **los códigos modulares por nivel**, importa
`003_codigos_modulares_por_nivel.sql` una sola vez en la base existente antes
de desplegar el código. Luego registra los códigos oficiales de primaria y
secundaria en **Institución**. El campo anterior queda como dato histórico;
no se asigna a un nivel ni se imprime en documentos nuevos.

Importa `004_jornadas_revision_asistencia.sql` antes de usar las pestañas
**Jornadas** y **Revisión diaria** en **Asistencia QR**. Configura los días, el
ingreso, el cierre y la tolerancia por sección o docente y año. Sin jornada
configurada, una entrada no se clasifica como tardanza. Las faltas se confirman
manualmente; para feriados y días sin clases, no confirmes faltas.

Importa `005_planilla_docente_por_tramos.sql` antes de usar la planilla por
día o rango trabajado. Los meses con un registro mensual anterior conservan
ese flujo; los nuevos meses por horas admiten tramos sin cruces. Si un rango
de trabajo cruza de mes, regístralo en dos tramos. La fecha del pago puede
ser posterior al mes trabajado. El sueldo fijo conserva un pago mensual.

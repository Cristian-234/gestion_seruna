# Datos de demostración del dashboard

`seruna_demo_dashboard_2026.sql` agrega datos ficticios de primaria y secundaria para el año escolar 2026. Usa las secciones y áreas de la instalación base y no cambia el esquema. Incluye matrículas nuevas, traslados, retiros, pensiones pendientes o pagadas en parte, cobros de varios meses y notas AD, A, B y C.

## Carga en MySQL Workbench

1. Abre una **conexión a un servidor MySQL 8 de prueba** (por ejemplo, un contenedor en `127.0.0.1:3307`). No uses la conexión del colegio. El instalador `seruna_db_v3.2_completa.sql` elimina y recrea `seruna_db` **en la conexión donde lo ejecutes**.
2. Ejecuta allí `seruna_db_v3.2_completa.sql` y selecciona `seruna_db` como esquema activo.
3. Abre `seruna_demo_dashboard_2026.sql`. En esa misma pestaña, quita el prefijo `-- ` de la línea `SET @seruna_confirmacion_demo = 'CARGAR_DEMO_AISLADA';` que está en el encabezado y ejecuta el archivo completo. Al final verás los conteos del volcado. Una segunda ejecución confirmada no duplica la muestra.
4. Arranca la app apuntando al host y puerto de esa instancia (`DB_HOST`, `DB_PORT`, `DB_NAME=seruna_db` y credenciales **de prueba**). Reinicia el servidor de Next.js si cambias la conexión.
5. Inicia sesión con `admin.dashboard@example.test` / `SerunaDemo!2026`. Esta cuenta es solo para la demo; las cuentas ficticias de estudiantes no pueden iniciar sesión.

## Recorrido sugerido

- En **Resumen escolar**, elige **2026** y **Todos** para comparar primaria y secundaria.
- Selecciona **noviembre** para ver pensiones con distintos estados. En **diciembre** verás cargos pendientes y cobros aplicados a pensiones de noviembre.
- Cambia de nivel y elige un bimestre para ver cómo cambia la distribución de notas.

Los pagos de la muestra llegan hasta el **3 de diciembre de 2026**. El tablero calcula la morosidad con la fecha real de la instancia; el total vencido puede variar si presentas la demo otro día.

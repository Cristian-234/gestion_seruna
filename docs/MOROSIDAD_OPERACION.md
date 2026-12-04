# Morosidad y recargos

- Tesorería → Morosidad lista cuotas vencidas con saldo de matrículas activas de primaria y secundaria. En las pensiones, el vencimiento efectivo es la fecha más tardía entre el vencimiento registrado y el último día del mes. Verificar el cronograma real antes de usar el proceso con datos del colegio.
- Procesar vencimientos actualiza los indicadores sin cambiar el estado de pago. Sin configuración explícita, no se cobran intereses. Tampoco se modifican los recargos manuales preexistentes. No se generan avisos a familias en este flujo.
- El interés se procesa solo en pensiones del año activo. Se toma la tasa **anual** de Año escolar, se respeta el período de gracia y se calcula interés simple por días transcurridos (base 365) sobre el principal pendiente al ejecutar. Los pagos válidos se restan del principal y no se capitaliza el interés. Se redondea hacia abajo al céntimo.
- Cada recargo registra en `historial_cuotas` la fecha hasta la que fue calculado, su tasa y su saldo base. Repetir el proceso el mismo día no recarga el mismo intervalo. El resultado no reconstruye saldos históricos a partir de pagos o descuentos posteriores; ejecutar diariamente minimiza esa diferencia.

## Activación y ejecución

1. Antes de activar para el colegio, validar por escrito cronograma, contrato, método de cálculo y tasa máxima aplicable. El sistema no obtiene ni actualiza el tope regulatorio por sí mismo. No usar el valor del SQL semilla como autorización.
2. Configurar `MORA_AUTO_ANIO`, `MORA_AUTO_DESDE`, `MORA_AUTO_HASTA` y `MORA_AUTO_TOPE_ANUAL` en el entorno de despliegue. El período se expresa como fechas ISO `YYYY-MM-DD`; fuera de él no se calcula interés. Si la tasa anual del año escolar excede el tope aprobado, tampoco se calcula interés.
3. Para operación automática, programar una ejecución diaria desde la raíz del proyecto con `node --import tsx scripts/procesar-morosidad.ts`. El comando exige conexión explícita a `seruna_db` y un solo año escolar activo. El agendamiento debe configurarse en el servidor; no lo inicia Next.js.

Prueba aislada con Docker y datos ficticios: `node --import tsx scripts/test-tesoreria-mysql.ts`.

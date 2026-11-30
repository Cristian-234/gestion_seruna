# Diseño Completo del Esquema de Base de Datos — ERP Excelencia Seruna
## Módulos: Traslados Escolares y Estructura de Cobros
## Colegio Particular Excelencia Seruna S.R.L. — Sede Juliaca (Primaria y Secundaria)

**Versión:** 2.1  
**Fecha:** 25 de noviembre de 2026  
**Referencia Legal:** Ley N.° 26549 (Centros Educativos Privados) y D.S. N.° 004-98-ED (régimen económico)

---

## 1. Traslados Escolares

### 1.1 Tipos de ingreso que maneja el colegio

| Tipo | Descripción | Cuota de ingreso | Matrícula | Pensiones |
|:---|:---|:---:|:---:|:---:|
| **Nuevo** | Alumno que nunca estuvo en Excelencia Seruna | ✅ Sí | ✅ Sí | ✅ Sí |
| **Traslado de entrada** | Llega de otro colegio a mitad de año | ❌ No aplica (a criterio de dirección) | ✅ Sí (prorrateada) | ✅ Sí (desde el mes que ingresa) |
| **Reingreso** | Estuvo antes, se retiró y vuelve en un nuevo año | ❌ No cobra cuota de ingreso | ✅ Sí | ✅ Sí |
| **Traslado de salida** | Se va del colegio a mitad de año hacia otra institución | — | — | Se liquida hasta el mes de retiro |
| **Promoción interna** | Pasa de un grado al siguiente (inicio de año) | ❌ No | ✅ Solo matrícula | ✅ Sí |

### 1.2 Reglas de negocio para traslados de entrada

1. **Bimestre de ingreso:** Se registra a partir de qué bimestre el alumno comenzó a ser evaluado en Excelencia Seruna (ej. ingresa en el 3.° Bimestre → solo se califica en B3 y B4).
2. **Calificaciones anteriores:** Se registra si el alumno trajo notas de su colegio de origen (fichas o libreta de calificaciones del bimestre previo). Se guardan como referencia pero no se consolidan al SIAGIE del Seruna.
3. **Pensiones:** Se cobra desde el mes calendario de ingreso, no desde el inicio del año.
4. **Cuota de ingreso:** A criterio de la Dirección. Se marca un campo `cuota_ingreso_aplicada BOOLEAN` para cada matrícula.
5. **Documentación:** Se registra el nombre del colegio de origen, su código modular SIAGIE y la fecha de traslado con el acta o certificado de traslado como evidencia.

### 1.3 Traslados de salida

1. Se registra la fecha de retiro y el motivo.
2. Se genera automáticamente una **constancia de retiro** (documento PDF) con notas hasta el último bimestre evaluado y asistencia hasta la fecha de salida.
3. Las pensiones se liquidan hasta el mes de retiro (no se cobra lo que no se dictó).

---

## 2. Estructura Completa de Cobros

### 2.1 Tipos de conceptos de pago y sus reglas legales

> **Marco legal aplicable (Perú):**  
> El D.S. N.° 004-98-ED establece que la matrícula no puede exceder el monto de **una mensualidad**. La cuota de ingreso solo se cobra a alumnos nuevos que ingresan por primera vez. Las instituciones privadas deben publicar su escala de tarifas antes del inicio del año lectivo.

| Concepto | Código | Aplica a | Regla clave |
|:---|:---|:---|:---|
| **Cuota de Ingreso** | `INGRESO` | Solo alumnos **nuevos** (primer ingreso histórico) | Monto libre, se define por la dirección. No aplica a traslados ni reingresos (a criterio). |
| **Matrícula Anual** | `MATRICULA` | Todos los alumnos al inicio del año lectivo | **No puede superar el monto de 1 mensualidad** (Ley peruana). |
| **Pensión Mensual** | `PENSION` | Todos los alumnos matriculados | 10 cuotas al año (marzo a diciembre). Para traslados: desde el mes de ingreso. |
| **Pago Prorrateado** | `PRORRATEO` | Traslados de entrada a mitad de mes | Se calcula proporcionalmente: `(monto_pension / días_mes) × días_restantes` |
| **Mora por retraso** | `MORA` | Alumnos con pensión vencida | A criterio del colegio; requiere reglamento interno publicado. |
| **Otros conceptos** | `OTRO` | Uniforme, útiles, materiales especiales, etc. | Se registra con detalle y monto específico. |

### 2.2 Restricción: Matrícula ≤ 1 Pensión

Esta regla se implementa en dos niveles:
- **BD:** Un `CHECK CONSTRAINT` en la tabla `anio_escolar_config` que valida que `monto_matricula <= monto_pension_mensual`.
- **Backend:** Validación en el endpoint de configuración antes de guardar.
- **Frontend:** Alerta visual si el administrador ingresa un monto de matrícula que supera la pensión.

---

## 3. Esquema SQL de la Base de Datos Nueva y Ampliada

### 3.1 Configuración del Año Escolar (tabla maestra)

```sql
CREATE TABLE anio_escolar_config (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  anio_lectivo     YEAR NOT NULL UNIQUE,
  fecha_inicio     DATE NOT NULL,                   -- Inicio del año escolar
  fecha_fin        DATE NOT NULL,                   -- Fin del año escolar
  -- Cobros (con restricción legal: matricula <= pension)
  monto_pension_primaria   DECIMAL(10,2) NOT NULL,
  monto_pension_secundaria DECIMAL(10,2) NOT NULL,
  monto_matricula_primaria DECIMAL(10,2) NOT NULL,
  monto_matricula_secundaria DECIMAL(10,2) NOT NULL,
  monto_cuota_ingreso_primaria   DECIMAL(10,2) DEFAULT 0.00,
  monto_cuota_ingreso_secundaria DECIMAL(10,2) DEFAULT 0.00,
  meses_pension    TINYINT DEFAULT 10,              -- Meses de pago (ej: 10 = mar-dic)
  mes_inicio_pension TINYINT DEFAULT 3,             -- 3 = marzo
  aprobado         BOOLEAN DEFAULT FALSE,           -- Solo se usa si está aprobado
  -- Restricción legal: matrícula no supera una pensión
  CONSTRAINT chk_matricula_primaria
    CHECK (monto_matricula_primaria <= monto_pension_primaria),
  CONSTRAINT chk_matricula_secundaria
    CHECK (monto_matricula_secundaria <= monto_pension_secundaria)
);
```

---

### 3.2 Matrícula con soporte completo de traslados

```sql
CREATE TABLE matriculas (
  id                   INT AUTO_INCREMENT PRIMARY KEY,
  id_estudiante        VARCHAR(50) NOT NULL,
  anio_lectivo         YEAR NOT NULL,
  nivel                ENUM('Primaria','Secundaria') NOT NULL,
  grado                TINYINT NOT NULL,            -- 1-6 (Primaria), 1-5 (Secundaria)
  seccion              VARCHAR(5) NOT NULL,          -- 'A', 'B'
  fecha_matricula      DATE NOT NULL,

  -- Tipo de ingreso (determina qué conceptos de cobro se aplican)
  tipo_ingreso         ENUM(
                         'nuevo',           -- Primer ingreso, paga cuota de ingreso
                         'traslado_entrada',-- Viene de otro colegio a mitad de año
                         'reingreso',       -- Estuvo antes, vuelve nuevo año
                         'promocion'        -- Pasó de grado (inicio de año normal)
                       ) NOT NULL DEFAULT 'nuevo',

  -- Solo para traslados de entrada
  colegio_origen       VARCHAR(200),               -- Nombre del colegio de procedencia
  codigo_modular_origen VARCHAR(20),               -- Código SIAGIE del colegio de origen
  bimestre_ingreso     TINYINT,                    -- En qué bimestre ingresó (1-4)
  mes_inicio_cobro     TINYINT,                    -- Mes desde el que se cobra pensión
  fecha_traslado       DATE,                       -- Fecha oficial del traslado
  notas_bimestres_anteriores JSON,                 -- Notas previas del colegio de origen (referencia)

  -- Cobros que aplican a esta matrícula
  cuota_ingreso_aplicada BOOLEAN DEFAULT FALSE,    -- ¿Se cobró cuota de ingreso?
  matricula_aplicada     BOOLEAN DEFAULT TRUE,     -- ¿Se cobró matrícula?

  -- Estado y retiro
  estado               ENUM('activo','retirado','trasladado_salida','egresado') DEFAULT 'activo',
  fecha_retiro         DATE,                       -- Si se retiró
  motivo_retiro        TEXT,                       -- Motivo del retiro o traslado de salida
  colegio_destino      VARCHAR(200),              -- Si se traslada a otro colegio
  ultimo_bimestre_evaluado TINYINT,               -- Hasta qué bimestre fue calificado

  registrado_por       INT,                        -- FK -> usuarios.id
  observaciones        TEXT,

  UNIQUE KEY uq_matricula_anio (id_estudiante, anio_lectivo),
  FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id),
  FOREIGN KEY (registrado_por) REFERENCES usuarios(id)
);
```

---

### 3.3 Generación automática de cuotas por matrícula

Esta tabla registra cada cuota individual (matrícula, cuota de ingreso, pensión 1 a 10) generada al momento de formalizar la matrícula:

```sql
CREATE TABLE cuotas_estudiante (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  id_matricula     INT NOT NULL,
  tipo_cuota       ENUM(
                     'cuota_ingreso',     -- Una sola vez, solo para alumnos nuevos
                     'matricula',         -- Una sola vez al año, <= 1 pensión
                     'pension'            -- Mensual (hasta 10 al año)
                   ) NOT NULL,
  mes              TINYINT,               -- 3-12 (para pensiones). NULL para los otros tipos.
  anio             YEAR NOT NULL,
  monto_original   DECIMAL(10,2) NOT NULL,-- Monto base según configuración del año
  descuento        DECIMAL(10,2) DEFAULT 0.00,
  recargo_mora     DECIMAL(10,2) DEFAULT 0.00,
  monto_final      DECIMAL(10,2) GENERATED ALWAYS AS
                     (monto_original - descuento + recargo_mora) STORED,
  fecha_vencimiento DATE NOT NULL,        -- Día límite de pago sin mora
  estado           ENUM('pendiente','pagado','pagado_parcial','vencido','anulado') DEFAULT 'pendiente',
  es_prorrateada   BOOLEAN DEFAULT FALSE, -- Para traslados a mitad de mes

  FOREIGN KEY (id_matricula) REFERENCES matriculas(id)
);
```

---

### 3.4 Registro de pagos (cada abono o pago completo)

```sql
CREATE TABLE pagos_estudiantes (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  id_cuota         INT NOT NULL,          -- FK -> cuotas_estudiante (a qué cuota se abona)
  monto_abonado    DECIMAL(10,2) NOT NULL,
  fecha_pago       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  metodo_pago      ENUM('efectivo','transferencia','yape','plin','otro') NOT NULL,
  recibo_numero    VARCHAR(30) UNIQUE,    -- Correlativo único del recibo interno
  referencia_pago  VARCHAR(100),          -- N.° de operación para transferencias
  registrado_por   INT NOT NULL,          -- FK -> usuarios.id (cajero o admin)
  anulado          BOOLEAN DEFAULT FALSE,
  motivo_anulacion TEXT,
  anulado_por      INT,                   -- FK -> usuarios.id
  fecha_anulacion  DATETIME,

  FOREIGN KEY (id_cuota) REFERENCES cuotas_estudiante(id),
  FOREIGN KEY (registrado_por) REFERENCES usuarios(id)
);
```

---

### 3.5 Historial de matrículas del estudiante (trazabilidad longitudinal)

```sql
-- Vista que consolida el historial completo de un alumno a lo largo de los años
-- (matrículas, traslados, reingresos) para reportes de trayectoria escolar
CREATE VIEW v_historial_escolar AS
SELECT
  e.id              AS id_estudiante,
  e.nombre          AS nombre_estudiante,
  m.anio_lectivo,
  m.nivel,
  m.grado,
  m.seccion,
  m.tipo_ingreso,
  m.fecha_matricula,
  m.colegio_origen,
  m.bimestre_ingreso,
  m.estado,
  m.fecha_retiro,
  m.colegio_destino,
  m.ultimo_bimestre_evaluado
FROM matriculas m
JOIN estudiantes e ON e.id = m.id_estudiante
ORDER BY e.id, m.anio_lectivo;
```

---

### 3.6 Generación automática de cuotas al matricular (Stored Procedure)

```sql
DELIMITER $$

CREATE PROCEDURE sp_generar_cuotas_matricula(
  IN p_id_matricula INT,
  IN p_anio         YEAR
)
BEGIN
  DECLARE v_tipo_ingreso     VARCHAR(30);
  DECLARE v_nivel            VARCHAR(20);
  DECLARE v_mes_inicio       TINYINT;
  DECLARE v_meses_pension    TINYINT;
  DECLARE v_monto_pension    DECIMAL(10,2);
  DECLARE v_monto_matricula  DECIMAL(10,2);
  DECLARE v_monto_ingreso    DECIMAL(10,2);
  DECLARE v_cuota_ingreso    BOOLEAN;
  DECLARE v_mes              TINYINT;
  DECLARE v_vencimiento      DATE;

  -- Obtener datos de la matrícula
  SELECT m.tipo_ingreso, m.nivel, m.mes_inicio_cobro, m.cuota_ingreso_aplicada
  INTO v_tipo_ingreso, v_nivel, v_mes_inicio, v_cuota_ingreso
  FROM matriculas m WHERE m.id = p_id_matricula;

  -- Obtener configuración del año escolar
  SELECT
    CASE WHEN v_nivel = 'Primaria'
         THEN c.monto_pension_primaria
         ELSE c.monto_pension_secundaria END,
    CASE WHEN v_nivel = 'Primaria'
         THEN c.monto_matricula_primaria
         ELSE c.monto_matricula_secundaria END,
    CASE WHEN v_nivel = 'Primaria'
         THEN c.monto_cuota_ingreso_primaria
         ELSE c.monto_cuota_ingreso_secundaria END,
    c.meses_pension, c.mes_inicio_pension
  INTO v_monto_pension, v_monto_matricula, v_monto_ingreso, v_meses_pension, v_mes_inicio
  FROM anio_escolar_config c WHERE c.anio_lectivo = p_anio;

  -- Si no hay mes_inicio específico (traslado), usar el configurado
  IF v_mes_inicio IS NULL THEN
    SELECT mes_inicio_pension INTO v_mes_inicio
    FROM anio_escolar_config WHERE anio_lectivo = p_anio;
  END IF;

  -- 1. Generar cuota de ingreso (solo alumnos nuevos con la opción activada)
  IF v_tipo_ingreso = 'nuevo' AND v_cuota_ingreso = TRUE THEN
    INSERT INTO cuotas_estudiante
      (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento)
    VALUES
      (p_id_matricula, 'cuota_ingreso', NULL, p_anio, v_monto_ingreso, CURDATE());
  END IF;

  -- 2. Generar cuota de matrícula (todos excepto si ya no aplica)
  IF (SELECT matricula_aplicada FROM matriculas WHERE id = p_id_matricula) = TRUE THEN
    INSERT INTO cuotas_estudiante
      (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento)
    VALUES
      (p_id_matricula, 'matricula', NULL, p_anio, v_monto_matricula,
       DATE_FORMAT(CONCAT(p_anio, '-', LPAD(v_mes_inicio, 2, '0'), '-01'), '%Y-%m-15'));
  END IF;

  -- 3. Generar pensiones mensuales (desde el mes de inicio hasta diciembre)
  SET v_mes = v_mes_inicio;
  WHILE v_mes <= 12 DO
    SET v_vencimiento = DATE_FORMAT(
      CONCAT(p_anio, '-', LPAD(v_mes, 2, '0'), '-01'), '%Y-%m-15');

    INSERT INTO cuotas_estudiante
      (id_matricula, tipo_cuota, mes, anio, monto_original, fecha_vencimiento)
    VALUES
      (p_id_matricula, 'pension', v_mes, p_anio, v_monto_pension, v_vencimiento);

    SET v_mes = v_mes + 1;
  END WHILE;

END$$
DELIMITER ;
```

---

### 3.7 Vistas útiles para el Dashboard de Cobros

```sql
-- Vista: Resumen financiero del mes actual
CREATE VIEW v_cobros_mes_actual AS
SELECT
  m.nivel,
  ce.tipo_cuota,
  ce.mes,
  COUNT(*)                                      AS total_cuotas,
  SUM(ce.monto_final)                           AS monto_total_esperado,
  SUM(COALESCE(pagado.total_abonado, 0))        AS monto_recaudado,
  SUM(ce.monto_final) - SUM(COALESCE(pagado.total_abonado, 0)) AS saldo_pendiente
FROM cuotas_estudiante ce
JOIN matriculas m ON m.id = ce.id_matricula
LEFT JOIN (
  SELECT id_cuota, SUM(monto_abonado) AS total_abonado
  FROM pagos_estudiantes
  WHERE anulado = FALSE
  GROUP BY id_cuota
) pagado ON pagado.id_cuota = ce.id
WHERE ce.anio = YEAR(CURDATE())
  AND (ce.mes = MONTH(CURDATE()) OR ce.mes IS NULL)
GROUP BY m.nivel, ce.tipo_cuota, ce.mes;

-- Vista: Alumnos con saldo pendiente (para alertas de morosidad)
CREATE VIEW v_morosos AS
SELECT
  e.id               AS id_estudiante,
  e.nombre           AS nombre_estudiante,
  m.nivel,
  m.grado,
  m.seccion,
  ce.tipo_cuota,
  ce.mes,
  ce.monto_final,
  COALESCE(SUM(p.monto_abonado), 0)  AS pagado,
  ce.monto_final - COALESCE(SUM(p.monto_abonado), 0) AS deuda,
  ce.fecha_vencimiento,
  DATEDIFF(CURDATE(), ce.fecha_vencimiento) AS dias_vencido
FROM cuotas_estudiante ce
JOIN matriculas m ON m.id = ce.id_matricula
JOIN estudiantes e ON e.id = m.id_estudiante
LEFT JOIN pagos_estudiantes p ON p.id_cuota = ce.id AND p.anulado = FALSE
WHERE ce.estado IN ('pendiente', 'vencido', 'pagado_parcial')
  AND ce.anio = YEAR(CURDATE())
GROUP BY ce.id, e.id, m.nivel, m.grado, m.seccion
HAVING deuda > 0;
```

---

## 4. Flujo Completo: Matrícula de Alumno Nuevo vs. Traslado

```mermaid
flowchart TD
    A([Inicio: Registrar Alumno]) --> B{¿Es nuevo en el sistema?}

    B -- "Sí (primer ingreso histórico)" --> C[Tipo: 'nuevo']
    B -- "No, viene de otro colegio" --> D[Tipo: 'traslado_entrada']
    B -- "No, ya estuvo aquí antes" --> E[Tipo: 'reingreso']
    B -- "Pasa de grado" --> F[Tipo: 'promocion']

    C --> G[Registrar: colegio_origen = NULL\nbimestre_ingreso = 1\nmes_inicio_cobro = mes_config]
    D --> H[Registrar: colegio_origen, codigo_modular_origen\nbimestre_ingreso = bimestre_actual\nmes_inicio_cobro = mes_actual\nnotas_bimestres_anteriores = JSON con notas previas]
    E --> I[Registrar igual que nuevo\npero cuota_ingreso_aplicada = FALSE]
    F --> J[Registrar igual que reingreso\ncuota_ingreso_aplicada = FALSE\nmatriculado automáticamente en inicio de año]

    G --> K{¿Cobra cuota de ingreso?}
    K -- "Sí" --> L[cuota_ingreso_aplicada = TRUE]
    K -- "No, a criterio" --> M[cuota_ingreso_aplicada = FALSE]

    L --> N[CALL sp_generar_cuotas_matricula]
    M --> N
    H --> N
    I --> N
    J --> N

    N --> O{Stored Procedure genera automáticamente:}
    O --> P["✅ Cuota de ingreso (si aplica y es 'nuevo')"]
    O --> Q["✅ Cuota de matrícula (monto ≤ 1 pensión)"]
    O --> R["✅ Pensiones mensuales\n(desde mes_inicio_cobro hasta diciembre)"]

    P --> S[Cuotas creadas en cuotas_estudiante]
    Q --> S
    R --> S

    S --> T[Sistema muestra resumen de deuda inicial]
    T --> U([Matrícula completada ✅])
```

---

## 5. Flujo de Traslado de Salida

```mermaid
flowchart TD
    A([Alumno solicita retiro/traslado]) --> B[Admin registra en matriculas]
    B --> C["estado = 'trasladado_salida'\nfecha_retiro = fecha actual\ncolegio_destino = nombre del colegio de destino\nultimo_bimestre_evaluado = bimestre actual"]
    C --> D[Sistema anula automáticamente las pensiones futuras]
    D --> E{"¿Tiene deuda pendiente?"}
    E -- Sí --> F[Se registra deuda pendiente\nse notifica al apoderado]
    E -- No --> G[Se genera Constancia de Retiro PDF]
    F --> H[Admin gestiona liquidación]
    H --> G
    G --> I["Documento incluye:\n• Notas hasta último bimestre\n• Asistencia hasta fecha de retiro\n• Estado de pagos liquidado"]
    I --> J([Retiro completado ✅])
```

---

## 6. Reglas de Negocio Implementadas en BD (Constraints y Triggers)

```sql
-- TRIGGER: Al anular pensiones futuras cuando un alumno se retira
DELIMITER $$
CREATE TRIGGER tr_anular_cuotas_al_retirar
AFTER UPDATE ON matriculas
FOR EACH ROW
BEGIN
  IF NEW.estado IN ('retirado', 'trasladado_salida') AND OLD.estado = 'activo' THEN
    -- Anular pensiones futuras (mes posterior a la fecha de retiro)
    UPDATE cuotas_estudiante
    SET estado = 'anulado'
    WHERE id_matricula = NEW.id
      AND tipo_cuota = 'pension'
      AND mes > MONTH(NEW.fecha_retiro)
      AND estado = 'pendiente';
  END IF;
END$$
DELIMITER ;

-- TRIGGER: Actualizar estado de cuota cuando se registra un pago
DELIMITER $$
CREATE TRIGGER tr_actualizar_estado_cuota
AFTER INSERT ON pagos_estudiantes
FOR EACH ROW
BEGIN
  DECLARE v_monto_final DECIMAL(10,2);
  DECLARE v_total_pagado DECIMAL(10,2);

  SELECT monto_final INTO v_monto_final
  FROM cuotas_estudiante WHERE id = NEW.id_cuota;

  SELECT COALESCE(SUM(monto_abonado), 0) INTO v_total_pagado
  FROM pagos_estudiantes WHERE id_cuota = NEW.id_cuota AND anulado = FALSE;

  UPDATE cuotas_estudiante
  SET estado = CASE
    WHEN v_total_pagado >= v_monto_final THEN 'pagado'
    WHEN v_total_pagado > 0              THEN 'pagado_parcial'
    ELSE 'pendiente'
  END
  WHERE id = NEW.id_cuota;
END$$
DELIMITER ;

-- TRIGGER: Marcar cuotas como vencidas automáticamente
-- (se ejecuta con un evento programado o desde el backend al cargar el dashboard)
DELIMITER $$
CREATE EVENT ev_marcar_cuotas_vencidas
ON SCHEDULE EVERY 1 DAY
STARTS CURRENT_DATE
DO
  UPDATE cuotas_estudiante
  SET estado = 'vencido'
  WHERE estado = 'pendiente'
    AND fecha_vencimiento < CURDATE();
$$
DELIMITER ;
```

---

## 7. Tabla Completa de Nuevas Tablas y Cambios

### Tablas NUEVAS para los módulos de Cobros y Traslados:

| Tabla | Propósito |
|:---|:---|
| `anio_escolar_config` | Monto de pensiones, matrícula, cuota de ingreso por año y nivel. Con CHECK que valida la restricción legal. |
| `matriculas` | Registro formal de cada matrícula con tipo de ingreso, datos de traslado y estado. |
| `cuotas_estudiante` | Cuotas individuales generadas por matrícula: cuota de ingreso, matrícula y pensiones mensuales. |
| `pagos_estudiantes` | Cada abono o pago completo a una cuota específica, con correlativo de recibo. |

### Stored Procedures:

| Nombre | Qué hace |
|:---|:---|
| `sp_generar_cuotas_matricula` | Genera automáticamente todas las cuotas al formalizar una matrícula según tipo de ingreso. |

### Triggers:

| Nombre | Cuándo se activa |
|:---|:---|
| `tr_anular_cuotas_al_retirar` | Cuando un alumno se retira: anula las pensiones futuras pendientes. |
| `tr_actualizar_estado_cuota` | Cuando se registra un pago: actualiza el estado de la cuota (pendiente → parcial → pagado). |

### Evento programado:

| Nombre | Frecuencia |
|:---|:---|
| `ev_marcar_cuotas_vencidas` | Diario: marca como `vencido` las cuotas pasada su fecha de vencimiento. |

### Vistas SQL:

| Vista | Uso |
|:---|:---|
| `v_historial_escolar` | Trayectoria completa de un estudiante a lo largo de los años (todos sus registros de matrícula). |
| `v_cobros_mes_actual` | Resumen financiero del mes: esperado vs. recaudado vs. pendiente por nivel y tipo de cuota. |
| `v_morosos` | Lista de alumnos con saldo vencido, días de mora y monto de deuda para alertas y seguimiento. |

---

*Documento listo para generar el script SQL completo de la BD.*

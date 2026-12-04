-- ============================================================================
--  SERUNA DB v3.2 — SCRIPT DE DATOS FICTICIOS (DEMO / PRUEBAS DE DASHBOARD)
--  Colegio Particular Excelencia Seruna S.R.L. — Sede Juliaca
--
--  Qué inserta este script:
--    - 8 docentes (@demo.seruna.edu.pe) con contratos (fijo y por horas)
--    - Cursos oficiales (1 área SIAGIE = 1 curso) en los 11 grados activos
--    - 60 apoderados (@demo.seruna.edu.pe) — algunos con 2 hijos
--    - 90 estudiantes (@demo.seruna.edu.pe) repartidos en Primaria 1°-6° y Secundaria 1°-5°
--    - 90 matrículas (promoción, nuevos, traslados de entrada, retiros)
--    - Cuotas generadas vía sp_generar_cuotas_matricula()
--    - Pagos reales (totales, parciales y pendientes/vencidos) vía sp_registrar_pago_estudiante()
--    - Calificaciones C/B/A/AD por capacidades en Bimestres 1 y 2
--    - Asistencia diaria de hoy y días previos (estudiantes y docentes)
--    - Observaciones, incidencias, comunicados y eventos escolares
--
--  Clave de todas las cuentas demo: Demo@2026!
--  Al final del archivo tienes el bloque COMENTADO para borrar TODO lo demo.
-- ============================================================================

USE seruna_db;

SET @DEMO_HASH = '$2b$10$qy.mJNpNgbp/F525nUT6JOsj9pQusZseQDULNOhNPBK9IR2Mq3LbC';
SET @ANIO_ACTUAL = YEAR(CURDATE());
SET @MES_ACTUAL  = MONTH(CURDATE());

-- Asegurar que exista configuración económica para el año actual
INSERT INTO anio_escolar_config (
    anio,
    monto_cuota_ingreso_inicial, monto_matricula_inicial, monto_pension_inicial,
    monto_cuota_ingreso_primaria, monto_matricula_primaria, monto_pension_primaria,
    monto_cuota_ingreso_secundaria, monto_matricula_secundaria, monto_pension_secundaria,
    dias_mora, porcentaje_mora, fecha_inicio_anio, fecha_fin_anio, activo
)
VALUES (
    @ANIO_ACTUAL,
    0.00, 120.00, 180.00,
    100.00, 150.00, 200.00,
    120.00, 180.00, 250.00,
    5, 2.00,
    DATE(CONCAT(@ANIO_ACTUAL, '-03-10')),
    DATE(CONCAT(@ANIO_ACTUAL, '-12-19')),
    1
)
ON DUPLICATE KEY UPDATE activo = 1;

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_cargar_datos_demo_seruna$$

CREATE PROCEDURE sp_cargar_datos_demo_seruna()
BEGIN
    DECLARE v_anio          YEAR DEFAULT YEAR(CURDATE());
    DECLARE v_mes           TINYINT UNSIGNED DEFAULT MONTH(CURDATE());
    DECLARE v_id_admin      INT UNSIGNED;
    DECLARE v_i             INT DEFAULT 1;
    DECLARE v_id_usr        INT UNSIGNED;
    DECLARE v_id_prof       INT UNSIGNED;
    DECLARE v_id_apo        INT UNSIGNED;
    DECLARE v_id_est        INT UNSIGNED;
    DECLARE v_id_gs         INT UNSIGNED;
    DECLARE v_id_mat        INT UNSIGNED;
    DECLARE v_id_cont       INT UNSIGNED;
    DECLARE v_tipo_ing      VARCHAR(20);
    DECLARE v_cuota_ing     TINYINT(1);
    DECLARE v_mes_cobro     TINYINT UNSIGNED;
    DECLARE v_colegio_orig  VARCHAR(200);
    DECLARE v_bim_ing       TINYINT UNSIGNED;
    DECLARE v_nom           VARCHAR(100);
    DECLARE v_ap1           VARCHAR(100);
    DECLARE v_ap2           VARCHAR(100);
    DECLARE v_gen           CHAR(1);
    DECLARE v_total_gs      INT;
    DECLARE v_gs_idx        INT;
    DECLARE v_c_id          INT UNSIGNED;
    DECLARE v_c_monto       DECIMAL(8,2);
    DECLARE v_c_tipo        VARCHAR(20);
    DECLARE v_c_mes         TINYINT UNSIGNED;
    DECLARE v_done_cuotas   INT DEFAULT 0;
    DECLARE v_nota_lit      VARCHAR(2);
    DECLARE v_rand_val      DOUBLE;
    DECLARE v_pago_monto    DECIMAL(8,2);
    DECLARE v_metodo        VARCHAR(20);
    DECLARE v_recibo_seq    INT DEFAULT 1;

    -- Cursor para generar pagos demo sobre cuotas recién creadas
    DECLARE cur_cuotas CURSOR FOR
        SELECT ce.id, ce.monto_final, ce.tipo_cuota, ce.mes
        FROM cuotas_estudiante ce
        JOIN matriculas m ON m.id = ce.id_matricula
        JOIN estudiantes e ON e.id = m.id_estudiante
        JOIN usuarios u ON u.id = e.id_usuario
        WHERE u.email LIKE '%@demo.seruna.edu.pe'
          AND ce.anio = v_anio
          AND ce.estado = 'pendiente';

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done_cuotas = 1;

    SELECT id INTO v_id_admin FROM usuarios WHERE rol = 'admin' LIMIT 1;

    -- ========================================================================
    -- 1. CREAR 8 DOCENTES DEMO + CONTRATOS + HORAS + PAGOS
    -- ========================================================================
    SET v_i = 1;
    WHILE v_i <= 8 DO
        SET v_nom = ELT(v_i, 'Carlos', 'Elena', 'Marco', 'Lucía', 'Jorge', 'Patricia', 'Raúl', 'Sofía');
        SET v_ap1 = ELT(v_i, 'Quispe', 'Mamani', 'Condori', 'Apaza', 'Huanca', 'Choque', 'Flores', 'Ticona');
        SET v_ap2 = ELT(v_i, 'Puma', 'Cahuana', 'Laura', 'Yana', 'Turpo', 'Nina', 'Ramos', 'Vargas');

        INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol, activo)
        VALUES (
            v_nom,
            CONCAT(v_ap1, ' ', v_ap2),
            CONCAT('docente', v_i, '@demo.seruna.edu.pe'),
            @DEMO_HASH,
            'docente',
            1
        );
        SET v_id_usr = LAST_INSERT_ID();

        INSERT INTO profesores (id_usuario, dni, nombre, apellido_paterno, apellido_materno, especialidad, telefono, fecha_ingreso, activo)
        VALUES (
            v_id_usr,
            CONCAT('4100000', v_i),
            v_nom, v_ap1, v_ap2,
            ELT(v_i, 'Matemática', 'Comunicación', 'Ciencia y Tecnología', 'Inglés', 'Ciencias Sociales', 'Arte y Cultura', 'Educación Física', 'Primaria General'),
            CONCAT('95110000', v_i),
            DATE(CONCAT(v_anio - 2, '-03-01')),
            1
        );
        SET v_id_prof = LAST_INSERT_ID();

        -- 5 docentes con sueldo fijo, 3 por horas
        IF v_i <= 5 THEN
            INSERT INTO contratos_docentes (id_profesor, anio, tipo_contrato, sueldo_mensual, fecha_inicio, activo)
            VALUES (v_id_prof, v_anio, 'sueldo_fijo', 2200.00 + (v_i * 100), DATE(CONCAT(v_anio, '-03-01')), 1);
            SET v_id_cont = LAST_INSERT_ID();

            INSERT INTO pagos_docentes (id_profesor, id_contrato, mes, anio, monto_base, descuentos, bonificaciones, fecha_pago, metodo_pago, id_usuario_reg)
            VALUES (v_id_prof, v_id_cont, v_mes, v_anio, 2200.00 + (v_i * 100), 0.00, 100.00, CURDATE(), 'transferencia', v_id_admin);
        ELSE
            INSERT INTO contratos_docentes (id_profesor, anio, tipo_contrato, tarifa_hora, horas_max_mes, fecha_inicio, activo)
            VALUES (v_id_prof, v_anio, 'por_horas', 32.00, 120.0, DATE(CONCAT(v_anio, '-03-01')), 1);
            SET v_id_cont = LAST_INSERT_ID();

            INSERT INTO horas_docentes (id_contrato, mes, anio, horas_trabajadas, estado, id_aprobador, fecha_aprobacion)
            VALUES (v_id_cont, v_mes, v_anio, 75.0 + (v_i * 5), 'aprobado', v_id_admin, NOW());

            INSERT INTO pagos_docentes (id_profesor, id_contrato, mes, anio, monto_base, descuentos, bonificaciones, fecha_pago, metodo_pago, id_usuario_reg)
            VALUES (v_id_prof, v_id_cont, v_mes, v_anio, (75.0 + (v_i * 5)) * 32.00, 0.00, 0.00, CURDATE(), 'transferencia', v_id_admin);
        END IF;

        -- Asistencia docente del día de hoy
        INSERT INTO asistencia_docentes (id_profesor, fecha, tipo, hora_marcacion, estado)
        VALUES (
            v_id_prof, CURDATE(), 'entrada',
            TIMESTAMP(CURDATE(), IF(v_i = 7, '07:52:00', '07:25:00')),
            IF(v_i = 7, 'tardanza', 'presente')
        );

        SET v_i = v_i + 1;
    END WHILE;

    -- ========================================================================
    -- 2. CREAR CURSOS OFICIALES (1 ÁREA SIAGIE = 1 CURSO) EN GRADOS ACTIVOS
    -- ========================================================================
    INSERT IGNORE INTO cursos (id_area, id_grado_seccion, anio, id_profesor, nombre, descripcion, activo)
    SELECT
        ac.id,
        gs.id,
        v_anio,
        (SELECT p.id FROM profesores p
         JOIN usuarios u ON u.id = p.id_usuario
         WHERE u.email LIKE '%@demo.seruna.edu.pe'
         ORDER BY MOD(p.id + ac.id + gs.id, 8), p.id LIMIT 1),
        CONCAT(ac.nombre, ' - ', gs.grado, '° ', UPPER(LEFT(gs.nivel, 1)), SUBSTRING(gs.nivel, 2), ' ', gs.seccion),
        CONCAT('[DEMO] Curso oficial ', ac.nombre),
        1
    FROM areas_curriculares ac
    JOIN grados_secciones gs ON gs.activo = 1
    WHERE ac.activo = 1
      AND (
          ac.nivel = 'ambos'
          OR ac.nivel = 'todos'
          OR (ac.nivel = 'primaria'   AND gs.nivel = 'primaria')
          OR (ac.nivel = 'secundaria' AND gs.nivel = 'secundaria')
      );

    -- ========================================================================
    -- 3. CREAR 60 APODERADOS DEMO
    -- ========================================================================
    SET v_i = 1;
    WHILE v_i <= 60 DO
        SET v_nom = ELT(1 + MOD(v_i - 1, 10), 'Juan', 'María', 'Pedro', 'Rosa', 'Luis', 'Carmen', 'Miguel', 'Ana', 'José', 'Laura');
        SET v_ap1 = ELT(1 + MOD(v_i - 1, 12), 'Quispe', 'Mamani', 'Condori', 'Apaza', 'Huanca', 'Choque', 'Flores', 'Ticona', 'Puma', 'Cahuana', 'Yana', 'Ramos');
        SET v_ap2 = ELT(1 + MOD(v_i + 3, 12), 'Laura', 'Turpo', 'Nina', 'Vargas', 'Chambi', 'Coila', 'Ccama', 'Parillo', 'Cruz', 'Suca', 'Hancco', 'Vilca');

        INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol, activo)
        VALUES (
            v_nom,
            CONCAT(v_ap1, ' ', v_ap2),
            CONCAT('apo', LPAD(v_i, 2, '0'), '@demo.seruna.edu.pe'),
            @DEMO_HASH,
            'apoderado',
            1
        );
        SET v_id_usr = LAST_INSERT_ID();

        INSERT INTO apoderados (id_usuario, dni, nombre, apellido_paterno, apellido_materno, telefono_celular, email_contacto, ocupacion, direccion)
        VALUES (
            v_id_usr,
            CONCAT('42', LPAD(v_i, 6, '0')),
            v_nom, v_ap1, v_ap2,
            CONCAT('951', LPAD(200000 + v_i, 6, '0')),
            CONCAT('apo', LPAD(v_i, 2, '0'), '@demo.seruna.edu.pe'),
            ELT(1 + MOD(v_i, 5), 'Comerciante', 'Docente', 'Ingeniero', 'Contador', 'Independiente'),
            CONCAT('Jr. Juliaca N.° ', 100 + v_i)
        );

        SET v_i = v_i + 1;
    END WHILE;

    -- ========================================================================
    -- 4. CREAR 90 ESTUDIANTES REPARTIDOS EN LOS 11 GRADOS + MATRÍCULAS + CUOTAS
    -- ========================================================================
    SELECT COUNT(*) INTO v_total_gs FROM grados_secciones WHERE activo = 1;

    SET v_i = 1;
    WHILE v_i <= 90 DO
        SET v_gen = IF(MOD(v_i, 2) = 0, 'F', 'M');
        SET v_nom = IF(v_gen = 'F',
            ELT(1 + MOD(v_i - 1, 10), 'Camila', 'Valeria', 'Luciana', 'Sofía', 'Mariana', 'Antonella', 'Valentina', 'Gabriela', 'Andrea', 'Fernanda'),
            ELT(1 + MOD(v_i - 1, 10), 'Mateo', 'Santiago', 'Sebastián', 'Alejandro', 'Diego', 'Nicolás', 'Gabriel', 'Adrián', 'Rodrigo', 'Joaquín')
        );
        SET v_ap1 = ELT(1 + MOD(v_i - 1, 12), 'Quispe', 'Mamani', 'Condori', 'Apaza', 'Huanca', 'Choque', 'Flores', 'Ticona', 'Puma', 'Cahuana', 'Yana', 'Ramos');
        SET v_ap2 = ELT(1 + MOD(v_i + 4, 12), 'Laura', 'Turpo', 'Nina', 'Vargas', 'Chambi', 'Coila', 'Ccama', 'Parillo', 'Cruz', 'Suca', 'Hancco', 'Vilca');

        INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol, activo)
        VALUES (
            v_nom,
            CONCAT(v_ap1, ' ', v_ap2),
            CONCAT('est', LPAD(v_i, 2, '0'), '@demo.seruna.edu.pe'),
            @DEMO_HASH,
            'estudiante',
            1
        );
        SET v_id_usr = LAST_INSERT_ID();

        INSERT INTO estudiantes (id_usuario, dni, codigo_siagie, nombre, apellido_paterno, apellido_materno, fecha_nacimiento, genero, direccion, telefono)
        VALUES (
            v_id_usr,
            CONCAT('71', LPAD(v_i, 6, '0')),
            CONCAT('S', v_anio, LPAD(v_i, 3, '0')),
            v_nom, v_ap1, v_ap2,
            DATE_SUB(CURDATE(), INTERVAL (7 + MOD(v_i, 10)) YEAR),
            v_gen,
            CONCAT('Av. Circunvalación N.° ', 200 + v_i, ', Juliaca'),
            CONCAT('951', LPAD(300000 + v_i, 6, '0'))
        );
        SET v_id_est = LAST_INSERT_ID();

        -- Vincular con apoderado (primeros 60 con 1..60; 61..90 hermanos de 1..30)
        SELECT a.id INTO v_id_apo
        FROM apoderados a
        JOIN usuarios u ON u.id = a.id_usuario
        WHERE u.email = CONCAT('apo', LPAD(IF(v_i <= 60, v_i, v_i - 30), 2, '0'), '@demo.seruna.edu.pe');

        INSERT INTO apoderado_estudiante (id_apoderado, id_estudiante, parentesco, es_apoderado_legal, puede_ver_pagos, puede_ver_notas, puede_ver_asistencia, puede_ver_obs)
        VALUES (v_id_apo, v_id_est, IF(MOD(v_i, 2) = 0, 'madre', 'padre'), 1, 1, 1, 1, 1);

        -- Asignar grado/sección repartido equitativamente en los 11 grados activos
        SET v_gs_idx = MOD(v_i - 1, v_total_gs);
        SELECT id INTO v_id_gs
        FROM grados_secciones
        WHERE activo = 1
        ORDER BY nivel, grado, seccion
        LIMIT 1 OFFSET v_gs_idx;

        -- Tipo de ingreso realista:
        --   1..65  -> promocion
        --   66..80 -> nuevo (con cuota de ingreso)
        --   81..86 -> traslado_entrada (inicia cobro en junio)
        --   87..90 -> reingreso
        IF v_i <= 65 THEN
            SET v_tipo_ing = 'promocion'; SET v_cuota_ing = 0; SET v_mes_cobro = 3;
            SET v_colegio_orig = NULL; SET v_bim_ing = NULL;
        ELSEIF v_i <= 80 THEN
            SET v_tipo_ing = 'nuevo'; SET v_cuota_ing = 1; SET v_mes_cobro = 3;
            SET v_colegio_orig = NULL; SET v_bim_ing = NULL;
        ELSEIF v_i <= 86 THEN
            SET v_tipo_ing = 'traslado_entrada'; SET v_cuota_ing = 0; SET v_mes_cobro = 6;
            SET v_colegio_orig = 'I.E.P. Santa Rosa - Juliaca'; SET v_bim_ing = 2;
        ELSE
            SET v_tipo_ing = 'reingreso'; SET v_cuota_ing = 0; SET v_mes_cobro = 3;
            SET v_colegio_orig = NULL; SET v_bim_ing = NULL;
        END IF;

        INSERT INTO matriculas (
            id_estudiante, id_grado_seccion, anio, tipo_ingreso, fecha_matricula,
            colegio_origen, codigo_modular_origen, bimestre_ingreso, mes_inicio_cobro,
            cuota_ingreso_aplicada, estado, observaciones
        )
        VALUES (
            v_id_est, v_id_gs, v_anio, v_tipo_ing,
            IF(v_tipo_ing = 'traslado_entrada', DATE(CONCAT(v_anio, '-06-05')), DATE(CONCAT(v_anio, '-02-15'))),
            v_colegio_orig, IF(v_tipo_ing = 'traslado_entrada', '0548712', NULL), v_bim_ing, v_mes_cobro,
            v_cuota_ing, 'activo', '[DEMO]'
        );
        SET v_id_mat = LAST_INSERT_ID();

        -- Generar cuotas automáticas
        CALL sp_generar_cuotas_matricula(v_id_mat, v_anio);

        -- Token QR demo
        INSERT INTO tokens_qr (tipo_usuario, id_ref, token_hash, activo)
        VALUES ('estudiante', v_id_est, SHA2(CONCAT('DEMO-QR-EST-', v_id_est), 256), 1);

        -- Asistencia del día de hoy (82% presente, 12% tardanza, 6% ausente)
        INSERT INTO registros_asistencia (id_estudiante, id_grado_seccion, fecha, tipo, hora_marcacion, estado)
        VALUES (
            v_id_est, v_id_gs, CURDATE(), 'entrada',
            TIMESTAMP(CURDATE(), IF(MOD(v_i, 9) = 0, '08:05:00', '07:40:00')),
            CASE
                WHEN MOD(v_i, 17) = 0 THEN 'ausente'
                WHEN MOD(v_i, 9)  = 0 THEN 'tardanza'
                ELSE 'presente'
            END
        );

        -- Asistencia de ayer
        INSERT INTO registros_asistencia (id_estudiante, id_grado_seccion, fecha, tipo, hora_marcacion, estado)
        VALUES (
            v_id_est, v_id_gs, DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'entrada',
            TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '07:42:00'),
            IF(MOD(v_i, 15) = 0, 'ausente', 'presente')
        );

        SET v_i = v_i + 1;
    END WHILE;

    -- Simular 3 retiros / traslados de salida (dispara tr_anular_cuotas_al_retirar)
    UPDATE matriculas m
    JOIN estudiantes e ON e.id = m.id_estudiante
    JOIN usuarios u    ON u.id = e.id_usuario
    SET m.estado = 'trasladado_salida',
        m.fecha_retiro = CURDATE(),
        m.motivo_retiro = '[DEMO] Traslado familiar de ciudad'
    WHERE u.email IN ('est88@demo.seruna.edu.pe', 'est89@demo.seruna.edu.pe', 'est90@demo.seruna.edu.pe');

    -- ========================================================================
    -- 5. REGISTRAR PAGOS REALES SOBRE CUOTAS (PARA VER DASHBOARD Y MOROSOS)
    -- ========================================================================
    SET v_done_cuotas = 0;
    OPEN cur_cuotas;
    loop_cuotas: LOOP
        FETCH cur_cuotas INTO v_c_id, v_c_monto, v_c_tipo, v_c_mes;
        IF v_done_cuotas = 1 THEN
            LEAVE loop_cuotas;
        END IF;

        -- Solo procesamos pagos para matrícula, cuota_ingreso y pensiones hasta el mes actual
        IF v_c_tipo IN ('cuota_ingreso', 'matricula') OR (v_c_mes IS NOT NULL AND v_c_mes <= v_mes) THEN
            SET v_rand_val = RAND();
            SET v_metodo = ELT(1 + FLOOR(RAND() * 4), 'efectivo', 'yape', 'plin', 'transferencia');

            IF v_rand_val < 0.72 THEN
                -- 72% pagado completo (dispara tr_actualizar_estado_cuota)
                INSERT INTO pagos_estudiantes (id_cuota, recibo_numero, fecha_pago, monto_pagado, metodo_pago, numero_operacion, id_usuario_cajero)
                VALUES (v_c_id, CONCAT('REC-DEMO-', v_anio, '-', LPAD(v_recibo_seq, 6, '0')), NOW(), v_c_monto, v_metodo, CONCAT('OP-', FLOOR(100000 + RAND() * 899999)), v_id_admin);
                SET v_recibo_seq = v_recibo_seq + 1;
            ELSEIF v_rand_val < 0.86 THEN
                -- 14% pagado parcial (50%, dispara tr_actualizar_estado_cuota)
                SET v_pago_monto = ROUND(v_c_monto * 0.50, 2);
                INSERT INTO pagos_estudiantes (id_cuota, recibo_numero, fecha_pago, monto_pagado, metodo_pago, numero_operacion, id_usuario_cajero)
                VALUES (v_c_id, CONCAT('REC-DEMO-', v_anio, '-', LPAD(v_recibo_seq, 6, '0')), NOW(), v_pago_monto, v_metodo, CONCAT('OP-', FLOOR(100000 + RAND() * 899999)), v_id_admin);
                SET v_recibo_seq = v_recibo_seq + 1;
            END IF;
            -- ~14% queda pendiente/vencido para alimentar v_morosos
        END IF;
    END LOOP;
    CLOSE cur_cuotas;

    -- Marcar vencidas y generar notificaciones consolidadas para apoderados
    CALL sp_procesar_cuotas_vencidas();

    -- ========================================================================
    -- 6. CALIFICACIONES C/B/A/AD (BIMESTRE 1 Y 2) PARA RENDIMIENTO Y BOLETAS
    -- ========================================================================
    INSERT INTO calificaciones (id_matricula, id_capacidad, bimestre, nota, conclusion_desc, id_docente_registro)
    SELECT
        m.id,
        cap.id,
        b.bim,
        CASE
            WHEN MOD(m.id + cap.id + b.bim, 10) IN (0, 1) THEN 'AD'
            WHEN MOD(m.id + cap.id + b.bim, 10) IN (2, 3, 4, 5, 6) THEN 'A'
            WHEN MOD(m.id + cap.id + b.bim, 10) IN (7, 8) THEN 'B'
            ELSE 'C'
        END,
        CASE
            WHEN MOD(m.id + cap.id + b.bim, 10) IN (0, 1) THEN 'Demuestra dominio destacado en la capacidad evaluada.'
            WHEN MOD(m.id + cap.id + b.bim, 10) IN (2, 3, 4, 5, 6) THEN 'Alcanzó el nivel esperado en el desarrollo de la capacidad.'
            WHEN MOD(m.id + cap.id + b.bim, 10) IN (7, 8) THEN 'Requiere acompañamiento continuo para consolidar aprendizajes.'
            ELSE 'En inicio: necesita reforzamiento personalizado.'
        END,
        (SELECT p.id FROM profesores p JOIN usuarios u ON u.id = p.id_usuario WHERE u.email LIKE '%@demo.seruna.edu.pe' LIMIT 1)
    FROM matriculas m
    JOIN estudiantes e  ON e.id = m.id_estudiante
    JOIN usuarios u     ON u.id = e.id_usuario
    JOIN capacidades_area cap ON cap.activo = 1
    JOIN areas_curriculares ac ON ac.id = cap.id_area
    JOIN (SELECT 1 AS bim UNION ALL SELECT 2 AS bim) b
    WHERE u.email LIKE '%@demo.seruna.edu.pe'
      AND ac.codigo_siagie IN ('0001', '0004', '017', '057', '063');

    -- ========================================================================
    -- 7. OBSERVACIONES, INCIDENCIAS, COMUNICADOS Y EVENTOS DEMO
    -- ========================================================================
    INSERT INTO observaciones_estudiantes (id_matricula, id_docente, bimestre, tipo, contenido, visible_apoderado)
    SELECT m.id,
           (SELECT p.id FROM profesores p JOIN usuarios u ON u.id = p.id_usuario WHERE u.email LIKE '%@demo.seruna.edu.pe' LIMIT 1),
           2, 'logro', '[DEMO] Participación activa y puntualidad destacada durante el bimestre.', 1
    FROM matriculas m
    JOIN estudiantes e ON e.id = m.id_estudiante
    JOIN usuarios u    ON u.id = e.id_usuario
    WHERE u.email LIKE '%@demo.seruna.edu.pe'
    LIMIT 15;

    INSERT INTO incidencias_estudiantes (id_matricula, tipo, descripcion, nivel_gravedad, medida_tomada, id_docente, notificado_apoderado)
    SELECT m.id, 'uso_celular', '[DEMO] Uso de celular en horario de clase sin autorización.', 'leve', 'Llamado de atención verbal y entrega al finalizar la jornada.',
           (SELECT p.id FROM profesores p JOIN usuarios u ON u.id = p.id_usuario WHERE u.email LIKE '%@demo.seruna.edu.pe' LIMIT 1), 1
    FROM matriculas m
    JOIN estudiantes e ON e.id = m.id_estudiante
    JOIN usuarios u    ON u.id = e.id_usuario
    WHERE u.email LIKE '%@demo.seruna.edu.pe'
    LIMIT 5;

    INSERT INTO comunicados (titulo, contenido, id_autor, publico_objetivo, activo)
    VALUES
        ('[DEMO] Reunión de entrega de boletas - 2do Bimestre', 'Se convoca a todos los padres de familia de Primaria y Secundaria a la entrega de boletas este viernes a las 4:00 PM.', v_id_admin, 'apoderados', 1),
        ('[DEMO] Uso obligatorio de carnet QR en puerta', 'Todos los estudiantes deberán presentar su fotocheck con código QR al ingresar y salir del plantel.', v_id_admin, 'todos', 1);

    INSERT INTO eventos_escolares (titulo, descripcion, fecha_inicio, fecha_fin, lugar, tipo, id_creador)
    VALUES
        ('[DEMO] Feria de Ciencias Seruna', 'Exposición de proyectos de Ciencia y Tecnología.', DATE_ADD(NOW(), INTERVAL 10 DAY), DATE_ADD(NOW(), INTERVAL 10 DAY), 'Patio Principal - Sede Juliaca', 'academico', v_id_admin),
        ('[DEMO] Olimpiadas Escolares', 'Competencias deportivas internas.', DATE_ADD(NOW(), INTERVAL 20 DAY), DATE_ADD(NOW(), INTERVAL 21 DAY), 'Loza Deportiva', 'deportivo', v_id_admin);

END$$

DELIMITER ;

-- Ejecutar carga demo y eliminar el procedimiento temporal
CALL sp_cargar_datos_demo_seruna();
DROP PROCEDURE IF EXISTS sp_cargar_datos_demo_seruna;

-- Verificación rápida de lo insertado para el dashboard:
SELECT * FROM v_dashboard_kpi;
SELECT nivel, grado, seccion, capacidad_max, matriculados, pct_ocupacion FROM v_ocupacion_aulas;


-- ============================================================================
-- ============================================================================
--  BLOQUE DE LIMPIEZA (COMENTADO) — BORRA SOLO LOS DATOS FICTICIOS DEMO
--  Instrucciones: Cuando termines tus pruebas y quieras dejar la BD limpia,
--  quita los símbolos /* y */ de este bloque y ejecútalo en phpMyAdmin / MySQL.
--  NO borra configuracion_colegio, anio_escolar_config, areas_curriculares,
--  capacidades_area, grados_secciones ni el usuario admin@seruna.edu.pe.
-- ============================================================================
-- ============================================================================

/*
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Comunicados y eventos demo
DELETE FROM comunicados WHERE titulo LIKE '[DEMO]%';
DELETE FROM eventos_escolares WHERE titulo LIKE '[DEMO]%';

-- 2. Auditoría, historial y notificaciones relacionadas a cuentas demo
DELETE hc FROM historial_cuotas hc
JOIN cuotas_estudiante ce ON ce.id = hc.id_cuota
JOIN matriculas m         ON m.id  = ce.id_matricula
JOIN estudiantes e        ON e.id  = m.id_estudiante
JOIN usuarios u           ON u.id  = e.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

DELETE af FROM auditoria_financiera af
WHERE af.tabla_afectada = 'cuotas_estudiante'
  AND af.id_registro IN (
      SELECT ce.id FROM cuotas_estudiante ce
      JOIN matriculas m  ON m.id  = ce.id_matricula
      JOIN estudiantes e ON e.id  = m.id_estudiante
      JOIN usuarios u    ON u.id  = e.id_usuario
      WHERE u.email LIKE '%@demo.seruna.edu.pe'
  );

DELETE af FROM auditoria_financiera af
WHERE af.tabla_afectada = 'pagos_estudiantes'
  AND af.id_registro IN (
      SELECT pe.id FROM pagos_estudiantes pe
      JOIN cuotas_estudiante ce ON ce.id = pe.id_cuota
      JOIN matriculas m         ON m.id  = ce.id_matricula
      JOIN estudiantes e        ON e.id  = m.id_estudiante
      JOIN usuarios u           ON u.id  = e.id_usuario
      WHERE u.email LIKE '%@demo.seruna.edu.pe'
  );

DELETE n FROM notificaciones n
JOIN usuarios u ON u.id = n.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

-- 3. Pagos y cuotas de estudiantes demo
DELETE pe FROM pagos_estudiantes pe
JOIN cuotas_estudiante ce ON ce.id = pe.id_cuota
JOIN matriculas m         ON m.id  = ce.id_matricula
JOIN estudiantes e        ON e.id  = m.id_estudiante
JOIN usuarios u           ON u.id  = e.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

DELETE ce FROM cuotas_estudiante ce
JOIN matriculas m  ON m.id  = ce.id_matricula
JOIN estudiantes e ON e.id  = m.id_estudiante
JOIN usuarios u    ON u.id  = e.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

-- 4. Calificaciones, observaciones, incidencias y matrículas demo
DELETE cal FROM calificaciones cal
JOIN matriculas m  ON m.id  = cal.id_matricula
JOIN estudiantes e ON e.id  = m.id_estudiante
JOIN usuarios u    ON u.id  = e.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

DELETE obs FROM observaciones_estudiantes obs
JOIN matriculas m  ON m.id  = obs.id_matricula
JOIN estudiantes e ON e.id  = m.id_estudiante
JOIN usuarios u    ON u.id  = e.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

DELETE inc FROM incidencias_estudiantes inc
JOIN matriculas m  ON m.id  = inc.id_matricula
JOIN estudiantes e ON e.id  = m.id_estudiante
JOIN usuarios u    ON u.id  = e.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

DELETE m FROM matriculas m
JOIN estudiantes e ON e.id = m.id_estudiante
JOIN usuarios u    ON u.id = e.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

-- 5. Asistencia, QR y vínculos de apoderados demo
DELETE tq FROM tokens_qr tq
WHERE tq.tipo_usuario = 'estudiante'
  AND tq.id_ref IN (
      SELECT e.id FROM estudiantes e
      JOIN usuarios u ON u.id = e.id_usuario
      WHERE u.email LIKE '%@demo.seruna.edu.pe'
  );

DELETE ra FROM registros_asistencia ra
JOIN estudiantes e ON e.id = ra.id_estudiante
JOIN usuarios u    ON u.id = e.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

DELETE ad FROM asistencia_docentes ad
JOIN profesores p ON p.id = ad.id_profesor
JOIN usuarios u   ON u.id = p.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

DELETE ae FROM apoderado_estudiante ae
JOIN estudiantes e ON e.id = ae.id_estudiante
JOIN usuarios u    ON u.id = e.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

-- 6. Cursos demo y planilla docente demo
DELETE FROM cursos WHERE descripcion LIKE '[DEMO]%';

DELETE pd FROM pagos_docentes pd
JOIN profesores p ON p.id = pd.id_profesor
JOIN usuarios u   ON u.id = p.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

DELETE hd FROM horas_docentes hd
JOIN contratos_docentes cd ON cd.id = hd.id_contrato
JOIN profesores p          ON p.id  = cd.id_profesor
JOIN usuarios u            ON u.id  = p.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

DELETE cd FROM contratos_docentes cd
JOIN profesores p ON p.id = cd.id_profesor
JOIN usuarios u   ON u.id = p.id_usuario
WHERE u.email LIKE '%@demo.seruna.edu.pe';

-- 7. Usuarios demo (por ON DELETE CASCADE elimina estudiantes, profesores y apoderados)
DELETE FROM usuarios WHERE email LIKE '%@demo.seruna.edu.pe';

SET FOREIGN_KEY_CHECKS = 1;
*/

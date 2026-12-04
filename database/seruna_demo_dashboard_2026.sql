-- MySQL 8 / Seruna v3.2. Only for a disposable MySQL instance.
-- Load seruna_db_v3.2_completa.sql on that instance first.
-- In the same SQL session, before running this file:
-- SET @seruna_confirmacion_demo = 'CARGAR_DEMO_AISLADA';
-- Demo admin: admin.dashboard@example.test / SerunaDemo!2026
-- The academic and payment sample is fixed as of 2026-12-03.

DROP PROCEDURE IF EXISTS sp_seruna_demo_dashboard_2026;
DELIMITER $$

CREATE PROCEDURE sp_seruna_demo_dashboard_2026()
demo: BEGIN
    DECLARE v_corte DATE DEFAULT '2026-12-03';
    DECLARE v_admin INT UNSIGNED;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        DROP TEMPORARY TABLE IF EXISTS tmp_seruna_demo_dashboard_2026;
        DROP TEMPORARY TABLE IF EXISTS tmp_seruna_demo_abonos_2026;
        RESIGNAL;
    END;

    IF COALESCE(@seruna_confirmacion_demo, '') <> 'CARGAR_DEMO_AISLADA'
       OR COALESCE(DATABASE(), '') <> 'seruna_db' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Seleccione seruna_db en una instancia aislada y confirme la carga demo.';
    END IF;

    START TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM anio_escolar_config WHERE anio=2026 AND activo=1)
       OR NOT EXISTS (
           SELECT 1 FROM usuarios
           WHERE email='admin@seruna.edu.pe' AND rol='admin'
             AND password_hash='$2b$12$REEMPLAZAR_CON_HASH_BCRYPT_REAL_GENERADO_EN_BACKEND'
       )
       OR EXISTS (
           SELECT 1 FROM usuarios WHERE NOT (
               (email='admin@seruna.edu.pe' AND rol='admin')
               OR (email='admin.dashboard@example.test' AND rol='admin')
               OR (email REGEXP '^demo-kpi-[ps][1-6]-[0-9]{2}@example[.]test$' AND rol='estudiante' AND activo=0)
           )
       )
       OR EXISTS (
           SELECT 1 FROM estudiantes e JOIN usuarios u ON u.id=e.id_usuario
           WHERE NOT (e.dni LIKE 'DEMO-KPI-%' AND u.email LIKE 'demo-kpi-%@example.test')
       )
       OR EXISTS (
           SELECT 1 FROM matriculas m JOIN estudiantes e ON e.id=m.id_estudiante
           WHERE e.dni NOT LIKE 'DEMO-KPI-%' OR m.anio<>2026
       )
       OR EXISTS (SELECT 1 FROM pagos_estudiantes WHERE recibo_numero NOT LIKE 'DEMO-KPI-%') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Carga rechazada: se requiere una instalacion base v3.2 exclusiva para la demo.';
    END IF;

    IF EXISTS (SELECT 1 FROM usuarios WHERE email='admin.dashboard@example.test') THEN
        COMMIT;
        SELECT 'La muestra ya estaba cargada; no se modificaron los datos.' AS resultado;
        LEAVE demo;
    END IF;

    IF (SELECT COUNT(*) FROM grados_secciones
        WHERE nivel IN ('primaria','secundaria') AND seccion='A' AND activo=1) <> 11 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Faltan las 11 secciones activas del catalogo base v3.2.';
    END IF;

    CREATE TEMPORARY TABLE tmp_seruna_demo_dashboard_2026 (
        codigo VARCHAR(20) PRIMARY KEY,
        email VARCHAR(150) NOT NULL,
        id_seccion INT UNSIGNED NOT NULL,
        nivel VARCHAR(12) NOT NULL,
        grado INT NOT NULL,
        numero INT NOT NULL,
        nombre VARCHAR(100) NOT NULL,
        fecha_nacimiento DATE NOT NULL,
        traslado TINYINT NOT NULL,
        retiro TINYINT NOT NULL
    ) ENGINE=InnoDB;

    INSERT INTO tmp_seruna_demo_dashboard_2026
        (codigo,email,id_seccion,nivel,grado,numero,nombre,fecha_nacimiento,traslado,retiro)
    WITH RECURSIVE numeros AS (
        SELECT 1 AS n UNION ALL SELECT n+1 FROM numeros WHERE n<35
    )
    SELECT CONCAT('DEMO-KPI-',UPPER(LEFT(s.nivel,1)),s.grado,'-',LPAD(n.n,2,'0')),
        CONCAT('demo-kpi-',LEFT(s.nivel,1),s.grado,'-',LPAD(n.n,2,'0'),'@example.test'),
        s.id,s.nivel,s.grado,n.n,
        ELT(1+MOD(n.n+s.grado,12),'Alma','Bruno','Camila','Diego','Elena','Fabian',
            'Gabriela','Hugo','Irene','Javier','Lucia','Mateo'),
        MAKEDATE(2021-s.grado-IF(s.nivel='secundaria',6,0),12+MOD(n.n*23,65)),
        MOD(n.n+s.grado,11)=0,n.n=1 AND MOD(s.grado,2)=0
    FROM grados_secciones s JOIN numeros n
        ON n.n<=LEAST(s.capacidad_max,CASE
            WHEN s.grado=1 THEN IF(s.nivel='primaria',30,32)
            WHEN s.grado=5 THEN IF(s.nivel='primaria',13,20)
            ELSE 14+MOD(s.grado*7+IF(s.nivel='secundaria',6,0),17)
        END)
    WHERE s.nivel IN ('primaria','secundaria') AND s.activo=1 AND s.seccion='A';

    INSERT INTO usuarios (nombre,apellidos,email,password_hash,rol)
    VALUES ('Admin','Demo Dashboard','admin.dashboard@example.test',
            '$2b$12$tVjQa4OSnAzkW2SOMBsfte2jbIiGpAIHHznBPRfcdi5lR6.GzqnA.','admin');
    SET v_admin = LAST_INSERT_ID();

    INSERT INTO usuarios (nombre,apellidos,email,password_hash,rol,activo)
    SELECT nombre,'Estudiante Demo',email,'CUENTA_DEMO_INACTIVA','estudiante',0
    FROM tmp_seruna_demo_dashboard_2026;

    INSERT INTO estudiantes (id_usuario,dni,nombre,apellido_paterno,apellido_materno,fecha_nacimiento,genero)
    SELECT u.id,d.codigo,d.nombre,'Estudiante','Demo',d.fecha_nacimiento,IF(MOD(d.numero,2)=0,'F','M')
    FROM tmp_seruna_demo_dashboard_2026 d JOIN usuarios u ON u.email=d.email;

    INSERT INTO matriculas (id_estudiante,id_grado_seccion,anio,tipo_ingreso,fecha_matricula,bimestre_ingreso,
        mes_inicio_cobro,estado,fecha_retiro,motivo_retiro)
    SELECT e.id,d.id_seccion,2026,
        CASE WHEN d.traslado THEN 'traslado_entrada' WHEN MOD(d.numero,4)=0 THEN 'nuevo' ELSE 'promocion' END,
        IF(d.traslado,'2026-08-10','2026-03-10'),IF(d.traslado,3,1),IF(d.traslado,8,3),
        IF(d.retiro,'retirado','activo'),IF(d.retiro,'2026-07-31',NULL),IF(d.retiro,'Retiro de demostracion',NULL)
    FROM tmp_seruna_demo_dashboard_2026 d JOIN estudiantes e ON e.dni=d.codigo;

    INSERT INTO cuotas_estudiante (id_matricula,tipo_cuota,mes,anio,monto_original,fecha_vencimiento)
    SELECT m.id,'matricula',NULL,2026,
        IF(d.nivel='primaria',y.monto_matricula_primaria,y.monto_matricula_secundaria),m.fecha_matricula
    FROM tmp_seruna_demo_dashboard_2026 d JOIN estudiantes e ON e.dni=d.codigo
    JOIN matriculas m ON m.id_estudiante=e.id AND m.anio=2026 JOIN anio_escolar_config y ON y.anio=m.anio;

    INSERT INTO cuotas_estudiante (id_matricula,tipo_cuota,mes,anio,monto_original,descuento,fecha_vencimiento)
    WITH RECURSIVE meses AS (SELECT 3 AS mes UNION ALL SELECT mes+1 FROM meses WHERE mes<12)
    SELECT m.id,'pension',p.mes,2026,
        IF(d.nivel='primaria',y.monto_pension_primaria,y.monto_pension_secundaria),
        IF(MOD(d.numero,9)=0,15.00,0.00),LAST_DAY(CONCAT('2026-',LPAD(p.mes,2,'0'),'-01'))
    FROM tmp_seruna_demo_dashboard_2026 d JOIN estudiantes e ON e.dni=d.codigo
    JOIN matriculas m ON m.id_estudiante=e.id AND m.anio=2026 JOIN anio_escolar_config y ON y.anio=m.anio
    JOIN meses p ON p.mes>=m.mes_inicio_cobro AND (NOT d.retiro OR p.mes<=7);

    -- Stage payments separately so the payment trigger can update cuotas_estudiante.
    CREATE TEMPORARY TABLE tmp_seruna_demo_abonos_2026 (
        id_cuota INT UNSIGNED PRIMARY KEY,
        fecha DATE NOT NULL,
        importe DECIMAL(8,2) NOT NULL,
        metodo VARCHAR(20) NOT NULL
    ) ENGINE=InnoDB;

    INSERT INTO tmp_seruna_demo_abonos_2026 (id_cuota,fecha,importe,metodo)
    WITH movimientos AS (
        SELECT c.id,
            CASE WHEN c.tipo_cuota='matricula' THEN DATE_ADD(c.fecha_vencimiento,INTERVAL MOD(d.numero,5) DAY)
                WHEN c.mes=11 AND MOD(d.numero,3)=0 THEN DATE_ADD(c.fecha_vencimiento,INTERVAL (1+MOD(d.numero,2)) DAY)
                ELSE DATE_ADD(c.fecha_vencimiento,INTERVAL MOD(d.numero+d.grado+c.mes,4) DAY)
            END AS fecha,
            CASE WHEN c.tipo_cuota='matricula' THEN c.monto_final
                WHEN MOD(d.numero*3+d.grado+IF(d.nivel='secundaria',5,0),10)<2
                     AND MOD(d.numero+2*c.mes+d.grado,5)=0 THEN 0
                WHEN MOD(d.numero*3+d.grado+IF(d.nivel='secundaria',5,0),10)<3
                     AND MOD(d.numero+c.mes,4)=0 THEN ROUND(c.monto_final*0.55,2)
                ELSE c.monto_final
            END AS importe,
            CASE MOD(d.numero+d.grado,3) WHEN 0 THEN 'efectivo' WHEN 1 THEN 'yape' ELSE 'transferencia' END AS metodo
        FROM tmp_seruna_demo_dashboard_2026 d JOIN estudiantes e ON e.dni=d.codigo
        JOIN matriculas m ON m.id_estudiante=e.id AND m.anio=2026
        JOIN cuotas_estudiante c ON c.id_matricula=m.id
    )
    SELECT id,fecha,importe,metodo FROM movimientos WHERE fecha<=v_corte AND importe>0;

    INSERT INTO pagos_estudiantes (id_cuota,recibo_numero,fecha_pago,monto_pagado,metodo_pago,id_usuario_cajero)
    SELECT id_cuota,CONCAT('DEMO-KPI-2026-',id_cuota),TIMESTAMP(fecha,'10:30:00'),importe,metodo,v_admin
    FROM tmp_seruna_demo_abonos_2026 ORDER BY fecha,id_cuota;

    INSERT INTO calificaciones (id_matricula,id_capacidad,bimestre,nota,conclusion_desc)
    WITH bimestres AS (SELECT 1 AS b UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4),
    notas AS (
        SELECT m.id AS matricula,cap.id AS capacidad,t.b,
            MOD(CRC32(CONCAT(d.codigo,':',cap.id,':',t.b)),100) AS muestra
        FROM tmp_seruna_demo_dashboard_2026 d JOIN estudiantes e ON e.dni=d.codigo
        JOIN matriculas m ON m.id_estudiante=e.id AND m.anio=2026
        JOIN areas_curriculares a ON a.activo=1 AND a.nivel IN (d.nivel,'ambos')
            AND a.codigo_siagie IN ('0001','0004','014','017','057','063')
        JOIN capacidades_area cap ON cap.id_area=a.id AND cap.activo=1
        JOIN bimestres t ON t.b>=m.bimestre_ingreso AND (NOT d.retiro OR t.b<=2)
    )
    SELECT matricula,capacidad,b,
        CASE WHEN muestra<16 THEN 'AD' WHEN muestra<71 THEN 'A' WHEN muestra<94 THEN 'B' ELSE 'C' END,
        IF(muestra>=94,'Requiere acompanamiento en esta capacidad (ejemplo ficticio).',NULL)
    FROM notas;

    COMMIT;
    DROP TEMPORARY TABLE tmp_seruna_demo_dashboard_2026;
    DROP TEMPORARY TABLE tmp_seruna_demo_abonos_2026;
    SELECT 'Datos ficticios cargados' AS resultado,
        (SELECT COUNT(*) FROM estudiantes WHERE dni LIKE 'DEMO-KPI-%') AS estudiantes,
        (SELECT COUNT(*) FROM matriculas WHERE anio=2026) AS matriculas,
        (SELECT COUNT(*) FROM cuotas_estudiante WHERE anio=2026) AS cuotas,
        (SELECT COUNT(*) FROM pagos_estudiantes WHERE recibo_numero LIKE 'DEMO-KPI-%') AS pagos,
        (SELECT COUNT(*) FROM calificaciones) AS notas;
END$$

DELIMITER ;

CALL sp_seruna_demo_dashboard_2026();
DROP PROCEDURE sp_seruna_demo_dashboard_2026;
SET @seruna_confirmacion_demo = NULL;

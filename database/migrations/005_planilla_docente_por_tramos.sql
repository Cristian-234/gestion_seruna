-- Ejecutar una sola vez en seruna_db. Los registros historicos conservan fechas e id_horas NULL.
ALTER TABLE horas_docentes
    ADD COLUMN fecha_desde DATE NULL,
    ADD COLUMN fecha_hasta DATE NULL,
    ADD COLUMN clave_desde DATE GENERATED ALWAYS AS (COALESCE(fecha_desde,'1000-01-01')) STORED,
    ADD UNIQUE KEY uk_horas_tramo (id_contrato,mes,anio,clave_desde),
    ADD UNIQUE KEY uk_horas_tramo_relacion (id,id_contrato,mes,anio),
    ADD CONSTRAINT chk_horas_tramo_fechas CHECK (
        (fecha_desde IS NULL AND fecha_hasta IS NULL) OR
        (fecha_desde IS NOT NULL AND fecha_hasta IS NOT NULL AND fecha_desde<=fecha_hasta
            AND YEAR(fecha_desde)=anio AND YEAR(fecha_hasta)=anio
            AND MONTH(fecha_desde)=mes AND MONTH(fecha_hasta)=mes)
    ),
    DROP INDEX uk_horas_mes;

ALTER TABLE pagos_docentes
    ADD COLUMN id_horas INT UNSIGNED NULL,
    ADD COLUMN mes_liquidacion_mensual TINYINT UNSIGNED GENERATED ALWAYS AS (IF(id_horas IS NULL,mes,NULL)) STORED,
    ADD UNIQUE KEY uk_pago_liquidacion_mensual (id_contrato,anio,mes_liquidacion_mensual),
    ADD UNIQUE KEY uk_pago_horas (id_horas),
    ADD CONSTRAINT fk_pago_tramo_horas FOREIGN KEY (id_horas,id_contrato,mes,anio)
        REFERENCES horas_docentes (id,id_contrato,mes,anio),
    DROP INDEX uk_pago_doc_mes;

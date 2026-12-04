BEGIN;
SET LOCAL search_path = excelencia_seruna, public;

CREATE TABLE contratos_docentes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    docente_id bigint NOT NULL REFERENCES docentes,
    referencia text NOT NULL CHECK (btrim(referencia) <> ''),
    vigencia daterange NOT NULL CHECK (NOT isempty(vigencia)
        AND NOT lower_inf(vigencia) AND NOT upper_inf(vigencia)),
    modalidad text NOT NULL CHECK (modalidad IN ('fijo','por_horas')),
    sueldo_mensual numeric(12,2),
    tarifa_hora numeric(12,4),
    minutos_por_hora smallint,
    documento_id bigint REFERENCES archivos,
    registrado_por bigint NOT NULL REFERENCES usuarios,
    registrado_en timestamptz NOT NULL DEFAULT now(),
    UNIQUE (docente_id, referencia),
    CHECK (
        (modalidad = 'fijo' AND sueldo_mensual IS NOT NULL AND sueldo_mensual > 0
            AND tarifa_hora IS NULL AND minutos_por_hora IS NULL)
        OR (modalidad = 'por_horas' AND sueldo_mensual IS NULL
            AND tarifa_hora IS NOT NULL AND tarifa_hora > 0
            AND minutos_por_hora IS NOT NULL AND minutos_por_hora BETWEEN 1 AND 60)
    ),
    EXCLUDE USING gist (docente_id WITH =, vigencia WITH &&)
);

CREATE TABLE horas_docentes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    contrato_id bigint NOT NULL REFERENCES contratos_docentes,
    sesion_id bigint REFERENCES sesiones_clase,
    fecha date NOT NULL,
    hora_inicio time NOT NULL,
    hora_fin time NOT NULL,
    tramo tsrange GENERATED ALWAYS AS (tsrange(fecha + hora_inicio, fecha + hora_fin, '[)')) STORED,
    minutos integer GENERATED ALWAYS AS (
        (extract(epoch FROM (hora_fin - hora_inicio)) / 60)::integer
    ) STORED,
    motivo text NOT NULL CHECK (btrim(motivo) <> ''),
    evidencia_id bigint REFERENCES archivos,
    registrado_por bigint NOT NULL REFERENCES usuarios,
    registrado_en timestamptz NOT NULL DEFAULT now(),
    estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aprobada','rechazada')),
    resuelto_por bigint REFERENCES usuarios,
    resuelto_en timestamptz,
    decision text,
    CHECK (hora_inicio < hora_fin AND hora_fin < time '24:00'
        AND extract(second FROM hora_inicio) = 0 AND extract(second FROM hora_fin) = 0),
    CHECK (
        (estado = 'pendiente' AND num_nonnulls(resuelto_por,resuelto_en,decision) = 0)
        OR (estado <> 'pendiente' AND resuelto_por IS NOT NULL
            AND resuelto_en IS NOT NULL AND resuelto_en >= registrado_en
            AND decision IS NOT NULL AND btrim(decision) <> '')
    ),
    EXCLUDE USING gist (contrato_id WITH =, tramo WITH &&) WHERE (estado <> 'rechazada')
);

CREATE TABLE periodos_liquidacion (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    mes date NOT NULL UNIQUE CHECK (extract(day FROM mes) = 1),
    estado text NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto','cerrado')),
    registrado_por bigint NOT NULL REFERENCES usuarios,
    creado_en timestamptz NOT NULL DEFAULT now(),
    cerrado_por bigint REFERENCES usuarios,
    cerrado_en timestamptz,
    CHECK ((estado = 'cerrado') = (cerrado_por IS NOT NULL AND cerrado_en IS NOT NULL)),
    CHECK ((cerrado_por IS NULL) = (cerrado_en IS NULL)),
    CHECK (cerrado_en >= creado_en)
);

CREATE TABLE liquidaciones_docentes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    contrato_id bigint NOT NULL REFERENCES contratos_docentes,
    periodo_id bigint NOT NULL REFERENCES periodos_liquidacion,
    moneda text NOT NULL DEFAULT 'PEN' CHECK (moneda = 'PEN'),
    modalidad text NOT NULL CHECK (modalidad IN ('fijo','por_horas')),
    sueldo_mensual numeric(12,2),
    tarifa_hora numeric(12,4),
    minutos_por_hora smallint,
    vigencia_aplicada daterange NOT NULL CHECK (NOT isempty(vigencia_aplicada)),
    importe_fijo numeric(12,2),
    motivo_prorrateo text,
    estado text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','aprobada')),
    registrado_por bigint NOT NULL REFERENCES usuarios,
    registrado_en timestamptz NOT NULL DEFAULT now(),
    aprobado_por bigint REFERENCES usuarios,
    aprobado_en timestamptz,
    UNIQUE (contrato_id, periodo_id),
    CHECK ((estado = 'aprobada') = (aprobado_por IS NOT NULL AND aprobado_en IS NOT NULL)),
    CHECK ((aprobado_por IS NULL) = (aprobado_en IS NULL)),
    CHECK (aprobado_en >= registrado_en),
    CHECK (
        (modalidad = 'fijo' AND sueldo_mensual IS NOT NULL AND importe_fijo IS NOT NULL
            AND importe_fijo BETWEEN 0 AND sueldo_mensual
            AND tarifa_hora IS NULL AND minutos_por_hora IS NULL)
        OR (modalidad = 'por_horas' AND sueldo_mensual IS NULL AND importe_fijo IS NULL
            AND motivo_prorrateo IS NULL AND tarifa_hora IS NOT NULL AND minutos_por_hora IS NOT NULL)
    )
);

CREATE TABLE detalle_liquidacion_docente (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    liquidacion_id bigint NOT NULL REFERENCES liquidaciones_docentes,
    hora_docente_id bigint REFERENCES horas_docentes,
    tipo text NOT NULL CHECK (tipo IN ('horas','adicional','descuento')),
    concepto text NOT NULL CHECK (btrim(concepto) <> ''),
    importe numeric(12,2),
    registrado_por bigint NOT NULL REFERENCES usuarios,
    registrado_en timestamptz NOT NULL DEFAULT now(),
    UNIQUE (hora_docente_id),
    CHECK (
        (tipo = 'horas' AND hora_docente_id IS NOT NULL AND importe IS NULL)
        OR (tipo <> 'horas' AND hora_docente_id IS NULL AND importe IS NOT NULL AND importe > 0)
    )
);

CREATE TABLE pagos_docentes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    liquidacion_id bigint NOT NULL REFERENCES liquidaciones_docentes,
    clave_idempotencia uuid NOT NULL UNIQUE,
    importe numeric(12,2) NOT NULL CHECK (importe > 0),
    medio text NOT NULL CHECK (medio IN ('transferencia','efectivo','otro')),
    referencia text,
    evidencia_id bigint REFERENCES archivos,
    pagado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    registrado_por bigint NOT NULL REFERENCES usuarios
);

CREATE TABLE reversiones_pago_docente (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pago_id bigint NOT NULL UNIQUE REFERENCES pagos_docentes,
    motivo text NOT NULL CHECK (btrim(motivo) <> ''),
    evidencia_id bigint REFERENCES archivos,
    autorizado_por bigint NOT NULL REFERENCES usuarios,
    revertido_en timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX horas_docentes_contrato_fecha_idx ON horas_docentes (contrato_id, fecha);
CREATE INDEX detalle_liquidacion_docente_liq_idx ON detalle_liquidacion_docente (liquidacion_id);
CREATE INDEX pagos_docentes_liq_idx ON pagos_docentes (liquidacion_id);

CREATE VIEW totales_liquidacion_docente AS
WITH detalle AS (
    SELECT d.liquidacion_id,
           sum(h.minutos) FILTER (WHERE d.tipo = 'horas') AS minutos,
           sum(d.importe) FILTER (WHERE d.tipo = 'adicional') AS adicionales,
           sum(d.importe) FILTER (WHERE d.tipo = 'descuento') AS descuentos
    FROM detalle_liquidacion_docente d LEFT JOIN horas_docentes h ON h.id = d.hora_docente_id
    GROUP BY d.liquidacion_id
)
SELECT l.id AS liquidacion_id, coalesce(d.minutos,0) AS minutos_aprobados,
       coalesce(l.importe_fijo, round(coalesce(d.minutos,0) * l.tarifa_hora / l.minutos_por_hora, 2)) AS base,
       coalesce(d.adicionales,0) AS adicionales, coalesce(d.descuentos,0) AS descuentos,
       coalesce(l.importe_fijo, round(coalesce(d.minutos,0) * l.tarifa_hora / l.minutos_por_hora, 2))
           + coalesce(d.adicionales,0) - coalesce(d.descuentos,0) AS neto
FROM liquidaciones_docentes l LEFT JOIN detalle d ON d.liquidacion_id = l.id;

CREATE VIEW saldos_liquidacion_docente AS
WITH abonos AS (
    SELECT p.liquidacion_id, sum(p.importe) AS abonado
    FROM pagos_docentes p
    WHERE NOT EXISTS (SELECT 1 FROM reversiones_pago_docente r WHERE r.pago_id = p.id)
    GROUP BY p.liquidacion_id
)
SELECT t.*, l.estado, coalesce(a.abonado,0) AS abonado,
       CASE WHEN l.estado = 'aprobada' THEN t.neto - coalesce(a.abonado,0) END AS saldo
FROM totales_liquidacion_docente t JOIN liquidaciones_docentes l ON l.id = t.liquidacion_id
LEFT JOIN abonos a ON a.liquidacion_id = l.id;

CREATE FUNCTION validar_horas_docente() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    contrato contratos_docentes;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.estado <> 'pendiente' OR NEW.estado = 'pendiente'
           OR (NEW.contrato_id, NEW.sesion_id, NEW.fecha, NEW.hora_inicio, NEW.hora_fin,
               NEW.motivo, NEW.evidencia_id, NEW.registrado_por, NEW.registrado_en)
              IS DISTINCT FROM
              (OLD.contrato_id, OLD.sesion_id, OLD.fecha, OLD.hora_inicio, OLD.hora_fin,
               OLD.motivo, OLD.evidencia_id, OLD.registrado_por, OLD.registrado_en) THEN
            RAISE EXCEPTION 'Solo se puede resolver una hora pendiente y conservar su contenido';
        END IF;
        IF NEW.estado = 'rechazada' THEN
            RETURN NEW;
        END IF;
    ELSIF NEW.estado <> 'pendiente' THEN
        RAISE EXCEPTION 'Las horas deben registrarse primero como pendientes';
    END IF;

    SELECT * INTO STRICT contrato FROM contratos_docentes WHERE id = NEW.contrato_id FOR SHARE;
    IF contrato.modalidad <> 'por_horas' OR NOT (contrato.vigencia @> NEW.fecha) THEN
        RAISE EXCEPTION 'Las horas requieren un contrato por horas vigente para la fecha';
    END IF;
    IF NEW.fecha + NEW.hora_fin > clock_timestamp() AT TIME ZONE 'America/Lima' THEN
        RAISE EXCEPTION 'Solo se pueden registrar horas ya trabajadas';
    END IF;
    IF NEW.sesion_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM sesiones_clase s
        WHERE s.id = NEW.sesion_id AND s.docente_id = contrato.docente_id
          AND s.fecha = NEW.fecha AND s.estado = 'realizada'
          AND NEW.hora_inicio >= s.hora_inicio AND NEW.hora_fin <= s.hora_fin
    ) THEN
        RAISE EXCEPTION 'Las horas deben pertenecer a una sesión realizada por el docente';
    END IF;
    IF NEW.estado IN ('pendiente','aprobada') THEN
        UPDATE periodos_liquidacion SET estado = estado
        WHERE mes = date_trunc('month', NEW.fecha::timestamp)::date;
        IF NOT FOUND AND NEW.estado = 'aprobada' THEN
            RAISE EXCEPTION 'Abra el período mensual antes de aprobar horas';
        END IF;
        IF EXISTS (
            SELECT 1 FROM periodos_liquidacion p
            LEFT JOIN liquidaciones_docentes l ON l.periodo_id = p.id AND l.contrato_id = NEW.contrato_id
            WHERE p.mes = date_trunc('month', NEW.fecha::timestamp)::date
              AND (p.estado = 'cerrado' OR l.estado = 'aprobada')
        ) THEN
            RAISE EXCEPTION 'Las horas corresponden a una liquidación o período cerrado';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_horas_docente BEFORE INSERT OR UPDATE ON horas_docentes
FOR EACH ROW EXECUTE FUNCTION validar_horas_docente();

CREATE FUNCTION validar_liquidacion_docente() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    contrato contratos_docentes;
    periodo periodos_liquidacion;
    mes daterange;
    total totales_liquidacion_docente;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW IS NOT DISTINCT FROM OLD THEN
            RETURN NEW;
        END IF;
        IF OLD.estado <> 'borrador' OR NEW.estado <> 'aprobada'
           OR (to_jsonb(NEW) - ARRAY['estado','aprobado_por','aprobado_en'])
              IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['estado','aprobado_por','aprobado_en']) THEN
            RAISE EXCEPTION 'La liquidación solo puede pasar de borrador a aprobada';
        END IF;
    ELSIF NEW.estado <> 'borrador' THEN
        RAISE EXCEPTION 'La liquidación debe empezar en borrador';
    END IF;

    UPDATE periodos_liquidacion SET estado = estado WHERE id = NEW.periodo_id
    RETURNING * INTO STRICT periodo;
    IF periodo.estado <> 'abierto' THEN
        RAISE EXCEPTION 'El período de liquidación está cerrado';
    END IF;
    mes := daterange(periodo.mes, (periodo.mes + interval '1 month')::date, '[)');

    IF TG_OP = 'INSERT' THEN
        SELECT * INTO STRICT contrato FROM contratos_docentes WHERE id = NEW.contrato_id FOR SHARE;
        NEW.vigencia_aplicada := mes * contrato.vigencia;
        IF isempty(NEW.vigencia_aplicada) THEN
            RAISE EXCEPTION 'El contrato no estuvo vigente durante el período';
        END IF;
        NEW.modalidad := contrato.modalidad;
        NEW.tarifa_hora := contrato.tarifa_hora;
        NEW.minutos_por_hora := contrato.minutos_por_hora;
        NEW.sueldo_mensual := contrato.sueldo_mensual;
        IF NEW.modalidad = 'fijo' THEN
            IF NEW.importe_fijo IS NULL AND NEW.vigencia_aplicada = mes THEN
                NEW.importe_fijo := contrato.sueldo_mensual;
            END IF;
            IF NEW.importe_fijo IS NULL OR (
                (NEW.vigencia_aplicada <> mes OR NEW.importe_fijo <> contrato.sueldo_mensual)
                AND nullif(btrim(NEW.motivo_prorrateo), '') IS NULL
            ) THEN
                RAISE EXCEPTION 'El sueldo parcial requiere importe autorizado y motivo';
            END IF;
        END IF;
    ELSE
        SELECT * INTO STRICT total FROM totales_liquidacion_docente WHERE liquidacion_id = NEW.id;
        IF total.neto < 0 OR (NEW.modalidad = 'por_horas' AND total.minutos_aprobados = 0) THEN
            RAISE EXCEPTION 'La liquidación requiere un neto válido y, por horas, tiempo aprobado';
        END IF;
        IF NEW.modalidad = 'por_horas' AND EXISTS (
            SELECT 1 FROM horas_docentes h
            WHERE h.contrato_id = NEW.contrato_id AND mes @> h.fecha
              AND (h.estado = 'pendiente' OR (h.estado = 'aprobada' AND NOT EXISTS (
                  SELECT 1 FROM detalle_liquidacion_docente d
                  WHERE d.liquidacion_id = NEW.id AND d.hora_docente_id = h.id
              )))
        ) THEN
            RAISE EXCEPTION 'Resuelva las horas pendientes e incluya todas las horas aprobadas del período';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_liquidacion_docente BEFORE INSERT OR UPDATE ON liquidaciones_docentes
FOR EACH ROW EXECUTE FUNCTION validar_liquidacion_docente();

CREATE FUNCTION validar_detalle_liquidacion() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    liquidacion liquidaciones_docentes;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION 'Reemplace el detalle mientras esté en borrador';
    END IF;
    UPDATE liquidaciones_docentes SET estado = estado
    WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.liquidacion_id ELSE NEW.liquidacion_id END
    RETURNING * INTO STRICT liquidacion;
    IF liquidacion.estado <> 'borrador' THEN
        RAISE EXCEPTION 'La liquidación aprobada no admite cambios';
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    IF NEW.tipo = 'horas' AND (
        liquidacion.modalidad <> 'por_horas' OR NOT EXISTS (
            SELECT 1 FROM horas_docentes h
            WHERE h.id = NEW.hora_docente_id AND h.estado = 'aprobada'
              AND h.contrato_id = liquidacion.contrato_id AND liquidacion.vigencia_aplicada @> h.fecha
        )
    ) THEN
        RAISE EXCEPTION 'El detalle requiere horas aprobadas del contrato y período de la liquidación';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_detalle_liquidacion BEFORE INSERT OR UPDATE OR DELETE ON detalle_liquidacion_docente
FOR EACH ROW EXECUTE FUNCTION validar_detalle_liquidacion();

CREATE FUNCTION validar_movimiento_pago_docente() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    liquidacion bigint;
    resumen saldos_liquidacion_docente;
    momento_pago timestamptz;
BEGIN
    IF TG_TABLE_NAME = 'pagos_docentes' THEN
        liquidacion := NEW.liquidacion_id;
    ELSE
        SELECT liquidacion_id, pagado_en INTO STRICT liquidacion, momento_pago
        FROM pagos_docentes WHERE id = NEW.pago_id;
        IF NEW.revertido_en < momento_pago THEN
            RAISE EXCEPTION 'La reversión debe ser posterior al pago';
        END IF;
    END IF;
    UPDATE liquidaciones_docentes SET estado = estado WHERE id = liquidacion;
    SELECT * INTO STRICT resumen FROM saldos_liquidacion_docente WHERE liquidacion_id = liquidacion;
    IF resumen.estado <> 'aprobada' THEN
        RAISE EXCEPTION 'El pago requiere una liquidación aprobada';
    END IF;
    IF TG_TABLE_NAME = 'pagos_docentes' THEN
        IF NEW.importe > resumen.saldo THEN
            RAISE EXCEPTION 'El pago excede el saldo de la liquidación';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_pago_docente BEFORE INSERT ON pagos_docentes
FOR EACH ROW EXECUTE FUNCTION validar_movimiento_pago_docente();
CREATE TRIGGER controlar_reversion_docente BEFORE INSERT ON reversiones_pago_docente
FOR EACH ROW EXECUTE FUNCTION validar_movimiento_pago_docente();

CREATE FUNCTION conservar_historial_planilla() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'La operación sobrescribiría el historial de planilla';
END;
$$;

CREATE TRIGGER conservar_horas_docentes BEFORE DELETE ON horas_docentes
FOR EACH ROW EXECUTE FUNCTION conservar_historial_planilla();
CREATE TRIGGER conservar_pago_docente BEFORE UPDATE OR DELETE ON pagos_docentes
FOR EACH ROW EXECUTE FUNCTION conservar_historial_planilla();
CREATE TRIGGER conservar_reversion_docente BEFORE UPDATE OR DELETE ON reversiones_pago_docente
FOR EACH ROW EXECUTE FUNCTION conservar_historial_planilla();
CREATE TRIGGER conservar_liquidacion_aprobada BEFORE DELETE ON liquidaciones_docentes
FOR EACH ROW WHEN (OLD.estado = 'aprobada') EXECUTE FUNCTION conservar_historial_planilla();

CREATE FUNCTION controlar_periodo_planilla() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.estado <> 'abierto' THEN
            RAISE EXCEPTION 'El período debe empezar abierto';
        END IF;
    ELSIF NEW IS DISTINCT FROM OLD THEN
        IF OLD.estado <> 'abierto' OR NEW.estado <> 'cerrado'
           OR (to_jsonb(NEW) - ARRAY['estado','cerrado_por','cerrado_en'])
              IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['estado','cerrado_por','cerrado_en']) THEN
            RAISE EXCEPTION 'Solo se permite cerrar el período conservando sus datos';
        END IF;
        IF EXISTS (SELECT 1 FROM liquidaciones_docentes WHERE periodo_id = OLD.id AND estado = 'borrador')
           OR EXISTS (
               SELECT 1 FROM horas_docentes h
               WHERE daterange(OLD.mes, (OLD.mes + interval '1 month')::date, '[)') @> h.fecha
                 AND (h.estado = 'pendiente' OR (h.estado = 'aprobada' AND NOT EXISTS (
                     SELECT 1 FROM detalle_liquidacion_docente d WHERE d.hora_docente_id = h.id
                 )))
           ) THEN
            RAISE EXCEPTION 'El período tiene horas o liquidaciones pendientes';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_periodo_planilla BEFORE INSERT OR UPDATE ON periodos_liquidacion
FOR EACH ROW EXECUTE FUNCTION controlar_periodo_planilla();
CREATE TRIGGER conservar_periodo_planilla BEFORE DELETE ON periodos_liquidacion
FOR EACH ROW EXECUTE FUNCTION conservar_historial_planilla();

CREATE FUNCTION conservar_condiciones_contrato() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF NEW IS DISTINCT FROM OLD AND (
        EXISTS (SELECT 1 FROM horas_docentes WHERE contrato_id = OLD.id)
        OR EXISTS (SELECT 1 FROM liquidaciones_docentes WHERE contrato_id = OLD.id)
    ) THEN
        IF (to_jsonb(NEW) - 'vigencia') IS DISTINCT FROM (to_jsonb(OLD) - 'vigencia')
           OR EXISTS (
               SELECT 1 FROM horas_docentes WHERE contrato_id = OLD.id AND NOT (NEW.vigencia @> fecha)
           )
           OR EXISTS (
               SELECT 1 FROM liquidaciones_docentes l JOIN periodos_liquidacion p ON p.id = l.periodo_id
               WHERE l.contrato_id = OLD.id AND l.vigencia_aplicada <>
                   NEW.vigencia * daterange(p.mes, (p.mes + interval '1 month')::date, '[)')
           ) THEN
            RAISE EXCEPTION 'El cambio de contrato alteraría horas o condiciones ya registradas';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_cambio_contrato BEFORE UPDATE ON contratos_docentes
FOR EACH ROW EXECUTE FUNCTION conservar_condiciones_contrato();

CREATE FUNCTION auditar_planilla() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF TG_TABLE_NAME = 'horas_docentes' THEN
        INSERT INTO bitacora (actor_id, accion, entidad, registro_id, motivo, resultado)
        VALUES (NEW.resuelto_por, 'resolver', TG_TABLE_NAME, NEW.id::text, NEW.decision, NEW.estado);
    ELSIF TG_TABLE_NAME = 'liquidaciones_docentes' THEN
        INSERT INTO bitacora (actor_id, accion, entidad, registro_id, motivo, resultado)
        VALUES (NEW.aprobado_por, 'aprobar', TG_TABLE_NAME, NEW.id::text, NEW.motivo_prorrateo, NEW.estado);
    ELSIF TG_TABLE_NAME = 'reversiones_pago_docente' THEN
        INSERT INTO bitacora (actor_id, accion, entidad, registro_id, motivo, resultado)
        VALUES (NEW.autorizado_por, 'revertir', TG_TABLE_NAME, NEW.id::text, NEW.motivo, 'ok');
    ELSE
        INSERT INTO bitacora (actor_id, accion, entidad, registro_id, resultado)
        VALUES (NEW.registrado_por, 'registrar', TG_TABLE_NAME, NEW.id::text, 'ok');
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER auditar_horas_docentes AFTER UPDATE ON horas_docentes
FOR EACH ROW EXECUTE FUNCTION auditar_planilla();
CREATE TRIGGER auditar_liquidacion_docente AFTER UPDATE ON liquidaciones_docentes
FOR EACH ROW WHEN (OLD.estado IS DISTINCT FROM NEW.estado) EXECUTE FUNCTION auditar_planilla();
CREATE TRIGGER auditar_pago_docente AFTER INSERT ON pagos_docentes
FOR EACH ROW EXECUTE FUNCTION auditar_planilla();
CREATE TRIGGER auditar_reversion_docente AFTER INSERT ON reversiones_pago_docente
FOR EACH ROW EXECUTE FUNCTION auditar_planilla();

INSERT INTO permisos (codigo, descripcion) VALUES
    ('planilla.contratos','Registrar contratos y condiciones de remuneración'),
    ('planilla.horas','Registrar horas docentes trabajadas'),
    ('planilla.aprobar_horas','Resolver horas docentes'),
    ('planilla.liquidar','Preparar y aprobar liquidaciones docentes'),
    ('planilla.pagar','Registrar pagos de liquidaciones docentes'),
    ('planilla.revertir_pago','Autorizar reversiones de pagos docentes');

INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permisos p
WHERE r.codigo = 'admin' AND p.codigo LIKE 'planilla.%';

COMMIT;

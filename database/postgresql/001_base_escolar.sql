BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;
CREATE SCHEMA excelencia_seruna;
SET LOCAL search_path = excelencia_seruna, public;

CREATE TABLE personas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombres text NOT NULL CHECK (btrim(nombres) <> ''),
    apellidos text NOT NULL CHECK (btrim(apellidos) <> ''),
    fecha_nacimiento date,
    correo_contacto text,
    telefono text,
    direccion text,
    creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE documentos_identidad (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    persona_id bigint NOT NULL REFERENCES personas,
    tipo text NOT NULL,
    pais_emisor char(2) NOT NULL DEFAULT 'PE',
    numero text NOT NULL CHECK (numero = upper(btrim(numero)) AND numero <> ''),
    verificado_en timestamptz,
    UNIQUE (tipo, pais_emisor, numero),
    CHECK (tipo <> 'DNI' OR (pais_emisor = 'PE' AND numero ~ '^[0-9]{8}$'))
);

CREATE TABLE estudiantes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    persona_id bigint NOT NULL UNIQUE REFERENCES personas,
    codigo text NOT NULL UNIQUE,
    codigo_siagie text UNIQUE,
    activo boolean NOT NULL DEFAULT true
);

CREATE TABLE docentes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    persona_id bigint NOT NULL UNIQUE REFERENCES personas,
    codigo text NOT NULL UNIQUE,
    activo boolean NOT NULL DEFAULT true
);

CREATE TABLE usuarios (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    persona_id bigint NOT NULL UNIQUE REFERENCES personas,
    login text NOT NULL UNIQUE CHECK (login = lower(btrim(login)) AND login <> ''),
    contrasena_hash text,
    correo_recuperacion text,
    correo_verificado_en timestamptz,
    estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','activo','suspendido')),
    ultimo_acceso timestamptz,
    CHECK (estado <> 'activo' OR nullif(btrim(contrasena_hash), '') IS NOT NULL),
    CHECK (correo_verificado_en IS NULL OR correo_recuperacion IS NOT NULL)
);

CREATE TABLE roles (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo text NOT NULL UNIQUE,
    nombre text NOT NULL
);

CREATE TABLE permisos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo text NOT NULL UNIQUE,
    descripcion text NOT NULL
);

CREATE TABLE usuario_roles (
    usuario_id bigint NOT NULL REFERENCES usuarios,
    rol_id bigint NOT NULL REFERENCES roles,
    PRIMARY KEY (usuario_id, rol_id)
);

CREATE TABLE rol_permisos (
    rol_id bigint NOT NULL REFERENCES roles,
    permiso_id bigint NOT NULL REFERENCES permisos,
    PRIMARY KEY (rol_id, permiso_id)
);

CREATE TABLE tokens_acceso (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id bigint NOT NULL REFERENCES usuarios,
    emisor_id bigint REFERENCES usuarios,
    proposito text NOT NULL CHECK (proposito IN ('activacion','recuperacion')),
    token_hash bytea NOT NULL UNIQUE,
    emitido_en timestamptz NOT NULL DEFAULT now(),
    expira_en timestamptz NOT NULL,
    consumido_en timestamptz,
    revocado_en timestamptz,
    CHECK (expira_en > emitido_en),
    CHECK (consumido_en IS NULL OR consumido_en >= emitido_en)
);

CREATE TABLE sesiones (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id bigint NOT NULL REFERENCES usuarios,
    token_hash bytea NOT NULL UNIQUE,
    creada_en timestamptz NOT NULL DEFAULT now(),
    expira_en timestamptz NOT NULL,
    revocada_en timestamptz,
    CHECK (expira_en > creada_en)
);

CREATE TABLE bitacora (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_id bigint REFERENCES usuarios,
    usuario_afectado_id bigint REFERENCES usuarios,
    accion text NOT NULL,
    entidad text NOT NULL,
    registro_id text,
    ocurrido_en timestamptz NOT NULL DEFAULT now(),
    motivo text,
    resultado text NOT NULL
);

CREATE TABLE archivos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    clave_almacenamiento text NOT NULL UNIQUE,
    nombre_original text NOT NULL,
    tipo_mime text NOT NULL,
    bytes bigint NOT NULL CHECK (bytes >= 0),
    sha256 bytea NOT NULL CHECK (octet_length(sha256) = 32),
    creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE estudiante_apoderado (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    estudiante_id bigint NOT NULL REFERENCES estudiantes,
    persona_id bigint NOT NULL REFERENCES personas,
    parentesco text NOT NULL,
    vigencia daterange NOT NULL CHECK (NOT isempty(vigencia) AND NOT lower_inf(vigencia)),
    verificado_por bigint REFERENCES usuarios,
    verificado_en timestamptz,
    evidencia_id bigint REFERENCES archivos,
    acceso_academico boolean NOT NULL DEFAULT false,
    acceso_economico boolean NOT NULL DEFAULT false,
    CHECK (NOT (acceso_academico OR acceso_economico) OR
           (verificado_por IS NOT NULL AND verificado_en IS NOT NULL)),
    EXCLUDE USING gist (estudiante_id WITH =, persona_id WITH =, vigencia WITH &&)
);

CREATE TABLE anios_academicos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    anio smallint NOT NULL UNIQUE CHECK (anio BETWEEN 2000 AND 2200),
    inicio date NOT NULL,
    fin date NOT NULL,
    estado text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','abierto','cerrado')),
    CHECK (fin >= inicio)
);

CREATE TABLE bimestres (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    numero smallint NOT NULL CHECK (numero BETWEEN 1 AND 4),
    inicio date NOT NULL,
    fin date NOT NULL,
    registro_inicio timestamptz,
    registro_fin timestamptz,
    CHECK (fin >= inicio),
    CHECK (registro_fin >= registro_inicio),
    UNIQUE (anio_id, numero),
    EXCLUDE USING gist (anio_id WITH =, daterange(inicio, fin, '[]') WITH &&)
);

CREATE TABLE calendario_escolar (
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    fecha date NOT NULL,
    tipo text NOT NULL CHECK (tipo IN ('lectivo','feriado','no_lectivo')),
    descripcion text,
    PRIMARY KEY (anio_id, fecha)
);

CREATE TABLE niveles (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo text NOT NULL UNIQUE CHECK (codigo IN ('primaria','secundaria')),
    nombre text NOT NULL
);

CREATE TABLE grados (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nivel_id bigint NOT NULL REFERENCES niveles,
    numero smallint NOT NULL CHECK (numero BETWEEN 1 AND 6),
    UNIQUE (nivel_id, numero)
);

CREATE TABLE secciones (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    grado_id bigint NOT NULL REFERENCES grados,
    nombre text NOT NULL CHECK (nombre = upper(btrim(nombre)) AND nombre <> ''),
    turno text NOT NULL,
    cupo integer NOT NULL CHECK (cupo > 0),
    reserva integer NOT NULL DEFAULT 2 CHECK (reserva >= 0 AND reserva <= cupo),
    activa boolean NOT NULL DEFAULT true,
    UNIQUE (anio_id, grado_id, nombre),
    UNIQUE (id, anio_id, grado_id)
);

CREATE TABLE reglas_matricula (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    grado_id bigint NOT NULL REFERENCES grados,
    tipo_ingreso text NOT NULL CHECK (tipo_ingreso IN ('nuevo','continuidad','traslado')),
    version integer NOT NULL CHECK (version > 0),
    solicitudes_inicio date NOT NULL,
    solicitudes_fin date NOT NULL,
    corte_edad date,
    edad_minima smallint CHECK (edad_minima >= 0),
    edad_maxima smallint CHECK (edad_maxima >= edad_minima AND edad_maxima >= 0),
    referencia_normativa text,
    publicada_en timestamptz,
    CHECK (solicitudes_fin >= solicitudes_inicio),
    CHECK ((edad_minima IS NULL AND edad_maxima IS NULL) OR corte_edad IS NOT NULL),
    UNIQUE (anio_id, grado_id, tipo_ingreso, version),
    UNIQUE (id, anio_id, grado_id, tipo_ingreso)
);

CREATE TABLE matriculas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    estudiante_id bigint NOT NULL REFERENCES estudiantes,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    grado_id bigint NOT NULL REFERENCES grados,
    regla_id bigint NOT NULL,
    tipo_ingreso text NOT NULL,
    solicitada_en timestamptz NOT NULL DEFAULT now(),
    confirmada_en timestamptz,
    estado text NOT NULL DEFAULT 'solicitada'
        CHECK (estado IN ('solicitada','activa','retirada','trasladada','anulada')),
    referencia_siagie text,
    registrado_por bigint NOT NULL REFERENCES usuarios,
    UNIQUE (estudiante_id, anio_id),
    UNIQUE (id, anio_id, grado_id),
    UNIQUE (id, estudiante_id),
    FOREIGN KEY (regla_id, anio_id, grado_id, tipo_ingreso)
        REFERENCES reglas_matricula (id, anio_id, grado_id, tipo_ingreso),
    CHECK (estado NOT IN ('activa','retirada','trasladada') OR confirmada_en IS NOT NULL),
    CHECK (confirmada_en >= solicitada_en)
);

CREATE TABLE matricula_secciones (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula_id bigint NOT NULL,
    seccion_id bigint NOT NULL,
    anio_id bigint NOT NULL,
    grado_id bigint NOT NULL,
    vigencia daterange NOT NULL CHECK (NOT isempty(vigencia) AND NOT lower_inf(vigencia)
        AND NOT upper_inf(vigencia)),
    tipo_vacante text NOT NULL DEFAULT 'regular' CHECK (tipo_vacante IN ('regular','reservada')),
    registrado_por bigint NOT NULL REFERENCES usuarios,
    FOREIGN KEY (matricula_id, anio_id, grado_id) REFERENCES matriculas (id, anio_id, grado_id),
    FOREIGN KEY (seccion_id, anio_id, grado_id) REFERENCES secciones (id, anio_id, grado_id),
    EXCLUDE USING gist (matricula_id WITH =, vigencia WITH &&)
);

CREATE TABLE movimientos_matricula (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula_id bigint NOT NULL REFERENCES matriculas,
    tipo text NOT NULL CHECK (tipo IN ('confirmacion','cambio_seccion','traslado','retiro','reincorporacion','anulacion')),
    fecha_efectiva date NOT NULL,
    motivo text NOT NULL,
    detalle text,
    evidencia_id bigint REFERENCES archivos,
    registrado_por bigint NOT NULL REFERENCES usuarios,
    registrado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tipos_documento (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo text NOT NULL UNIQUE,
    nombre text NOT NULL
);

CREATE TABLE requisitos_matricula (
    regla_id bigint NOT NULL REFERENCES reglas_matricula,
    tipo_documento_id bigint NOT NULL REFERENCES tipos_documento,
    obligatorio boolean NOT NULL DEFAULT true,
    admite_regularizacion boolean NOT NULL DEFAULT false,
    plazo_regularizacion date,
    PRIMARY KEY (regla_id, tipo_documento_id),
    CHECK (plazo_regularizacion IS NULL OR admite_regularizacion)
);

CREATE TABLE documentos_expediente (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    estudiante_id bigint NOT NULL REFERENCES estudiantes,
    matricula_id bigint,
    tipo_documento_id bigint NOT NULL REFERENCES tipos_documento,
    archivo_id bigint NOT NULL REFERENCES archivos,
    estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','validado','observado','reemplazado')),
    cargado_por bigint NOT NULL REFERENCES usuarios,
    cargado_en timestamptz NOT NULL DEFAULT now(),
    revisado_por bigint REFERENCES usuarios,
    revisado_en timestamptz,
    observacion text,
    FOREIGN KEY (matricula_id, estudiante_id) REFERENCES matriculas (id, estudiante_id),
    CHECK (estado NOT IN ('validado','observado') OR
        (revisado_por IS NOT NULL AND revisado_en IS NOT NULL))
);

CREATE TABLE documentos_institucionales (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    tipo text NOT NULL CHECK (tipo IN ('reglamento','contrato','condiciones_economicas')),
    version integer NOT NULL CHECK (version > 0),
    archivo_id bigint NOT NULL REFERENCES archivos,
    vigente_desde date,
    publicado_en timestamptz,
    UNIQUE (anio_id, tipo, version),
    UNIQUE (id, anio_id),
    CHECK (publicado_en IS NULL OR vigente_desde IS NOT NULL)
);

CREATE TABLE comunicaciones_documento (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    documento_id bigint NOT NULL REFERENCES documentos_institucionales,
    destinatario_id bigint REFERENCES personas,
    alcance text,
    comunicado_en timestamptz NOT NULL,
    canal text NOT NULL,
    evidencia_id bigint REFERENCES archivos,
    registrado_por bigint NOT NULL REFERENCES usuarios,
    CHECK (destinatario_id IS NOT NULL OR nullif(btrim(alcance), '') IS NOT NULL)
);

CREATE TABLE aceptaciones_documento (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula_id bigint NOT NULL,
    grado_id bigint NOT NULL,
    documento_id bigint NOT NULL,
    anio_id bigint NOT NULL,
    firmante_id bigint NOT NULL REFERENCES personas,
    aceptado_en timestamptz NOT NULL,
    metodo text NOT NULL,
    evidencia_id bigint REFERENCES archivos,
    FOREIGN KEY (matricula_id, anio_id, grado_id) REFERENCES matriculas (id, anio_id, grado_id),
    FOREIGN KEY (documento_id, anio_id) REFERENCES documentos_institucionales (id, anio_id),
    UNIQUE (matricula_id, documento_id, firmante_id)
);

CREATE TABLE conceptos_cobro (
    codigo text PRIMARY KEY CHECK (codigo IN ('ingreso','matricula','pension')),
    nombre text NOT NULL
);

CREATE TABLE planes_cobro (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    grado_id bigint NOT NULL REFERENCES grados,
    version integer NOT NULL CHECK (version > 0),
    condiciones_id bigint,
    pension_referencia numeric(12,2) CHECK (pension_referencia > 0),
    vigente_desde date,
    publicado_en timestamptz,
    CHECK (publicado_en IS NULL OR
        (condiciones_id IS NOT NULL AND pension_referencia IS NOT NULL AND vigente_desde IS NOT NULL)),
    FOREIGN KEY (condiciones_id, anio_id) REFERENCES documentos_institucionales (id, anio_id),
    UNIQUE (anio_id, grado_id, version),
    UNIQUE (id, anio_id, grado_id)
);

CREATE TABLE tramos_plan_cobro (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    plan_id bigint NOT NULL,
    anio_id bigint NOT NULL,
    grado_id bigint NOT NULL,
    concepto text NOT NULL REFERENCES conceptos_cobro (codigo),
    numero smallint NOT NULL CHECK (numero > 0),
    importe numeric(12,2) NOT NULL CHECK (importe >= 0),
    mes_servicio date,
    exigible_desde date NOT NULL,
    vence_en date NOT NULL,
    FOREIGN KEY (plan_id, anio_id, grado_id) REFERENCES planes_cobro (id, anio_id, grado_id),
    UNIQUE (plan_id, concepto, numero),
    UNIQUE (plan_id, mes_servicio),
    UNIQUE (id, anio_id, grado_id, concepto),
    CHECK (concepto <> 'matricula' OR numero = 1),
    CHECK (vence_en >= exigible_desde),
    CHECK ((concepto = 'pension') = (mes_servicio IS NOT NULL)),
    CHECK (mes_servicio IS NULL OR (extract(day FROM mes_servicio) = 1
        AND exigible_desde >= (mes_servicio + interval '1 month')::date - 1))
);

CREATE TABLE responsables_economicos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula_id bigint NOT NULL REFERENCES matriculas,
    persona_id bigint REFERENCES personas,
    tipo_documento text NOT NULL,
    numero_documento text NOT NULL,
    nombre_razon_social text NOT NULL,
    direccion text,
    vigencia daterange NOT NULL CHECK (NOT isempty(vigencia) AND NOT lower_inf(vigencia)),
    EXCLUDE USING gist (matricula_id WITH =, vigencia WITH &&)
);

CREATE TABLE obligaciones_ingreso (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    estudiante_id bigint NOT NULL UNIQUE,
    matricula_ingreso_id bigint NOT NULL,
    importe_acordado numeric(12,2) NOT NULL CHECK (importe_acordado >= 0),
    condiciones_id bigint NOT NULL REFERENCES documentos_institucionales,
    FOREIGN KEY (matricula_ingreso_id, estudiante_id) REFERENCES matriculas (id, estudiante_id),
    UNIQUE (id, estudiante_id)
);

CREATE TABLE cuotas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula_id bigint NOT NULL,
    estudiante_id bigint NOT NULL,
    tramo_id bigint NOT NULL,
    anio_id bigint NOT NULL,
    grado_id bigint NOT NULL,
    concepto text NOT NULL,
    obligacion_ingreso_id bigint,
    numero smallint NOT NULL CHECK (numero > 0),
    importe numeric(12,2) NOT NULL CHECK (importe >= 0),
    mes_servicio date,
    exigible_desde date NOT NULL,
    vence_en date NOT NULL,
    emitida_en timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (matricula_id, anio_id, grado_id) REFERENCES matriculas (id, anio_id, grado_id),
    FOREIGN KEY (matricula_id, estudiante_id) REFERENCES matriculas (id, estudiante_id),
    FOREIGN KEY (tramo_id, anio_id, grado_id, concepto)
        REFERENCES tramos_plan_cobro (id, anio_id, grado_id, concepto),
    FOREIGN KEY (obligacion_ingreso_id, estudiante_id) REFERENCES obligaciones_ingreso (id, estudiante_id),
    UNIQUE (matricula_id, concepto, numero),
    UNIQUE (matricula_id, mes_servicio),
    UNIQUE (obligacion_ingreso_id, numero),
    CHECK ((concepto = 'ingreso') = (obligacion_ingreso_id IS NOT NULL)),
    CHECK (concepto <> 'matricula' OR numero = 1),
    CHECK (vence_en >= exigible_desde),
    CHECK ((concepto = 'pension') = (mes_servicio IS NOT NULL)),
    CHECK (mes_servicio IS NULL OR (extract(day FROM mes_servicio) = 1
        AND exigible_desde >= (mes_servicio + interval '1 month')::date - 1))
);

CREATE TABLE ajustes_cuota (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cuota_id bigint NOT NULL REFERENCES cuotas,
    tipo text NOT NULL CHECK (tipo IN ('descuento','exoneracion','correccion')),
    importe numeric(12,2) NOT NULL CHECK (importe <> 0),
    motivo text NOT NULL,
    autorizado_por bigint NOT NULL REFERENCES usuarios,
    registrado_en timestamptz NOT NULL DEFAULT now(),
    CHECK (tipo = 'correccion' OR importe < 0)
);

CREATE TABLE cajas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre text NOT NULL UNIQUE,
    activa boolean NOT NULL DEFAULT true
);

CREATE TABLE sesiones_caja (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    caja_id bigint NOT NULL REFERENCES cajas,
    operador_id bigint NOT NULL REFERENCES usuarios,
    abierta_en timestamptz NOT NULL DEFAULT now(),
    cerrada_en timestamptz,
    saldo_inicial numeric(12,2) NOT NULL CHECK (saldo_inicial >= 0),
    saldo_contado numeric(12,2) CHECK (saldo_contado >= 0),
    CHECK (cerrada_en >= abierta_en),
    CHECK (cerrada_en IS NULL OR saldo_contado IS NOT NULL)
);

CREATE UNIQUE INDEX sesiones_caja_una_abierta ON sesiones_caja (caja_id) WHERE cerrada_en IS NULL;

CREATE TABLE pagos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    clave_idempotencia uuid NOT NULL UNIQUE,
    sesion_caja_id bigint REFERENCES sesiones_caja,
    registrado_por bigint NOT NULL REFERENCES usuarios,
    pagante_persona_id bigint REFERENCES personas,
    pagante_tipo_documento text,
    pagante_numero_documento text,
    pagante_nombre text NOT NULL,
    pagante_direccion text,
    importe numeric(12,2) NOT NULL CHECK (importe > 0),
    medio text NOT NULL CHECK (medio IN ('efectivo','transferencia','tarjeta','otro')),
    referencia text,
    pagado_en timestamptz NOT NULL DEFAULT now(),
    CHECK (medio <> 'efectivo' OR sesion_caja_id IS NOT NULL)
);

CREATE TABLE aplicaciones_pago (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pago_id bigint NOT NULL REFERENCES pagos,
    cuota_id bigint NOT NULL REFERENCES cuotas,
    importe numeric(12,2) NOT NULL CHECK (importe > 0),
    imputacion text NOT NULL CHECK (imputacion IN ('eleccion_pagante','regla')),
    UNIQUE (pago_id, cuota_id),
    UNIQUE (id, pago_id)
);

CREATE TABLE reversiones_pago (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pago_id bigint NOT NULL UNIQUE REFERENCES pagos,
    motivo text NOT NULL,
    autorizado_por bigint NOT NULL REFERENCES usuarios,
    revertido_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE devoluciones (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pago_id bigint NOT NULL REFERENCES pagos,
    aplicacion_id bigint NOT NULL,
    sesion_caja_id bigint REFERENCES sesiones_caja,
    importe numeric(12,2) NOT NULL CHECK (importe > 0),
    motivo text NOT NULL,
    evidencia_id bigint REFERENCES archivos,
    autorizado_por bigint NOT NULL REFERENCES usuarios,
    devuelto_en timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (aplicacion_id, pago_id) REFERENCES aplicaciones_pago (id, pago_id)
);

CREATE TABLE series_recibos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo text NOT NULL UNIQUE CHECK (codigo ~ '^REC-[A-Z0-9]+$'),
    numero_inicial bigint NOT NULL CHECK (numero_inicial > 0),
    siguiente_numero bigint NOT NULL CHECK (siguiente_numero >= numero_inicial),
    activa boolean NOT NULL DEFAULT true
);

CREATE TABLE recibos_caja (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pago_id bigint NOT NULL UNIQUE REFERENCES pagos,
    serie_id bigint NOT NULL REFERENCES series_recibos,
    numero bigint NOT NULL CHECK (numero > 0),
    emitido_por bigint NOT NULL REFERENCES usuarios,
    emitido_en timestamptz NOT NULL DEFAULT now(),
    UNIQUE (serie_id, numero)
);

CREATE TABLE comprobantes_externos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pago_id bigint NOT NULL REFERENCES pagos,
    ruc_emisor text NOT NULL CHECK (ruc_emisor ~ '^[0-9]{11}$'),
    tipo text NOT NULL,
    serie text NOT NULL,
    numero text NOT NULL,
    emitido_en date NOT NULL,
    estado text NOT NULL,
    archivo_id bigint REFERENCES archivos,
    UNIQUE (ruc_emisor, tipo, serie, numero)
);

CREATE INDEX documentos_identidad_persona_idx ON documentos_identidad (persona_id);
CREATE INDEX estudiante_apoderado_persona_idx ON estudiante_apoderado (persona_id);
CREATE INDEX tokens_acceso_usuario_idx ON tokens_acceso (usuario_id);
CREATE INDEX sesiones_usuario_idx ON sesiones (usuario_id);
CREATE INDEX matriculas_anio_grado_idx ON matriculas (anio_id, grado_id, estado);
CREATE INDEX matricula_secciones_ocupacion_idx ON matricula_secciones USING gist (seccion_id, vigencia);
CREATE INDEX documentos_expediente_estudiante_idx ON documentos_expediente (estudiante_id);
CREATE INDEX cuotas_vencimiento_idx ON cuotas (vence_en, matricula_id);
CREATE INDEX aplicaciones_pago_cuota_idx ON aplicaciones_pago (cuota_id);
CREATE INDEX ajustes_cuota_cuota_idx ON ajustes_cuota (cuota_id);
CREATE INDEX devoluciones_aplicacion_idx ON devoluciones (aplicacion_id);

CREATE FUNCTION validar_ocupacion_seccion() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    limite integer;
    reservadas integer;
BEGIN
    UPDATE secciones SET cupo = cupo
    WHERE id = NEW.seccion_id AND activa
    RETURNING cupo, reserva INTO limite, reservadas;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'La sección no está activa';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM anios_academicos
        WHERE id = NEW.anio_id AND daterange(inicio, fin, '[]') @> NEW.vigencia
    ) THEN
        RAISE EXCEPTION 'La vigencia de la sección debe quedar dentro del año académico';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM (
            SELECT lower(NEW.vigencia) AS dia
            UNION
            SELECT lower(s.vigencia)
            FROM matricula_secciones s
            WHERE s.seccion_id = NEW.seccion_id AND NEW.vigencia @> lower(s.vigencia)
        ) AS fechas
        JOIN matricula_secciones s ON s.seccion_id = NEW.seccion_id
            AND s.vigencia @> fechas.dia AND s.id IS DISTINCT FROM NEW.id
        GROUP BY fechas.dia
        HAVING count(*) >= limite
            OR (NEW.tipo_vacante = 'regular'
                AND count(*) FILTER (WHERE s.tipo_vacante = 'regular') >= limite - reservadas)
    ) OR (NEW.tipo_vacante = 'regular' AND limite = reservadas) THEN
        RAISE EXCEPTION 'No hay cupo para el tipo de vacante seleccionado';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_cupo
BEFORE INSERT OR UPDATE OF seccion_id, anio_id, vigencia, tipo_vacante ON matricula_secciones
FOR EACH ROW EXECUTE FUNCTION validar_ocupacion_seccion();

CREATE FUNCTION validar_emision_cuota() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    limite_ingreso numeric;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM tramos_plan_cobro t
        JOIN planes_cobro p ON p.id = t.plan_id
        JOIN matriculas m ON m.id = NEW.matricula_id
        WHERE t.id = NEW.tramo_id AND m.estado = 'activa'
          AND p.publicado_en <= NEW.emitida_en
          AND p.vigente_desde <= (NEW.emitida_en AT TIME ZONE 'America/Lima')::date
          AND (t.concepto <> 'matricula' OR t.importe <= p.pension_referencia)
          AND t.importe = NEW.importe AND t.numero = NEW.numero
          AND t.mes_servicio IS NOT DISTINCT FROM NEW.mes_servicio
          AND t.exigible_desde = NEW.exigible_desde AND t.vence_en = NEW.vence_en
    ) THEN
        RAISE EXCEPTION 'La cuota debe reproducir un tramo válido de un plan publicado para una matrícula activa';
    END IF;

    IF NEW.obligacion_ingreso_id IS NOT NULL THEN
        UPDATE obligaciones_ingreso SET importe_acordado = importe_acordado
        WHERE id = NEW.obligacion_ingreso_id
        RETURNING importe_acordado INTO STRICT limite_ingreso;
        IF (SELECT coalesce(sum(importe), 0) FROM cuotas
            WHERE obligacion_ingreso_id = NEW.obligacion_ingreso_id) + NEW.importe > limite_ingreso THEN
            RAISE EXCEPTION 'Las cuotas superan el importe de ingreso acordado';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_emision
BEFORE INSERT ON cuotas FOR EACH ROW EXECUTE FUNCTION validar_emision_cuota();

CREATE FUNCTION preservar_registro_financiero() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW IS NOT DISTINCT FROM OLD THEN
            RETURN NEW;
        END IF;
    END IF;
    RAISE EXCEPTION 'Registre un ajuste o reversión para corregir %', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER preservar_cuota BEFORE UPDATE OR DELETE ON cuotas
FOR EACH ROW EXECUTE FUNCTION preservar_registro_financiero();
CREATE TRIGGER preservar_pago BEFORE UPDATE OR DELETE ON pagos
FOR EACH ROW EXECUTE FUNCTION preservar_registro_financiero();
CREATE TRIGGER preservar_aplicacion BEFORE UPDATE OR DELETE ON aplicaciones_pago
FOR EACH ROW EXECUTE FUNCTION preservar_registro_financiero();
CREATE TRIGGER preservar_recibo BEFORE UPDATE OR DELETE ON recibos_caja
FOR EACH ROW EXECUTE FUNCTION preservar_registro_financiero();

CREATE VIEW saldos_cuotas AS
WITH ajustes AS (
    SELECT cuota_id, sum(importe) AS importe FROM ajustes_cuota GROUP BY cuota_id
), devueltos AS (
    SELECT aplicacion_id, sum(importe) AS importe FROM devoluciones GROUP BY aplicacion_id
), abonos AS (
    SELECT a.cuota_id, sum(a.importe - coalesce(d.importe, 0)) AS importe
    FROM aplicaciones_pago a
    LEFT JOIN devueltos d ON d.aplicacion_id = a.id
    WHERE NOT EXISTS (SELECT 1 FROM reversiones_pago r WHERE r.pago_id = a.pago_id)
    GROUP BY a.cuota_id
)
SELECT c.id AS cuota_id, c.matricula_id, c.vence_en, c.importe,
       coalesce(j.importe, 0) AS ajustes, coalesce(a.importe, 0) AS abonado,
       c.importe + coalesce(j.importe, 0) - coalesce(a.importe, 0) AS saldo
FROM cuotas c
LEFT JOIN ajustes j ON j.cuota_id = c.id
LEFT JOIN abonos a ON a.cuota_id = c.id;

CREATE FUNCTION validar_aplicacion_pago() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    total numeric;
    fecha_pago date;
    exigible date;
BEGIN
    UPDATE pagos SET importe = importe WHERE id = NEW.pago_id
    RETURNING importe, (pagado_en AT TIME ZONE 'America/Lima')::date INTO total, fecha_pago;
    IF NOT FOUND OR EXISTS (SELECT 1 FROM reversiones_pago WHERE pago_id = NEW.pago_id)
        OR EXISTS (SELECT 1 FROM recibos_caja WHERE pago_id = NEW.pago_id) THEN
        RAISE EXCEPTION 'El pago no admite nuevas aplicaciones';
    END IF;
    IF (SELECT coalesce(sum(importe), 0) FROM aplicaciones_pago WHERE pago_id = NEW.pago_id)
        + NEW.importe > total THEN
        RAISE EXCEPTION 'Las aplicaciones exceden el importe del pago';
    END IF;

    UPDATE cuotas SET importe = importe WHERE id = NEW.cuota_id
    RETURNING exigible_desde INTO exigible;
    IF NOT FOUND OR fecha_pago < exigible THEN
        RAISE EXCEPTION 'La cuota no existe o aún no es exigible';
    END IF;
    IF NEW.importe > (SELECT saldo FROM saldos_cuotas WHERE cuota_id = NEW.cuota_id) THEN
        RAISE EXCEPTION 'El abono excede el saldo de la cuota';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_abono
BEFORE INSERT ON aplicaciones_pago
FOR EACH ROW EXECUTE FUNCTION validar_aplicacion_pago();

CREATE FUNCTION emitir_recibo_caja(p_pago_id bigint, p_serie_id bigint, p_usuario_id bigint)
RETURNS recibos_caja
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    recibo recibos_caja;
    correlativo bigint;
    total numeric;
BEGIN
    SELECT importe INTO STRICT total FROM pagos WHERE id = p_pago_id FOR UPDATE;
    SELECT * INTO recibo FROM recibos_caja WHERE pago_id = p_pago_id;
    IF FOUND THEN
        RETURN recibo;
    END IF;
    IF EXISTS (SELECT 1 FROM reversiones_pago WHERE pago_id = p_pago_id)
        OR (SELECT coalesce(sum(importe), 0) FROM aplicaciones_pago WHERE pago_id = p_pago_id) <> total THEN
        RAISE EXCEPTION 'El recibo requiere un pago vigente con el importe totalmente aplicado';
    END IF;

    UPDATE series_recibos SET siguiente_numero = siguiente_numero + 1
    WHERE id = p_serie_id AND activa
    RETURNING siguiente_numero - 1 INTO STRICT correlativo;

    INSERT INTO recibos_caja (pago_id, serie_id, numero, emitido_por)
    VALUES (p_pago_id, p_serie_id, correlativo, p_usuario_id)
    RETURNING * INTO recibo;
    RETURN recibo;
END;
$$;

INSERT INTO roles (codigo, nombre) VALUES
    ('admin','Administrador'), ('docente','Docente'), ('alumno','Alumno'), ('apoderado','Apoderado');

INSERT INTO permisos (codigo, descripcion) VALUES
    ('usuarios.gestionar','Administrar cuentas y recuperación de acceso'),
    ('matriculas.gestionar','Gestionar matrícula y cambios de sección'),
    ('expediente.gestionar','Registrar y revisar documentos'),
    ('tesoreria.cobrar','Registrar cobros y emitir recibos internos'),
    ('tesoreria.revertir','Autorizar reversiones y devoluciones'),
    ('familia.consultar','Consultar información familiar autorizada');

INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permisos p
WHERE (r.codigo = 'admin' AND p.codigo <> 'familia.consultar')
   OR (r.codigo = 'apoderado' AND p.codigo = 'familia.consultar');

INSERT INTO niveles (codigo, nombre) VALUES ('primaria','Primaria'), ('secundaria','Secundaria');
INSERT INTO grados (nivel_id, numero)
SELECT n.id, g.numero FROM niveles AS n
CROSS JOIN LATERAL generate_series(1, CASE n.codigo WHEN 'primaria' THEN 6 ELSE 5 END) AS g(numero);

INSERT INTO conceptos_cobro (codigo, nombre) VALUES
    ('ingreso','Cuota de ingreso'), ('matricula','Matrícula'), ('pension','Pensión de enseñanza');

COMMIT;

BEGIN;
SET LOCAL search_path = excelencia_seruna, public;

CREATE TABLE politicas_asistencia (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    alcance text NOT NULL CHECK (alcance IN ('alumno','docente')),
    turno text NOT NULL CHECK (btrim(turno) <> ''),
    vigencia daterange NOT NULL CHECK (NOT isempty(vigencia)
        AND NOT lower_inf(vigencia) AND NOT upper_inf(vigencia)),
    admite_qr boolean NOT NULL DEFAULT true,
    admite_manual boolean NOT NULL DEFAULT true,
    tolerancia_minutos smallint NOT NULL DEFAULT 0 CHECK (tolerancia_minutos BETWEEN 0 AND 120),
    ventana_entrada_minutos smallint NOT NULL DEFAULT 60 CHECK (ventana_entrada_minutos BETWEEN 0 AND 720),
    ventana_salida_minutos smallint NOT NULL DEFAULT 60 CHECK (ventana_salida_minutos BETWEEN 0 AND 720),
    CHECK (admite_qr OR admite_manual),
    UNIQUE (id, anio_id, alcance),
    EXCLUDE USING gist (anio_id WITH =, alcance WITH =, turno WITH =, vigencia WITH &&)
);

CREATE TABLE jornadas_seccion (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    seccion_id bigint NOT NULL,
    anio_id bigint NOT NULL,
    grado_id bigint NOT NULL,
    politica_id bigint NOT NULL,
    alcance text GENERATED ALWAYS AS ('alumno'::text) STORED,
    fecha date NOT NULL,
    entrada time NOT NULL,
    salida time NOT NULL,
    estado text NOT NULL DEFAULT 'programada' CHECK (estado IN ('programada','cancelada')),
    FOREIGN KEY (seccion_id, anio_id, grado_id) REFERENCES secciones (id, anio_id, grado_id),
    FOREIGN KEY (politica_id, anio_id, alcance) REFERENCES politicas_asistencia (id, anio_id, alcance),
    CHECK (entrada < salida),
    UNIQUE (seccion_id, fecha)
);

CREATE TABLE jornadas_docente (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    docente_id bigint NOT NULL REFERENCES docentes,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    politica_id bigint NOT NULL,
    alcance text GENERATED ALWAYS AS ('docente'::text) STORED,
    fecha date NOT NULL,
    entrada time NOT NULL,
    salida time NOT NULL,
    estado text NOT NULL DEFAULT 'programada' CHECK (estado IN ('programada','cancelada')),
    horario tsrange GENERATED ALWAYS AS (tsrange(fecha + entrada, fecha + salida, '[)')) STORED,
    FOREIGN KEY (politica_id, anio_id, alcance) REFERENCES politicas_asistencia (id, anio_id, alcance),
    CHECK (entrada < salida),
    EXCLUDE USING gist (docente_id WITH =, horario WITH &&) WHERE (estado = 'programada')
);

CREATE FUNCTION validar_fecha_jornada() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM politicas_asistencia p JOIN anios_academicos a ON a.id = p.anio_id
        WHERE p.id = NEW.politica_id AND p.anio_id = NEW.anio_id AND p.vigencia @> NEW.fecha
          AND NEW.fecha BETWEEN a.inicio AND a.fin
    ) THEN
        RAISE EXCEPTION 'La jornada debe estar dentro del año y de la vigencia de su política';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_jornada_seccion BEFORE INSERT OR UPDATE ON jornadas_seccion
FOR EACH ROW EXECUTE FUNCTION validar_fecha_jornada();
CREATE TRIGGER controlar_jornada_docente BEFORE INSERT OR UPDATE ON jornadas_docente
FOR EACH ROW EXECUTE FUNCTION validar_fecha_jornada();

CREATE TABLE lectores_qr (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo text NOT NULL UNIQUE,
    nombre text NOT NULL,
    activo boolean NOT NULL DEFAULT true
);

CREATE TABLE credenciales_qr (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    persona_id bigint NOT NULL REFERENCES personas,
    token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    emitida_por bigint NOT NULL REFERENCES usuarios,
    emitida_en timestamptz NOT NULL DEFAULT now(),
    expira_en timestamptz NOT NULL,
    revocada_en timestamptz,
    revocada_por bigint REFERENCES usuarios,
    CHECK (expira_en > emitida_en),
    CHECK ((revocada_en IS NULL) = (revocada_por IS NULL)),
    CHECK (revocada_en >= emitida_en),
    UNIQUE (id, persona_id)
);

CREATE TABLE marcaciones (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    evento_uuid uuid NOT NULL UNIQUE,
    persona_id bigint NOT NULL REFERENCES personas,
    instante timestamptz NOT NULL,
    tipo text NOT NULL CHECK (tipo IN ('entrada','salida')),
    metodo text NOT NULL CHECK (metodo IN ('qr','manual')),
    credencial_id bigint,
    lector_id bigint REFERENCES lectores_qr,
    actor_id bigint NOT NULL REFERENCES usuarios,
    motivo text,
    registrada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (credencial_id, persona_id) REFERENCES credenciales_qr (id, persona_id),
    CHECK (instante <= registrada_en),
    CHECK ((metodo = 'qr' AND credencial_id IS NOT NULL AND lector_id IS NOT NULL AND motivo IS NULL)
        OR (metodo = 'manual' AND credencial_id IS NULL AND lector_id IS NULL
            AND motivo IS NOT NULL AND btrim(motivo) <> ''))
);

CREATE INDEX marcaciones_persona_instante_idx ON marcaciones (persona_id, instante);
CREATE INDEX credenciales_qr_persona_idx ON credenciales_qr (persona_id);

CREATE FUNCTION conservar_evento_asistencia() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'El historial de asistencia es de solo inserción';
END;
$$;

CREATE TRIGGER conservar_marcaciones BEFORE UPDATE OR DELETE ON marcaciones
FOR EACH ROW EXECUTE FUNCTION conservar_evento_asistencia();

-- El lector reutiliza el UUID al reintentar la misma lectura. La hora QR es del servidor.
CREATE FUNCTION registrar_marcacion(
    p_evento uuid, p_tipo text, p_actor bigint, p_qr_hash bytea DEFAULT NULL,
    p_lector bigint DEFAULT NULL, p_persona bigint DEFAULT NULL,
    p_instante timestamptz DEFAULT NULL, p_motivo text DEFAULT NULL
) RETURNS marcaciones
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    evento marcaciones;
    credencial credenciales_qr;
    momento timestamptz;
BEGIN
    IF p_evento IS NULL OR p_tipo IS NULL OR p_tipo NOT IN ('entrada','salida') THEN
        RAISE EXCEPTION 'Indique el UUID del evento y si es entrada o salida';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('asistencia:' || p_evento::text, 0));
    SELECT * INTO evento FROM marcaciones WHERE evento_uuid = p_evento;
    IF FOUND THEN
        IF evento.tipo IS DISTINCT FROM p_tipo OR evento.actor_id IS DISTINCT FROM p_actor
           OR evento.lector_id IS DISTINCT FROM p_lector
           OR (evento.metodo = 'qr' AND (
               p_persona IS NOT NULL OR p_instante IS NOT NULL OR p_motivo IS NOT NULL
               OR p_qr_hash IS DISTINCT FROM (SELECT token_hash FROM credenciales_qr WHERE id = evento.credencial_id)))
           OR (evento.metodo = 'manual' AND (
               p_qr_hash IS NOT NULL OR evento.persona_id IS DISTINCT FROM p_persona
               OR evento.instante IS DISTINCT FROM p_instante OR evento.motivo IS DISTINCT FROM p_motivo)) THEN
            RAISE EXCEPTION 'Ese UUID ya identifica otra marcación';
        END IF;
        RETURN evento;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM usuarios WHERE id = p_actor AND estado = 'activo') THEN
        RAISE EXCEPTION 'La marcación requiere un operador activo';
    END IF;
    IF p_qr_hash IS NOT NULL THEN
        IF p_persona IS NOT NULL OR p_instante IS NOT NULL OR p_motivo IS NOT NULL THEN
            RAISE EXCEPTION 'El registro QR obtiene identidad y hora en el servidor';
        END IF;
        SELECT * INTO credencial FROM credenciales_qr WHERE token_hash = p_qr_hash FOR SHARE;
        IF NOT FOUND OR credencial.revocada_en IS NOT NULL THEN
            RAISE EXCEPTION 'Credencial QR inválida, vencida o revocada';
        END IF;
        PERFORM id FROM lectores_qr WHERE id = p_lector AND activo FOR SHARE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'El lector QR no está habilitado';
        END IF;
        momento := clock_timestamp();
        IF momento < credencial.emitida_en OR momento >= credencial.expira_en THEN
            RAISE EXCEPTION 'Credencial QR inválida, vencida o revocada';
        END IF;
        p_persona := credencial.persona_id;
        p_instante := momento;
    ELSE
        IF p_persona IS NULL OR p_instante IS NULL OR p_lector IS NOT NULL
           OR nullif(btrim(p_motivo), '') IS NULL THEN
            RAISE EXCEPTION 'La marcación manual requiere persona, hora y motivo';
        END IF;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM estudiantes WHERE persona_id = p_persona AND activo)
       AND NOT EXISTS (SELECT 1 FROM docentes WHERE persona_id = p_persona AND activo) THEN
        RAISE EXCEPTION 'La persona no tiene perfil activo de alumno o docente';
    END IF;
    INSERT INTO marcaciones (evento_uuid, persona_id, instante, tipo, metodo, credencial_id, lector_id, actor_id, motivo)
    VALUES (p_evento, p_persona, p_instante, p_tipo,
            CASE WHEN p_qr_hash IS NULL THEN 'manual' ELSE 'qr' END, credencial.id, p_lector, p_actor, p_motivo)
    RETURNING * INTO evento;
    RETURN evento;
END;
$$;

CREATE TABLE asistencia_estudiantes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula_id bigint NOT NULL REFERENCES matriculas,
    matricula_seccion_id bigint NOT NULL REFERENCES matricula_secciones,
    jornada_id bigint NOT NULL REFERENCES jornadas_seccion,
    sesion_id bigint REFERENCES sesiones_clase,
    estado text NOT NULL DEFAULT 'pendiente'
        CHECK (estado IN ('pendiente','presente','tarde','ausente','justificado')),
    entrada_id bigint REFERENCES marcaciones,
    salida_id bigint REFERENCES marcaciones,
    registrado_por bigint NOT NULL REFERENCES usuarios,
    motivo text NOT NULL CHECK (btrim(motivo) <> ''),
    actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    CHECK (sesion_id IS NULL OR (entrada_id IS NULL AND salida_id IS NULL))
);

CREATE UNIQUE INDEX asistencia_estudiante_diaria_unica
ON asistencia_estudiantes (matricula_id, jornada_id) WHERE sesion_id IS NULL;
CREATE UNIQUE INDEX asistencia_estudiante_sesion_unica
ON asistencia_estudiantes (matricula_id, sesion_id) WHERE sesion_id IS NOT NULL;
CREATE UNIQUE INDEX asistencia_estudiante_entrada_unica ON asistencia_estudiantes (entrada_id) WHERE entrada_id IS NOT NULL;
CREATE UNIQUE INDEX asistencia_estudiante_salida_unica ON asistencia_estudiantes (salida_id) WHERE salida_id IS NOT NULL;

CREATE TABLE asistencia_docentes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    jornada_id bigint NOT NULL UNIQUE REFERENCES jornadas_docente,
    estado text NOT NULL DEFAULT 'pendiente'
        CHECK (estado IN ('pendiente','presente','tarde','ausente','justificado')),
    entrada_id bigint REFERENCES marcaciones,
    salida_id bigint REFERENCES marcaciones,
    registrado_por bigint NOT NULL REFERENCES usuarios,
    motivo text NOT NULL CHECK (btrim(motivo) <> ''),
    actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE UNIQUE INDEX asistencia_docente_entrada_unica ON asistencia_docentes (entrada_id) WHERE entrada_id IS NOT NULL;
CREATE UNIQUE INDEX asistencia_docente_salida_unica ON asistencia_docentes (salida_id) WHERE salida_id IS NOT NULL;

CREATE TABLE justificaciones_asistencia (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    asistencia_estudiante_id bigint REFERENCES asistencia_estudiantes,
    asistencia_docente_id bigint REFERENCES asistencia_docentes,
    solicitada_por bigint NOT NULL REFERENCES usuarios,
    solicitada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    motivo text NOT NULL CHECK (btrim(motivo) <> ''),
    evidencia_id bigint REFERENCES archivos,
    estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aprobada','rechazada')),
    resuelta_por bigint REFERENCES usuarios,
    resuelta_en timestamptz,
    decision text,
    CHECK (num_nonnulls(asistencia_estudiante_id, asistencia_docente_id) = 1),
    CHECK (
        (estado = 'pendiente' AND num_nonnulls(resuelta_por, resuelta_en, decision) = 0)
        OR (estado <> 'pendiente' AND resuelta_por IS NOT NULL
            AND resuelta_en IS NOT NULL AND resuelta_en >= solicitada_en
            AND decision IS NOT NULL AND btrim(decision) <> '')
    )
);

CREATE UNIQUE INDEX justificacion_estudiante_vigente
ON justificaciones_asistencia (asistencia_estudiante_id) WHERE estado IN ('pendiente','aprobada');
CREATE UNIQUE INDEX justificacion_docente_vigente
ON justificaciones_asistencia (asistencia_docente_id) WHERE estado IN ('pendiente','aprobada');

CREATE FUNCTION validar_asistencia() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    persona bigint;
    politica politicas_asistencia;
    dia date;
    hora_entrada time;
    hora_salida time;
    entrada timestamptz;
    salida timestamptz;
    justificada boolean;
BEGIN
    IF TG_TABLE_NAME = 'asistencia_estudiantes' THEN
        IF TG_OP = 'UPDATE' THEN
            IF (NEW.matricula_id, NEW.matricula_seccion_id, NEW.jornada_id, NEW.sesion_id)
                IS DISTINCT FROM (OLD.matricula_id, OLD.matricula_seccion_id, OLD.jornada_id, OLD.sesion_id) THEN
                RAISE EXCEPTION 'No se puede cambiar el contexto de la asistencia';
            END IF;
        END IF;
        SELECT e.persona_id, j.fecha, j.entrada, j.salida INTO persona, dia, hora_entrada, hora_salida
        FROM matricula_secciones ms JOIN matriculas m ON m.id = ms.matricula_id
        JOIN estudiantes e ON e.id = m.estudiante_id
        JOIN jornadas_seccion j ON j.seccion_id = ms.seccion_id AND ms.vigencia @> j.fecha
        WHERE ms.id = NEW.matricula_seccion_id AND m.id = NEW.matricula_id
          AND m.confirmada_en IS NOT NULL AND m.estado <> 'anulada'
          AND j.id = NEW.jornada_id AND j.estado = 'programada'
          AND (NEW.sesion_id IS NULL OR EXISTS (
              SELECT 1 FROM sesiones_clase s WHERE s.id = NEW.sesion_id
                AND s.seccion_id = j.seccion_id AND s.fecha = j.fecha AND s.estado <> 'cancelada'
          ));
        SELECT p.* INTO politica FROM politicas_asistencia p
        JOIN jornadas_seccion j ON j.politica_id = p.id WHERE j.id = NEW.jornada_id;
        SELECT EXISTS (SELECT 1 FROM justificaciones_asistencia
            WHERE asistencia_estudiante_id = NEW.id AND estado = 'aprobada') INTO justificada;
    ELSE
        IF TG_OP = 'UPDATE' THEN
            IF NEW.jornada_id <> OLD.jornada_id THEN
                RAISE EXCEPTION 'No se puede cambiar la jornada de la asistencia';
            END IF;
        END IF;
        SELECT d.persona_id, j.fecha, j.entrada, j.salida INTO persona, dia, hora_entrada, hora_salida
        FROM jornadas_docente j JOIN docentes d ON d.id = j.docente_id
        WHERE j.id = NEW.jornada_id AND j.estado = 'programada';
        SELECT p.* INTO politica FROM politicas_asistencia p
        JOIN jornadas_docente j ON j.politica_id = p.id WHERE j.id = NEW.jornada_id;
        SELECT EXISTS (SELECT 1 FROM justificaciones_asistencia
            WHERE asistencia_docente_id = NEW.id AND estado = 'aprobada') INTO justificada;
    END IF;
    IF persona IS NULL THEN
        RAISE EXCEPTION 'La jornada, la matrícula o la sesión no coinciden';
    END IF;
    IF (NEW.estado = 'justificado') <> justificada THEN
        RAISE EXCEPTION 'El estado justificado requiere una solicitud aprobada';
    END IF;

    IF NEW.entrada_id IS NOT NULL THEN
        SELECT instante INTO entrada FROM marcaciones
        WHERE id = NEW.entrada_id AND persona_id = persona AND tipo = 'entrada'
          AND (instante AT TIME ZONE 'America/Lima')::date = dia
          AND ((metodo = 'manual' AND politica.admite_manual)
              OR (metodo = 'qr' AND politica.admite_qr
                  AND instante AT TIME ZONE 'America/Lima' >= dia + hora_entrada
                      - make_interval(mins => politica.ventana_entrada_minutos)
                  AND instante AT TIME ZONE 'America/Lima' < dia + hora_salida));
        IF NOT FOUND THEN
            RAISE EXCEPTION 'La marcación de entrada no corresponde a la jornada';
        END IF;
    END IF;
    IF NEW.salida_id IS NOT NULL THEN
        SELECT instante INTO salida FROM marcaciones
        WHERE id = NEW.salida_id AND persona_id = persona AND tipo = 'salida'
          AND (instante AT TIME ZONE 'America/Lima')::date = dia
          AND ((metodo = 'manual' AND politica.admite_manual)
              OR (metodo = 'qr' AND politica.admite_qr
                  AND instante AT TIME ZONE 'America/Lima' >= dia + hora_entrada
                  AND instante AT TIME ZONE 'America/Lima' <= dia + hora_salida
                      + make_interval(mins => politica.ventana_salida_minutos)));
        IF NOT FOUND THEN
            RAISE EXCEPTION 'La marcación de salida no corresponde a la jornada';
        END IF;
    END IF;
    IF salida < entrada OR (NEW.estado = 'ausente' AND entrada IS NOT NULL) THEN
        RAISE EXCEPTION 'Las marcaciones contradicen el estado o el orden de la jornada';
    END IF;
    IF NEW.estado IN ('presente','tarde') THEN
        IF entrada IS NULL AND NOT politica.admite_manual THEN
            RAISE EXCEPTION 'La política exige una marcación para registrar presencia';
        END IF;
        IF entrada IS NOT NULL AND ((NEW.estado = 'tarde') <>
            (entrada AT TIME ZONE 'America/Lima' > dia + hora_entrada
                + make_interval(mins => politica.tolerancia_minutos))) THEN
            RAISE EXCEPTION 'El estado no coincide con la tolerancia de entrada';
        END IF;
    END IF;
    NEW.actualizado_en := clock_timestamp();
    RETURN NEW;
END;
$$;

CREATE FUNCTION auditar_asistencia() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    INSERT INTO bitacora (actor_id, accion, entidad, registro_id, motivo, resultado)
    VALUES (NEW.registrado_por, lower(TG_OP), TG_TABLE_NAME, NEW.id::text, NEW.motivo,
        CASE WHEN TG_OP = 'INSERT' THEN NEW.estado ELSE OLD.estado || ' → ' || NEW.estado END);
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_asistencia_estudiante BEFORE INSERT OR UPDATE ON asistencia_estudiantes
FOR EACH ROW EXECUTE FUNCTION validar_asistencia();
CREATE TRIGGER controlar_asistencia_docente BEFORE INSERT OR UPDATE ON asistencia_docentes
FOR EACH ROW EXECUTE FUNCTION validar_asistencia();
CREATE TRIGGER auditar_asistencia_estudiante AFTER INSERT OR UPDATE ON asistencia_estudiantes
FOR EACH ROW EXECUTE FUNCTION auditar_asistencia();
CREATE TRIGGER auditar_asistencia_docente AFTER INSERT OR UPDATE ON asistencia_docentes
FOR EACH ROW EXECUTE FUNCTION auditar_asistencia();
CREATE TRIGGER conservar_asistencia_estudiante BEFORE DELETE ON asistencia_estudiantes
FOR EACH ROW EXECUTE FUNCTION conservar_evento_asistencia();
CREATE TRIGGER conservar_asistencia_docente BEFORE DELETE ON asistencia_docentes
FOR EACH ROW EXECUTE FUNCTION conservar_evento_asistencia();

CREATE FUNCTION validar_justificacion() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    estado_asistencia text;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.estado <> 'pendiente' THEN
            RAISE EXCEPTION 'La justificación se registra primero como pendiente';
        END IF;
    ELSE
        IF OLD.estado <> 'pendiente' OR NEW.estado = 'pendiente'
           OR (OLD.asistencia_estudiante_id, OLD.asistencia_docente_id, OLD.solicitada_por,
               OLD.solicitada_en, OLD.motivo, OLD.evidencia_id) IS DISTINCT FROM
              (NEW.asistencia_estudiante_id, NEW.asistencia_docente_id, NEW.solicitada_por,
               NEW.solicitada_en, NEW.motivo, NEW.evidencia_id) THEN
            RAISE EXCEPTION 'Solo se puede resolver una solicitud pendiente, conservando su contenido';
        END IF;
    END IF;
    IF TG_OP = 'INSERT' OR NEW.estado = 'aprobada' THEN
        IF NEW.asistencia_estudiante_id IS NOT NULL THEN
            SELECT estado INTO estado_asistencia FROM asistencia_estudiantes
            WHERE id = NEW.asistencia_estudiante_id FOR UPDATE;
        ELSE
            SELECT estado INTO estado_asistencia FROM asistencia_docentes
            WHERE id = NEW.asistencia_docente_id FOR UPDATE;
        END IF;
        IF estado_asistencia IS NULL OR estado_asistencia NOT IN ('ausente','tarde') THEN
            RAISE EXCEPTION 'Solo se justifica una ausencia o tardanza registrada';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE FUNCTION aplicar_justificacion() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF NEW.estado = 'aprobada' THEN
        IF NEW.asistencia_estudiante_id IS NOT NULL THEN
            UPDATE asistencia_estudiantes SET estado = 'justificado',
                registrado_por = NEW.resuelta_por, motivo = 'Justificación aprobada #' || NEW.id
            WHERE id = NEW.asistencia_estudiante_id;
        ELSE
            UPDATE asistencia_docentes SET estado = 'justificado',
                registrado_por = NEW.resuelta_por, motivo = 'Justificación aprobada #' || NEW.id
            WHERE id = NEW.asistencia_docente_id;
        END IF;
    END IF;
    INSERT INTO bitacora (actor_id, accion, entidad, registro_id, resultado)
    VALUES (coalesce(NEW.resuelta_por, NEW.solicitada_por), lower(TG_OP),
        'justificaciones_asistencia', NEW.id::text, NEW.estado);
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_justificacion BEFORE INSERT OR UPDATE ON justificaciones_asistencia
FOR EACH ROW EXECUTE FUNCTION validar_justificacion();
CREATE TRIGGER aplicar_justificacion AFTER INSERT OR UPDATE ON justificaciones_asistencia
FOR EACH ROW EXECUTE FUNCTION aplicar_justificacion();
CREATE TRIGGER conservar_justificacion BEFORE DELETE ON justificaciones_asistencia
FOR EACH ROW EXECUTE FUNCTION conservar_evento_asistencia();

CREATE VIEW asistencia_diaria_estudiantes AS
SELECT j.anio_id, j.seccion_id, j.fecha, m.estudiante_id, ms.matricula_id,
       j.id AS jornada_id, a.id AS asistencia_id, coalesce(a.estado, 'pendiente') AS estado,
       entrada.instante AS entrada, salida.instante AS salida
FROM jornadas_seccion j
JOIN matricula_secciones ms ON ms.seccion_id = j.seccion_id AND ms.vigencia @> j.fecha
JOIN matriculas m ON m.id = ms.matricula_id AND m.confirmada_en IS NOT NULL AND m.estado <> 'anulada'
LEFT JOIN asistencia_estudiantes a ON a.jornada_id = j.id AND a.matricula_id = ms.matricula_id AND a.sesion_id IS NULL
LEFT JOIN marcaciones entrada ON entrada.id = a.entrada_id
LEFT JOIN marcaciones salida ON salida.id = a.salida_id
WHERE j.estado = 'programada';

CREATE VIEW asistencia_diaria_docentes AS
SELECT j.anio_id, j.docente_id, j.fecha, j.id AS jornada_id, a.id AS asistencia_id,
       coalesce(a.estado, 'pendiente') AS estado, entrada.instante AS entrada, salida.instante AS salida
FROM jornadas_docente j
LEFT JOIN asistencia_docentes a ON a.jornada_id = j.id
LEFT JOIN marcaciones entrada ON entrada.id = a.entrada_id
LEFT JOIN marcaciones salida ON salida.id = a.salida_id
WHERE j.estado = 'programada';

INSERT INTO permisos (codigo, descripcion) VALUES
    ('asistencia.configurar','Configurar jornadas, políticas, lectores y credenciales'),
    ('asistencia.marcar','Registrar entradas y salidas'),
    ('asistencia.registrar','Registrar y revisar la asistencia'),
    ('asistencia.justificar','Solicitar una justificación de asistencia'),
    ('asistencia.resolver','Resolver justificaciones de asistencia');

INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permisos p
WHERE (r.codigo = 'admin' AND p.codigo LIKE 'asistencia.%')
   OR (r.codigo = 'docente' AND p.codigo IN ('asistencia.registrar','asistencia.justificar'))
   OR (r.codigo IN ('alumno','apoderado') AND p.codigo = 'asistencia.justificar');

COMMIT;

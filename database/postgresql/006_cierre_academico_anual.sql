BEGIN;
SET LOCAL search_path = excelencia_seruna, public;

CREATE TABLE reglas_evaluacion (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    grado_id bigint NOT NULL REFERENCES grados,
    version integer NOT NULL CHECK (version > 0),
    referencia_normativa text NOT NULL CHECK (btrim(referencia_normativa) <> ''),
    criterios jsonb NOT NULL CHECK (jsonb_typeof(criterios) = 'object' AND criterios <> '{}'),
    evidencia_id bigint REFERENCES archivos,
    aprobado_por bigint REFERENCES usuarios,
    aprobado_en timestamptz,
    CHECK ((aprobado_por IS NULL) = (aprobado_en IS NULL)),
    UNIQUE (anio_id, grado_id, version),
    UNIQUE (id, anio_id, grado_id)
);

CREATE FUNCTION proteger_regla_evaluacion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.aprobado_en IS NOT NULL THEN
        RAISE EXCEPTION 'Registre una nueva versión de la regla de evaluación';
    END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER proteger_regla_evaluacion BEFORE UPDATE OR DELETE ON reglas_evaluacion
FOR EACH ROW EXECUTE FUNCTION proteger_regla_evaluacion();

CREATE TABLE cierres_anuales (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula_id bigint NOT NULL,
    anio_id bigint NOT NULL,
    grado_id bigint NOT NULL,
    seccion_id bigint NOT NULL,
    plan_id bigint NOT NULL,
    regla_id bigint NOT NULL,
    version integer NOT NULL CHECK (version > 0),
    etapa text NOT NULL CHECK (etapa IN ('ordinario','rectificacion','recuperacion')),
    anterior_id bigint,
    fecha_corte date NOT NULL,
    estado text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','aprobado')),
    situacion text CHECK (situacion IN ('promovido','recuperacion','permanencia')),
    sustento text,
    motivo_revision text,
    evidencia_id bigint REFERENCES archivos,
    registrado_por bigint NOT NULL REFERENCES usuarios,
    creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    aprobado_por bigint REFERENCES usuarios,
    aprobado_en timestamptz,
    FOREIGN KEY (matricula_id, anio_id, grado_id) REFERENCES matriculas (id, anio_id, grado_id),
    FOREIGN KEY (seccion_id, anio_id, grado_id) REFERENCES secciones (id, anio_id, grado_id),
    FOREIGN KEY (plan_id, anio_id, grado_id) REFERENCES planes_estudio (id, anio_id, grado_id),
    FOREIGN KEY (regla_id, anio_id, grado_id) REFERENCES reglas_evaluacion (id, anio_id, grado_id),
    UNIQUE (id, matricula_id),
    FOREIGN KEY (anterior_id, matricula_id) REFERENCES cierres_anuales (id, matricula_id),
    UNIQUE (matricula_id, version),
    UNIQUE (id, plan_id),
    CHECK ((version = 1) = (etapa = 'ordinario')),
    CHECK ((etapa = 'ordinario' AND anterior_id IS NULL)
        OR (etapa <> 'ordinario' AND anterior_id IS NOT NULL
            AND motivo_revision IS NOT NULL AND btrim(motivo_revision) <> '')),
    CHECK ((estado = 'borrador' AND aprobado_por IS NULL AND aprobado_en IS NULL)
        OR (estado = 'aprobado' AND aprobado_por IS NOT NULL AND aprobado_en IS NOT NULL
            AND aprobado_en >= creado_en AND situacion IS NOT NULL
            AND sustento IS NOT NULL AND btrim(sustento) <> ''))
);

CREATE TABLE resultados_anuales_competencia (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cierre_anual_id bigint NOT NULL,
    plan_id bigint NOT NULL,
    competencia_id bigint NOT NULL,
    nivel_logro text NOT NULL CHECK (nivel_logro IN ('C','B','A','AD')),
    conclusion text,
    requiere_recuperacion boolean NOT NULL DEFAULT false,
    calificacion_id bigint REFERENCES calificaciones_competencia,
    resultado_anterior_id bigint REFERENCES resultados_anuales_competencia,
    recuperacion_id bigint,
    FOREIGN KEY (cierre_anual_id, plan_id) REFERENCES cierres_anuales (id, plan_id),
    FOREIGN KEY (plan_id, competencia_id) REFERENCES plan_competencias,
    UNIQUE (cierre_anual_id, competencia_id),
    CHECK (num_nonnulls(calificacion_id, resultado_anterior_id, recuperacion_id) = 1)
);

CREATE TABLE evaluaciones_recuperacion (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    resultado_origen_id bigint NOT NULL REFERENCES resultados_anuales_competencia,
    intento integer NOT NULL CHECK (intento > 0),
    tipo text NOT NULL CHECK (tipo IN ('recuperacion','subsanacion')),
    fecha date NOT NULL,
    nivel_logro text NOT NULL CHECK (nivel_logro IN ('C','B','A','AD')),
    conclusion text,
    evidencia_id bigint REFERENCES archivos,
    registrado_por bigint NOT NULL REFERENCES usuarios,
    registrado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    estado text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','aprobada')),
    aprobado_por bigint REFERENCES usuarios,
    aprobado_en timestamptz,
    UNIQUE (resultado_origen_id, intento),
    CHECK ((estado = 'borrador' AND aprobado_por IS NULL AND aprobado_en IS NULL)
        OR (estado = 'aprobada' AND aprobado_por IS NOT NULL AND aprobado_en >= registrado_en
            AND aprobado_en IS NOT NULL))
);

ALTER TABLE resultados_anuales_competencia ADD FOREIGN KEY (recuperacion_id) REFERENCES evaluaciones_recuperacion;

CREATE VIEW ultimos_logros_publicados AS
SELECT DISTINCT ON (c.matricula_id, c.competencia_id)
       c.matricula_id, c.competencia_id, c.id AS calificacion_id,
       b.numero AS bimestre, c.nivel_logro, c.conclusion
FROM calificaciones_competencia c JOIN cierres_evaluacion x ON x.id = c.cierre_id
JOIN bimestres b ON b.id = c.bimestre_id
WHERE c.estado = 'evaluada' AND x.estado = 'publicado'
ORDER BY c.matricula_id, c.competencia_id, b.numero DESC;

CREATE FUNCTION controlar_cierre_anual() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    previo cierres_anuales;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.estado = 'aprobado' THEN RAISE EXCEPTION 'El cierre aprobado debe conservarse'; END IF;
        RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
        IF OLD.estado = 'aprobado' OR
           (to_jsonb(NEW) - ARRAY['estado','situacion','sustento','evidencia_id','aprobado_por','aprobado_en'])
           IS DISTINCT FROM
           (to_jsonb(OLD) - ARRAY['estado','situacion','sustento','evidencia_id','aprobado_por','aprobado_en']) THEN
            RAISE EXCEPTION 'El cierre aprobado o su contexto no se pueden modificar';
        END IF;
        IF NEW.estado <> 'aprobado' THEN RETURN NEW; END IF;
    ELSIF NEW.estado <> 'borrador' THEN
        RAISE EXCEPTION 'Registre primero un cierre en borrador';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM reglas_evaluacion WHERE id = NEW.regla_id AND aprobado_en <= clock_timestamp()) THEN
        RAISE EXCEPTION 'Se requiere una regla de evaluación aprobada';
    END IF;
    IF NEW.anterior_id IS NOT NULL THEN
        SELECT * INTO STRICT previo FROM cierres_anuales WHERE id = NEW.anterior_id;
        IF previo.estado <> 'aprobado' OR previo.version <> NEW.version - 1
           OR previo.fecha_corte <> NEW.fecha_corte OR previo.seccion_id <> NEW.seccion_id
           OR (NEW.etapa = 'rectificacion' AND previo.etapa = 'recuperacion')
           OR (NEW.etapa = 'recuperacion' AND previo.plan_id <> NEW.plan_id) THEN
            RAISE EXCEPTION 'La revisión requiere el cierre aprobado anterior de la misma trayectoria';
        END IF;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM matricula_secciones ms JOIN matriculas m ON m.id = ms.matricula_id
        JOIN seccion_planes_estudio sp ON sp.seccion_id = ms.seccion_id
        WHERE m.id = NEW.matricula_id AND m.confirmada_en IS NOT NULL AND m.estado <> 'anulada'
          AND ms.seccion_id = NEW.seccion_id AND sp.plan_id = NEW.plan_id
          AND ms.vigencia @> NEW.fecha_corte AND sp.vigencia @> NEW.fecha_corte
    ) OR NEW.fecha_corte IS DISTINCT FROM (
        SELECT fin FROM bimestres WHERE anio_id = NEW.anio_id AND numero = 4
    ) OR (SELECT count(*) FROM bimestres WHERE anio_id = NEW.anio_id) <> 4 THEN
        RAISE EXCEPTION 'Configure los cuatro bimestres, la sección y el plan al cierre del cuarto bimestre';
    END IF;
    IF NEW.estado = 'aprobado' THEN
        IF EXISTS (
            SELECT 1 FROM bimestres b
            WHERE b.anio_id = NEW.anio_id AND EXISTS (
                SELECT 1 FROM matricula_secciones ms WHERE ms.matricula_id = NEW.matricula_id
                    AND ms.vigencia && daterange(b.inicio, b.fin, '[]')
            ) AND NOT EXISTS (
                SELECT 1 FROM calificaciones_competencia c JOIN cierres_evaluacion x ON x.id = c.cierre_id
                WHERE c.matricula_id = NEW.matricula_id AND c.bimestre_id = b.id AND x.estado = 'publicado'
            )
        ) THEN
            RAISE EXCEPTION 'Hay bimestres cursados sin resultados publicados';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM plan_competencias WHERE plan_id = NEW.plan_id)
           OR EXISTS (
               SELECT 1 FROM plan_competencias pc WHERE pc.plan_id = NEW.plan_id AND NOT EXISTS (
                   SELECT 1 FROM resultados_anuales_competencia r
                   WHERE r.cierre_anual_id = NEW.id AND r.competencia_id = pc.competencia_id
               )
           ) THEN
            RAISE EXCEPTION 'Faltan resultados anuales del plan de estudios';
        END IF;
        IF NEW.situacion = 'recuperacion' AND NOT EXISTS (
            SELECT 1 FROM resultados_anuales_competencia
            WHERE cierre_anual_id = NEW.id AND requiere_recuperacion
        ) THEN
            RAISE EXCEPTION 'Identifique las competencias pendientes de recuperación';
        END IF;
        IF NEW.etapa = 'recuperacion' AND NOT EXISTS (
            SELECT 1 FROM resultados_anuales_competencia
            WHERE cierre_anual_id = NEW.id AND recuperacion_id IS NOT NULL
        ) THEN
            RAISE EXCEPTION 'Vincule al menos una evaluación de recuperación aprobada';
        END IF;
        IF NEW.etapa = 'recuperacion' AND EXISTS (
            SELECT 1 FROM resultados_anuales_competencia nuevo
            JOIN resultados_anuales_competencia original
              ON original.cierre_anual_id = NEW.anterior_id AND original.competencia_id = nuevo.competencia_id
            WHERE nuevo.cierre_anual_id = NEW.id AND nuevo.resultado_anterior_id IS NOT NULL
              AND original.requiere_recuperacion AND NOT nuevo.requiere_recuperacion
        ) THEN
            RAISE EXCEPTION 'Una competencia pendiente requiere una evaluación aprobada para quedar resuelta';
        END IF;
        IF NEW.etapa <> 'recuperacion' AND EXISTS (
            SELECT 1 FROM resultados_anuales_competencia r
            LEFT JOIN ultimos_logros_publicados u ON u.matricula_id = NEW.matricula_id AND u.competencia_id = r.competencia_id
            WHERE r.cierre_anual_id = NEW.id
              AND (r.calificacion_id, r.nivel_logro, r.conclusion)
                  IS DISTINCT FROM (u.calificacion_id, u.nivel_logro, u.conclusion)
        ) THEN
            RAISE EXCEPTION 'Actualice el borrador según los últimos logros publicados';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_cierre_anual BEFORE INSERT OR UPDATE OR DELETE ON cierres_anuales
FOR EACH ROW EXECUTE FUNCTION controlar_cierre_anual();

CREATE FUNCTION controlar_resultado_anual() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    cierre cierres_anuales;
    origen record;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION 'Reemplace el resultado mientras el cierre esté en borrador';
    END IF;
    UPDATE cierres_anuales SET estado = estado
    WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.cierre_anual_id ELSE NEW.cierre_anual_id END
    RETURNING * INTO STRICT cierre;
    IF cierre.estado <> 'borrador' THEN RAISE EXCEPTION 'El cierre aprobado es inmutable'; END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;

    IF cierre.etapa <> 'recuperacion' THEN
        SELECT nivel_logro, conclusion INTO origen FROM ultimos_logros_publicados
        WHERE matricula_id = cierre.matricula_id AND competencia_id = NEW.competencia_id
          AND calificacion_id = NEW.calificacion_id;
    ELSIF NEW.recuperacion_id IS NOT NULL THEN
        SELECT e.nivel_logro, e.conclusion INTO origen
        FROM evaluaciones_recuperacion e JOIN resultados_anuales_competencia r ON r.id = e.resultado_origen_id
        WHERE e.id = NEW.recuperacion_id AND e.estado = 'aprobada'
          AND r.cierre_anual_id = cierre.anterior_id AND r.competencia_id = NEW.competencia_id;
    ELSE
        SELECT nivel_logro, conclusion INTO origen FROM resultados_anuales_competencia
        WHERE id = NEW.resultado_anterior_id AND cierre_anual_id = cierre.anterior_id
          AND competencia_id = NEW.competencia_id;
    END IF;
    IF NOT FOUND THEN RAISE EXCEPTION 'La fuente del resultado anual no coincide con el cierre'; END IF;
    NEW.nivel_logro := origen.nivel_logro;
    NEW.conclusion := origen.conclusion;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_resultado_anual BEFORE INSERT OR UPDATE OR DELETE ON resultados_anuales_competencia
FOR EACH ROW EXECUTE FUNCTION controlar_resultado_anual();

CREATE FUNCTION controlar_evaluacion_recuperacion() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'El historial de recuperación debe conservarse';
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF OLD.estado <> 'borrador' OR (NEW.estado = 'aprobada' AND
           (to_jsonb(NEW) - ARRAY['estado','aprobado_por','aprobado_en'])
           IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['estado','aprobado_por','aprobado_en'])) THEN
            RAISE EXCEPTION 'Apruebe el borrador sin modificar su contenido';
        END IF;
    ELSIF NEW.estado <> 'borrador' THEN
        RAISE EXCEPTION 'Registre la evaluación de recuperación primero como borrador';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM resultados_anuales_competencia r JOIN cierres_anuales c ON c.id = r.cierre_anual_id
        WHERE r.id = NEW.resultado_origen_id AND r.requiere_recuperacion AND c.estado = 'aprobado'
          AND NEW.fecha >= c.fecha_corte
    ) THEN
        RAISE EXCEPTION 'La competencia debe estar pendiente en un cierre aprobado';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_evaluacion_recuperacion BEFORE INSERT OR UPDATE OR DELETE ON evaluaciones_recuperacion
FOR EACH ROW EXECUTE FUNCTION controlar_evaluacion_recuperacion();

CREATE VIEW situaciones_finales AS
SELECT DISTINCT ON (matricula_id) id AS cierre_anual_id, matricula_id, anio_id, grado_id, seccion_id,
       version, etapa, situacion, regla_id, fecha_corte, aprobado_por, aprobado_en
FROM cierres_anuales WHERE estado = 'aprobado'
ORDER BY matricula_id, version DESC;

CREATE TABLE publicaciones_merito (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    grado_id bigint NOT NULL REFERENCES grados,
    regla_id bigint NOT NULL,
    alcance text NOT NULL CHECK (alcance IN ('grado','secundaria_completa')),
    version integer NOT NULL CHECK (version > 0),
    archivo_siagie_id bigint NOT NULL REFERENCES archivos,
    referencia_siagie text NOT NULL CHECK (btrim(referencia_siagie) <> ''),
    registrado_por bigint NOT NULL REFERENCES usuarios,
    registrado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    publicado_por bigint REFERENCES usuarios,
    publicado_en timestamptz,
    FOREIGN KEY (regla_id, anio_id, grado_id) REFERENCES reglas_evaluacion (id, anio_id, grado_id),
    UNIQUE (anio_id, grado_id, alcance, version),
    CHECK ((publicado_por IS NULL) = (publicado_en IS NULL)),
    CHECK (publicado_en >= registrado_en)
);

CREATE TABLE orden_merito (
    publicacion_id bigint NOT NULL REFERENCES publicaciones_merito,
    matricula_id bigint NOT NULL,
    cierre_anual_id bigint NOT NULL,
    puesto integer NOT NULL CHECK (puesto > 0),
    calificativo numeric(6,3) NOT NULL CHECK (calificativo BETWEEN 2.5 AND 10),
    sustento_desempate text,
    PRIMARY KEY (publicacion_id, matricula_id),
    UNIQUE (publicacion_id, puesto),
    FOREIGN KEY (cierre_anual_id, matricula_id) REFERENCES cierres_anuales (id, matricula_id)
);

CREATE FUNCTION controlar_publicacion_merito() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    cantidad integer;
    ultimo integer;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.publicado_en IS NOT NULL THEN RAISE EXCEPTION 'La publicación de mérito debe conservarse'; END IF;
        RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
        IF OLD.publicado_en IS NOT NULL OR
           (to_jsonb(NEW) - ARRAY['publicado_en','publicado_por'])
           IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['publicado_en','publicado_por']) THEN
            RAISE EXCEPTION 'Cree una nueva versión de la publicación de mérito';
        END IF;
    ELSIF NEW.publicado_en IS NOT NULL THEN
        RAISE EXCEPTION 'Registre el listado antes de publicarlo';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM grados g JOIN niveles n ON n.id = g.nivel_id
        JOIN reglas_evaluacion r ON r.id = NEW.regla_id
        WHERE g.id = NEW.grado_id AND n.codigo = 'secundaria'
          AND (NEW.alcance = 'grado' OR g.numero = 5)
          AND r.aprobado_en <= clock_timestamp()
    ) THEN
        RAISE EXCEPTION 'El mérito requiere Secundaria y una regla aprobada; el alcance completo usa quinto grado';
    END IF;
    IF NEW.publicado_en IS NOT NULL THEN
        SELECT count(*), max(puesto) INTO cantidad, ultimo FROM orden_merito WHERE publicacion_id = NEW.id;
        IF cantidad = 0 OR cantidad <> ultimo THEN
            RAISE EXCEPTION 'El listado debe contener puestos consecutivos desde el primero';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_publicacion_merito BEFORE INSERT OR UPDATE OR DELETE ON publicaciones_merito
FOR EACH ROW EXECUTE FUNCTION controlar_publicacion_merito();

CREATE FUNCTION controlar_puesto_merito() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    publicacion publicaciones_merito;
BEGIN
    IF TG_OP = 'UPDATE' THEN RAISE EXCEPTION 'Reemplace el puesto mientras el listado esté en borrador'; END IF;
    UPDATE publicaciones_merito SET version = version
    WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.publicacion_id ELSE NEW.publicacion_id END
    RETURNING * INTO STRICT publicacion;
    IF publicacion.publicado_en IS NOT NULL THEN RAISE EXCEPTION 'El listado publicado es inmutable'; END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    IF NOT EXISTS (
        SELECT 1 FROM cierres_anuales c WHERE c.id = NEW.cierre_anual_id AND c.matricula_id = NEW.matricula_id
          AND c.anio_id = publicacion.anio_id AND c.grado_id = publicacion.grado_id
          AND c.estado = 'aprobado' AND c.etapa <> 'recuperacion'
    ) THEN
        RAISE EXCEPTION 'El puesto debe apuntar a un cierre lectivo aprobado del mismo año y grado';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_puesto_merito BEFORE INSERT OR UPDATE OR DELETE ON orden_merito
FOR EACH ROW EXECUTE FUNCTION controlar_puesto_merito();

CREATE VIEW orden_merito_publicado AS
WITH vigentes AS (
    SELECT DISTINCT ON (anio_id, grado_id, alcance) *
    FROM publicaciones_merito WHERE publicado_en IS NOT NULL
    ORDER BY anio_id, grado_id, alcance, version DESC
)
SELECT p.anio_id, p.grado_id, p.alcance, p.version, p.publicado_en, p.referencia_siagie,
       o.publicacion_id, o.matricula_id, o.cierre_anual_id, o.puesto, o.calificativo
FROM vigentes p JOIN orden_merito o ON o.publicacion_id = p.id;

CREATE FUNCTION auditar_cierre_academico() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF TG_TABLE_NAME = 'publicaciones_merito' THEN
        INSERT INTO bitacora (actor_id,accion,entidad,registro_id,resultado)
        VALUES (NEW.publicado_por,'publicar',TG_TABLE_NAME,NEW.id::text,'ok');
    ELSE
        INSERT INTO bitacora (actor_id,accion,entidad,registro_id,resultado)
        VALUES (NEW.aprobado_por,'aprobar',TG_TABLE_NAME,NEW.id::text,'ok');
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER auditar_cierre_anual AFTER UPDATE ON cierres_anuales
FOR EACH ROW WHEN (OLD.estado <> NEW.estado) EXECUTE FUNCTION auditar_cierre_academico();
CREATE TRIGGER auditar_recuperacion AFTER UPDATE ON evaluaciones_recuperacion
FOR EACH ROW WHEN (OLD.estado <> NEW.estado) EXECUTE FUNCTION auditar_cierre_academico();
CREATE TRIGGER auditar_merito AFTER UPDATE ON publicaciones_merito
FOR EACH ROW WHEN (OLD.publicado_en IS DISTINCT FROM NEW.publicado_en) EXECUTE FUNCTION auditar_cierre_academico();

INSERT INTO permisos (codigo, descripcion) VALUES
    ('academico.configurar_cierre_anual','Versionar reglas de evaluación anual'),
    ('academico.cerrar_anio','Registrar y aprobar situaciones finales'),
    ('academico.recuperacion','Gestionar evaluaciones de recuperación y subsanación'),
    ('academico.publicar_merito','Conciliar y publicar el listado oficial de SIAGIE');

INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permisos p
WHERE r.codigo = 'admin' AND p.codigo IN (
    'academico.configurar_cierre_anual','academico.cerrar_anio','academico.recuperacion','academico.publicar_merito'
);

COMMIT;

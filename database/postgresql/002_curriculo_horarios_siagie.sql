BEGIN;
SET LOCAL search_path = excelencia_seruna, public;

CREATE TABLE areas_curriculares (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo text NOT NULL UNIQUE,
    nombre text NOT NULL
);

CREATE TABLE competencias (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    area_id bigint REFERENCES areas_curriculares,
    codigo text NOT NULL,
    nombre text NOT NULL,
    version integer NOT NULL DEFAULT 1 CHECK (version > 0),
    reportable_siagie boolean NOT NULL DEFAULT true,
    UNIQUE (codigo, version)
);

CREATE TABLE capacidades (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    competencia_id bigint NOT NULL REFERENCES competencias,
    codigo text NOT NULL,
    nombre text NOT NULL,
    UNIQUE (competencia_id, codigo)
);

CREATE TABLE asignaturas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    area_id bigint REFERENCES areas_curriculares,
    codigo text NOT NULL UNIQUE,
    nombre text NOT NULL,
    es_taller boolean NOT NULL DEFAULT false
);

CREATE TABLE planes_estudio (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    grado_id bigint NOT NULL REFERENCES grados,
    version integer NOT NULL CHECK (version > 0),
    publicado_en timestamptz,
    UNIQUE (anio_id, grado_id, version),
    UNIQUE (id, anio_id, grado_id)
);

CREATE TABLE plan_asignaturas (
    plan_id bigint NOT NULL REFERENCES planes_estudio,
    asignatura_id bigint NOT NULL REFERENCES asignaturas,
    PRIMARY KEY (plan_id, asignatura_id)
);

CREATE TABLE plan_competencias (
    plan_id bigint NOT NULL REFERENCES planes_estudio,
    competencia_id bigint NOT NULL REFERENCES competencias,
    PRIMARY KEY (plan_id, competencia_id)
);

CREATE TABLE asignatura_competencias (
    plan_id bigint NOT NULL,
    asignatura_id bigint NOT NULL,
    competencia_id bigint NOT NULL,
    PRIMARY KEY (plan_id, asignatura_id, competencia_id),
    FOREIGN KEY (plan_id, asignatura_id) REFERENCES plan_asignaturas,
    FOREIGN KEY (plan_id, competencia_id) REFERENCES plan_competencias
);

CREATE TABLE seccion_planes_estudio (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    seccion_id bigint NOT NULL,
    plan_id bigint NOT NULL,
    anio_id bigint NOT NULL,
    grado_id bigint NOT NULL,
    vigencia daterange NOT NULL CHECK (NOT isempty(vigencia) AND NOT lower_inf(vigencia) AND NOT upper_inf(vigencia)),
    FOREIGN KEY (seccion_id, anio_id, grado_id) REFERENCES secciones (id, anio_id, grado_id),
    FOREIGN KEY (plan_id, anio_id, grado_id) REFERENCES planes_estudio (id, anio_id, grado_id),
    UNIQUE (id, plan_id, seccion_id),
    EXCLUDE USING gist (seccion_id WITH =, vigencia WITH &&)
);

CREATE FUNCTION validar_plan_seccion() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM planes_estudio p JOIN anios_academicos a ON a.id = p.anio_id
        WHERE p.id = NEW.plan_id AND p.publicado_en IS NOT NULL
          AND daterange(a.inicio, a.fin, '[]') @> NEW.vigencia
    ) THEN
        RAISE EXCEPTION 'Se requiere un plan publicado y una vigencia dentro del año escolar';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_plan_seccion BEFORE INSERT OR UPDATE ON seccion_planes_estudio
FOR EACH ROW EXECUTE FUNCTION validar_plan_seccion();

CREATE TABLE cursos_seccion (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    seccion_plan_id bigint NOT NULL,
    plan_id bigint NOT NULL,
    seccion_id bigint NOT NULL,
    asignatura_id bigint NOT NULL,
    activo boolean NOT NULL DEFAULT true,
    FOREIGN KEY (seccion_plan_id, plan_id, seccion_id) REFERENCES seccion_planes_estudio (id, plan_id, seccion_id),
    FOREIGN KEY (plan_id, asignatura_id) REFERENCES plan_asignaturas,
    UNIQUE (seccion_plan_id, asignatura_id),
    UNIQUE (id, seccion_id)
);

CREATE TABLE asignaciones_docentes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    curso_id bigint NOT NULL REFERENCES cursos_seccion,
    docente_id bigint NOT NULL REFERENCES docentes,
    funcion text NOT NULL CHECK (funcion IN ('titular','reemplazo','apoyo')),
    vigencia daterange NOT NULL CHECK (NOT isempty(vigencia) AND NOT lower_inf(vigencia) AND NOT upper_inf(vigencia)),
    UNIQUE (id, curso_id, docente_id),
    EXCLUDE USING gist (curso_id WITH =, docente_id WITH =, vigencia WITH &&)
);

CREATE TABLE aulas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo text NOT NULL UNIQUE,
    nombre text NOT NULL,
    capacidad integer CHECK (capacidad > 0),
    activa boolean NOT NULL DEFAULT true
);

CREATE TABLE bloques_horario (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    curso_id bigint NOT NULL,
    asignacion_id bigint NOT NULL,
    seccion_id bigint NOT NULL,
    docente_id bigint NOT NULL,
    aula_id bigint REFERENCES aulas,
    dia_iso smallint NOT NULL CHECK (dia_iso BETWEEN 1 AND 7),
    hora_inicio time NOT NULL,
    hora_fin time NOT NULL,
    vigencia daterange NOT NULL CHECK (NOT isempty(vigencia) AND NOT lower_inf(vigencia) AND NOT upper_inf(vigencia)),
    franja int4range GENERATED ALWAYS AS (
        int4range(extract(epoch FROM hora_inicio)::int, extract(epoch FROM hora_fin)::int, '[)')
    ) STORED,
    CHECK (hora_inicio < hora_fin AND extract(second FROM hora_inicio) = 0 AND extract(second FROM hora_fin) = 0),
    FOREIGN KEY (curso_id, seccion_id) REFERENCES cursos_seccion (id, seccion_id),
    FOREIGN KEY (asignacion_id, curso_id, docente_id) REFERENCES asignaciones_docentes (id, curso_id, docente_id),
    UNIQUE (id, curso_id),
    EXCLUDE USING gist (seccion_id WITH =, dia_iso WITH =, vigencia WITH &&, franja WITH &&),
    EXCLUDE USING gist (docente_id WITH =, dia_iso WITH =, vigencia WITH &&, franja WITH &&),
    EXCLUDE USING gist (aula_id WITH =, dia_iso WITH =, vigencia WITH &&, franja WITH &&)
);

CREATE TABLE sesiones_clase (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    curso_id bigint NOT NULL,
    seccion_id bigint NOT NULL,
    bloque_id bigint,
    asignacion_id bigint NOT NULL,
    docente_id bigint NOT NULL,
    aula_id bigint REFERENCES aulas,
    fecha date NOT NULL,
    hora_inicio time NOT NULL,
    hora_fin time NOT NULL,
    estado text NOT NULL DEFAULT 'programada' CHECK (estado IN ('programada','realizada','cancelada')),
    franja tsrange GENERATED ALWAYS AS (tsrange(fecha + hora_inicio, fecha + hora_fin, '[)')) STORED,
    CHECK (hora_inicio < hora_fin),
    FOREIGN KEY (curso_id, seccion_id) REFERENCES cursos_seccion (id, seccion_id),
    FOREIGN KEY (bloque_id, curso_id) REFERENCES bloques_horario (id, curso_id),
    FOREIGN KEY (asignacion_id, curso_id, docente_id) REFERENCES asignaciones_docentes (id, curso_id, docente_id),
    EXCLUDE USING gist (seccion_id WITH =, franja WITH &&) WHERE (estado <> 'cancelada'),
    EXCLUDE USING gist (docente_id WITH =, franja WITH &&) WHERE (estado <> 'cancelada'),
    EXCLUDE USING gist (aula_id WITH =, franja WITH &&) WHERE (estado <> 'cancelada')
);

CREATE FUNCTION validar_vigencia_horario() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    periodo daterange;
BEGIN
    IF TG_TABLE_NAME = 'asignaciones_docentes' THEN
        periodo := NEW.vigencia;
    ELSIF TG_TABLE_NAME = 'bloques_horario' THEN
        periodo := NEW.vigencia;
    ELSE
        periodo := daterange(NEW.fecha, NEW.fecha, '[]');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM cursos_seccion c JOIN seccion_planes_estudio s ON s.id = c.seccion_plan_id
        WHERE c.id = NEW.curso_id AND s.vigencia @> periodo
    ) THEN
        RAISE EXCEPTION 'La fecha o vigencia debe quedar dentro del plan de la sección';
    END IF;

    IF TG_TABLE_NAME <> 'asignaciones_docentes' THEN
        IF NOT EXISTS (
            SELECT 1 FROM asignaciones_docentes a WHERE a.id = NEW.asignacion_id AND a.vigencia @> periodo
        ) THEN
            RAISE EXCEPTION 'La fecha o vigencia debe quedar dentro de la asignación docente';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_asignacion BEFORE INSERT OR UPDATE ON asignaciones_docentes
FOR EACH ROW EXECUTE FUNCTION validar_vigencia_horario();
CREATE TRIGGER controlar_bloque BEFORE INSERT OR UPDATE ON bloques_horario
FOR EACH ROW EXECUTE FUNCTION validar_vigencia_horario();
CREATE TRIGGER controlar_sesion BEFORE INSERT OR UPDATE ON sesiones_clase
FOR EACH ROW EXECUTE FUNCTION validar_vigencia_horario();

CREATE VIEW horarios_seccion AS
SELECT h.id, s.anio_id, s.grado_id, h.seccion_id, h.curso_id,
       a.nombre AS asignatura, h.docente_id, p.nombres || ' ' || p.apellidos AS docente,
       au.nombre AS aula, h.dia_iso, h.hora_inicio, h.hora_fin, h.vigencia
FROM bloques_horario h
JOIN cursos_seccion c ON c.id = h.curso_id
JOIN secciones s ON s.id = h.seccion_id
JOIN asignaturas a ON a.id = c.asignatura_id
JOIN docentes d ON d.id = h.docente_id
JOIN personas p ON p.id = d.persona_id
LEFT JOIN aulas au ON au.id = h.aula_id;

-- Clave candidata para impedir que un cierre tome un bimestre de otro año.
ALTER TABLE bimestres ADD UNIQUE (id, anio_id);

CREATE TABLE cierres_evaluacion (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    seccion_id bigint NOT NULL,
    bimestre_id bigint NOT NULL,
    anio_id bigint NOT NULL,
    grado_id bigint NOT NULL,
    estado text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','cerrado','publicado')),
    cerrado_en timestamptz,
    publicado_en timestamptz,
    responsable_id bigint NOT NULL REFERENCES usuarios,
    FOREIGN KEY (bimestre_id, anio_id) REFERENCES bimestres (id, anio_id),
    FOREIGN KEY (seccion_id, anio_id, grado_id) REFERENCES secciones (id, anio_id, grado_id),
    CHECK ((estado = 'borrador') = (cerrado_en IS NULL)),
    CHECK ((estado = 'publicado') = (publicado_en IS NOT NULL)),
    CHECK (publicado_en >= cerrado_en),
    UNIQUE (seccion_id, bimestre_id),
    UNIQUE (id, bimestre_id, anio_id, grado_id)
);

CREATE TABLE calificaciones_competencia (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula_id bigint NOT NULL,
    bimestre_id bigint NOT NULL,
    competencia_id bigint NOT NULL,
    plan_id bigint NOT NULL,
    cierre_id bigint NOT NULL,
    anio_id bigint NOT NULL,
    grado_id bigint NOT NULL,
    estado text NOT NULL CHECK (estado IN ('pendiente','no_desarrollada','evaluada')),
    nivel_logro text CHECK (nivel_logro IN ('C','B','A','AD')),
    conclusion text,
    autor_id bigint NOT NULL REFERENCES usuarios,
    actualizado_en timestamptz NOT NULL DEFAULT now(),
    motivo_cambio text,
    FOREIGN KEY (matricula_id, anio_id, grado_id) REFERENCES matriculas (id, anio_id, grado_id),
    FOREIGN KEY (plan_id, anio_id, grado_id) REFERENCES planes_estudio (id, anio_id, grado_id),
    FOREIGN KEY (plan_id, competencia_id) REFERENCES plan_competencias,
    FOREIGN KEY (cierre_id, bimestre_id, anio_id, grado_id)
        REFERENCES cierres_evaluacion (id, bimestre_id, anio_id, grado_id),
    UNIQUE (matricula_id, bimestre_id, competencia_id),
    CHECK ((estado = 'evaluada') = (nivel_logro IS NOT NULL)),
    CHECK (estado = 'evaluada' OR conclusion IS NULL)
);

CREATE TABLE revisiones_calificacion (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    calificacion_id bigint NOT NULL REFERENCES calificaciones_competencia,
    anterior jsonb NOT NULL,
    nueva jsonb NOT NULL,
    autor_id bigint NOT NULL REFERENCES usuarios,
    motivo text NOT NULL,
    registrado_en timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX calificaciones_cierre_idx ON calificaciones_competencia (cierre_id);

CREATE FUNCTION validar_calificacion() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    cierre cierres_evaluacion;
    periodo daterange;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF (OLD.matricula_id, OLD.competencia_id, OLD.bimestre_id)
            IS DISTINCT FROM (NEW.matricula_id, NEW.competencia_id, NEW.bimestre_id) THEN
            RAISE EXCEPTION 'La identidad de la calificación no se puede cambiar';
        END IF;
        IF nullif(btrim(NEW.motivo_cambio), '') IS NULL THEN
            RAISE EXCEPTION 'Indique el motivo de la rectificación';
        END IF;
        PERFORM id FROM cierres_evaluacion WHERE id IN (OLD.cierre_id, NEW.cierre_id) ORDER BY id FOR UPDATE;
        IF EXISTS (SELECT 1 FROM cierres_evaluacion WHERE id = OLD.cierre_id AND estado <> 'borrador') THEN
            RAISE EXCEPTION 'Reabra el cierre antes de rectificar';
        END IF;
    END IF;
    SELECT * INTO STRICT cierre FROM cierres_evaluacion WHERE id = NEW.cierre_id FOR UPDATE;
    IF cierre.estado <> 'borrador' THEN
        RAISE EXCEPTION 'El cierre no admite cambios de notas';
    END IF;
    SELECT daterange(inicio, fin, '[]') INTO STRICT periodo FROM bimestres WHERE id = NEW.bimestre_id;
    IF NOT EXISTS (
        SELECT 1 FROM matricula_secciones m JOIN seccion_planes_estudio s ON s.seccion_id = m.seccion_id
        WHERE m.matricula_id = NEW.matricula_id AND m.seccion_id = cierre.seccion_id
          AND s.plan_id = NEW.plan_id AND NOT isempty(m.vigencia * s.vigencia * periodo)
    ) THEN
        RAISE EXCEPTION 'La matrícula y el plan no coinciden con la sección durante el bimestre';
    END IF;
    NEW.actualizado_en := now();
    RETURN NEW;
END;
$$;

CREATE FUNCTION registrar_revision_calificacion() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    INSERT INTO revisiones_calificacion (calificacion_id, anterior, nueva, autor_id, motivo)
    VALUES (NEW.id, to_jsonb(OLD), to_jsonb(NEW), NEW.autor_id, NEW.motivo_cambio);
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_calificacion BEFORE INSERT OR UPDATE ON calificaciones_competencia
FOR EACH ROW EXECUTE FUNCTION validar_calificacion();
CREATE TRIGGER auditar_calificacion AFTER UPDATE ON calificaciones_competencia
FOR EACH ROW EXECUTE FUNCTION registrar_revision_calificacion();
CREATE FUNCTION conservar_calificacion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Use una rectificación para conservar el historial de la calificación';
END;
$$;

CREATE TRIGGER conservar_calificacion BEFORE DELETE ON calificaciones_competencia
FOR EACH ROW EXECUTE FUNCTION conservar_calificacion();

CREATE FUNCTION validar_cierre_evaluacion() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.estado <> 'borrador' THEN
            RAISE EXCEPTION 'Un cierre debe empezar en borrador';
        END IF;
        RETURN NEW;
    END IF;
    IF (OLD.seccion_id, OLD.bimestre_id, OLD.anio_id, OLD.grado_id)
        IS DISTINCT FROM (NEW.seccion_id, NEW.bimestre_id, NEW.anio_id, NEW.grado_id) THEN
        RAISE EXCEPTION 'El contexto del cierre no se puede cambiar';
    END IF;
    IF NEW.estado = 'borrador' THEN
        IF OLD.estado <> 'borrador' THEN
            INSERT INTO bitacora (actor_id, accion, entidad, registro_id, resultado)
            VALUES (NEW.responsable_id, 'reapertura', 'cierres_evaluacion', NEW.id::text, 'ok');
        END IF;
    ELSIF NEW.estado <> OLD.estado THEN
        IF NEW.estado = 'publicado' AND OLD.estado <> 'cerrado' THEN
            RAISE EXCEPTION 'Cierre el bimestre antes de publicarlo';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM calificaciones_competencia WHERE cierre_id = NEW.id)
           OR EXISTS (
               SELECT 1 FROM calificaciones_competencia c
               JOIN grados g ON g.id = c.grado_id JOIN niveles n ON n.id = g.nivel_id
               WHERE c.cierre_id = NEW.id AND (
                   c.estado = 'pendiente'
                   OR ((c.nivel_logro = 'C' OR (c.nivel_logro = 'B' AND n.codigo = 'primaria'))
                       AND nullif(btrim(c.conclusion), '') IS NULL)
               )
           ) THEN
            RAISE EXCEPTION 'Hay notas pendientes o faltan conclusiones descriptivas obligatorias';
        END IF;
        IF EXISTS (
            SELECT 1
            FROM bimestres b
            JOIN matricula_secciones ms ON ms.seccion_id = NEW.seccion_id AND ms.vigencia @> b.fin
            WHERE b.id = NEW.bimestre_id AND (
                NOT EXISTS (
                    SELECT 1 FROM seccion_planes_estudio sp
                    JOIN plan_competencias pc ON pc.plan_id = sp.plan_id
                    WHERE sp.seccion_id = NEW.seccion_id AND sp.vigencia @> b.fin
                )
                OR EXISTS (
                    SELECT 1 FROM seccion_planes_estudio sp
                    JOIN plan_competencias pc ON pc.plan_id = sp.plan_id
                    WHERE sp.seccion_id = NEW.seccion_id AND sp.vigencia @> b.fin
                      AND NOT EXISTS (
                          SELECT 1 FROM calificaciones_competencia c
                          WHERE c.cierre_id = NEW.id AND c.matricula_id = ms.matricula_id
                            AND c.competencia_id = pc.competencia_id
                      )
                )
            )
        ) THEN
            RAISE EXCEPTION 'Faltan competencias del plan para la nómina al cierre del bimestre';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_cierre BEFORE INSERT OR UPDATE ON cierres_evaluacion
FOR EACH ROW EXECUTE FUNCTION validar_cierre_evaluacion();

CREATE TABLE plantillas_siagie (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    archivo_id bigint NOT NULL REFERENCES archivos,
    seccion_id bigint NOT NULL,
    bimestre_id bigint NOT NULL,
    anio_id bigint NOT NULL,
    grado_id bigint NOT NULL,
    version integer NOT NULL CHECK (version > 0),
    FOREIGN KEY (seccion_id, anio_id, grado_id) REFERENCES secciones (id, anio_id, grado_id),
    FOREIGN KEY (bimestre_id, anio_id) REFERENCES bimestres (id, anio_id),
    UNIQUE (seccion_id, bimestre_id, version),
    UNIQUE (id, seccion_id, bimestre_id)
);

CREATE TABLE mapeos_siagie (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    plantilla_id bigint NOT NULL REFERENCES plantillas_siagie,
    competencia_id bigint NOT NULL REFERENCES competencias,
    hoja text NOT NULL CHECK (char_length(hoja) BETWEEN 1 AND 31),
    codigo_excel text NOT NULL CHECK (codigo_excel ~ '^[0-9]+$'),
    columna_nl smallint NOT NULL CHECK (columna_nl BETWEEN 4 AND 16383 AND columna_nl % 2 = 0),
    columna_conclusion smallint NOT NULL CHECK (columna_conclusion = columna_nl + 1),
    UNIQUE (plantilla_id, competencia_id),
    UNIQUE (plantilla_id, hoja, codigo_excel),
    UNIQUE (plantilla_id, hoja, columna_nl)
);

CREATE TABLE exportaciones_siagie (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    plantilla_id bigint NOT NULL,
    seccion_id bigint NOT NULL,
    bimestre_id bigint NOT NULL,
    solicitado_por bigint NOT NULL REFERENCES usuarios,
    solicitado_en timestamptz NOT NULL DEFAULT now(),
    contenido jsonb NOT NULL,
    resultado_archivo_id bigint REFERENCES archivos,
    estado text NOT NULL DEFAULT 'preparada' CHECK (estado IN ('preparada','generada','aceptada','rechazada')),
    observacion text,
    FOREIGN KEY (plantilla_id, seccion_id, bimestre_id) REFERENCES plantillas_siagie (id, seccion_id, bimestre_id),
    CHECK (estado NOT IN ('generada','aceptada') OR resultado_archivo_id IS NOT NULL)
);

CREATE FUNCTION preparar_exportacion_siagie(p_plantilla_id bigint, p_usuario_id bigint)
RETURNS exportaciones_siagie
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    plantilla plantillas_siagie;
    cierre cierres_evaluacion;
    exportacion exportaciones_siagie;
    datos jsonb;
    huella text;
BEGIN
    SELECT * INTO STRICT plantilla FROM plantillas_siagie WHERE id = p_plantilla_id FOR UPDATE;
    SELECT * INTO STRICT cierre FROM cierres_evaluacion
    WHERE seccion_id = plantilla.seccion_id AND bimestre_id = plantilla.bimestre_id FOR UPDATE;
    IF cierre.estado <> 'publicado' THEN
        RAISE EXCEPTION 'Publique el bimestre antes de preparar el Excel SIAGIE';
    END IF;
    SELECT encode(sha256, 'hex') INTO STRICT huella FROM archivos WHERE id = plantilla.archivo_id;

    IF NOT EXISTS (SELECT 1 FROM mapeos_siagie WHERE plantilla_id = plantilla.id) OR EXISTS (
        SELECT 1
        FROM calificaciones_competencia c
        JOIN matriculas m ON m.id = c.matricula_id
        JOIN estudiantes e ON e.id = m.estudiante_id
        LEFT JOIN mapeos_siagie x ON x.plantilla_id = plantilla.id AND x.competencia_id = c.competencia_id
        LEFT JOIN competencias k ON k.id = c.competencia_id
        WHERE c.cierre_id = cierre.id
          AND ((x.id IS NOT NULL AND nullif(btrim(e.codigo_siagie), '') IS NULL)
            OR (x.id IS NULL AND k.reportable_siagie))
    ) THEN
        RAISE EXCEPTION 'Faltan códigos SIAGIE o mapeos de competencias del cierre';
    END IF;

    WITH mapeo AS (
        SELECT * FROM mapeos_siagie WHERE plantilla_id = plantilla.id
    ), notas AS (
        SELECT x.hoja, x.codigo_excel, e.codigo_siagie AS alumno, c.nivel_logro AS nl, c.conclusion
        FROM calificaciones_competencia c
        JOIN mapeo x ON x.competencia_id = c.competencia_id
        JOIN matriculas m ON m.id = c.matricula_id
        JOIN estudiantes e ON e.id = m.estudiante_id
        WHERE c.cierre_id = cierre.id
    )
    SELECT jsonb_build_object(
        'sha256', huella,
        'mapeos', (SELECT jsonb_agg(jsonb_build_object(
            'hoja', hoja, 'codigo', codigo_excel, 'nl', columna_nl, 'conclusion', columna_conclusion
        ) ORDER BY hoja, columna_nl) FROM mapeo),
        'notas', (SELECT coalesce(jsonb_agg(to_jsonb(notas) ORDER BY hoja, alumno, codigo_excel), '[]'::jsonb) FROM notas)
    ) INTO datos;

    INSERT INTO exportaciones_siagie (plantilla_id, seccion_id, bimestre_id, solicitado_por, contenido)
    VALUES (plantilla.id, plantilla.seccion_id, plantilla.bimestre_id, p_usuario_id, datos)
    RETURNING * INTO exportacion;
    RETURN exportacion;
END;
$$;

INSERT INTO permisos (codigo, descripcion) VALUES
    ('academico.configurar','Configurar currículo y horarios'),
    ('academico.calificar','Registrar notas en las asignaciones autorizadas'),
    ('academico.publicar','Cerrar y publicar evaluaciones'),
    ('academico.exportar_siagie','Preparar exportaciones SIAGIE');

INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permisos p
WHERE (r.codigo = 'admin' AND p.codigo LIKE 'academico.%')
   OR (r.codigo = 'docente' AND p.codigo = 'academico.calificar');

COMMIT;

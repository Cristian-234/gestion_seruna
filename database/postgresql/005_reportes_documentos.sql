BEGIN;
SET LOCAL search_path = excelencia_seruna, public;

CREATE TABLE tipos_reporte (
    codigo text PRIMARY KEY,
    nombre text NOT NULL,
    permiso text NOT NULL REFERENCES permisos (codigo)
);

CREATE TABLE plantillas_documento (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tipo text NOT NULL REFERENCES tipos_reporte,
    anio_id bigint NOT NULL REFERENCES anios_academicos,
    formato text NOT NULL CHECK (formato IN ('pdf','xlsx')),
    version integer NOT NULL CHECK (version > 0),
    nombre text NOT NULL CHECK (btrim(nombre) <> ''),
    archivo_id bigint REFERENCES archivos,
    configuracion jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(configuracion) = 'object'),
    creada_por bigint NOT NULL REFERENCES usuarios,
    creada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    publicada_en timestamptz,
    CHECK (publicada_en >= creada_en),
    UNIQUE (tipo, anio_id, formato, version),
    UNIQUE (id, tipo, anio_id, formato)
);

CREATE TABLE documentos_emitidos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    solicitud_uuid uuid NOT NULL UNIQUE,
    plantilla_id bigint NOT NULL,
    tipo text NOT NULL,
    anio_id bigint NOT NULL,
    formato text NOT NULL,
    parametros jsonb NOT NULL CHECK (jsonb_typeof(parametros) = 'object'),
    datos jsonb NOT NULL CHECK (jsonb_typeof(datos) = 'object'),
    solicitado_por bigint NOT NULL REFERENCES usuarios,
    solicitado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    estado text NOT NULL DEFAULT 'preparado' CHECK (estado IN ('preparado','emitido','fallido','anulado')),
    archivo_id bigint UNIQUE REFERENCES archivos,
    procesado_por bigint REFERENCES usuarios,
    procesado_en timestamptz,
    motivo_fallo text,
    anulado_por bigint REFERENCES usuarios,
    anulado_en timestamptz,
    motivo_anulacion text,
    FOREIGN KEY (plantilla_id, tipo, anio_id, formato) REFERENCES plantillas_documento (id, tipo, anio_id, formato),
    CHECK (procesado_en >= solicitado_en),
    CHECK (anulado_en >= procesado_en),
    CHECK (
        (estado = 'preparado' AND num_nonnulls(archivo_id, procesado_por, procesado_en, motivo_fallo) = 0)
        OR (estado IN ('emitido','anulado') AND num_nonnulls(archivo_id, procesado_por, procesado_en) = 3 AND motivo_fallo IS NULL)
        OR (estado = 'fallido' AND archivo_id IS NULL AND procesado_por IS NOT NULL AND procesado_en IS NOT NULL
            AND motivo_fallo IS NOT NULL AND btrim(motivo_fallo) <> '')
    ),
    CHECK (
        (estado <> 'anulado' AND num_nonnulls(anulado_por, anulado_en, motivo_anulacion) = 0)
        OR (estado = 'anulado' AND anulado_por IS NOT NULL AND anulado_en IS NOT NULL
            AND motivo_anulacion IS NOT NULL AND btrim(motivo_anulacion) <> '')
    )
);

CREATE INDEX documentos_emitidos_consulta_idx ON documentos_emitidos (anio_id, tipo, solicitado_en DESC);
CREATE INDEX documentos_emitidos_cola_idx ON documentos_emitidos (id) WHERE estado = 'preparado';

CREATE FUNCTION proteger_documento_reporte() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'El historial del documento debe conservarse';
    END IF;
    IF TG_TABLE_NAME = 'plantillas_documento' THEN
        IF OLD.publicada_en IS NOT NULL AND NEW IS DISTINCT FROM OLD THEN
            RAISE EXCEPTION 'Cree una versión nueva de la plantilla publicada';
        END IF;
        RETURN NEW;
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF NEW.estado <> 'preparado' THEN
            RAISE EXCEPTION 'Una solicitud de documento debe empezar como preparada';
        END IF;
        RETURN NEW;
    END IF;
    IF (to_jsonb(NEW) - ARRAY['estado','archivo_id','procesado_por','procesado_en','motivo_fallo',
                              'anulado_por','anulado_en','motivo_anulacion'])
        IS DISTINCT FROM
       (to_jsonb(OLD) - ARRAY['estado','archivo_id','procesado_por','procesado_en','motivo_fallo',
                              'anulado_por','anulado_en','motivo_anulacion']) THEN
        RAISE EXCEPTION 'Los datos de la solicitud son inmutables';
    END IF;
    IF NOT ((OLD.estado = 'preparado' AND NEW.estado IN ('emitido','fallido'))
        OR (OLD.estado = 'emitido' AND NEW.estado = 'anulado'
            AND (NEW.archivo_id, NEW.procesado_por, NEW.procesado_en) =
                (OLD.archivo_id, OLD.procesado_por, OLD.procesado_en))) THEN
        RAISE EXCEPTION 'Transición de documento no permitida';
    END IF;
    IF NEW.estado = 'emitido' AND NOT EXISTS (
        SELECT 1 FROM archivos a WHERE a.id = NEW.archivo_id
          AND a.bytes > 0
          AND a.tipo_mime = CASE NEW.formato WHEN 'pdf' THEN 'application/pdf'
              ELSE 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' END
    ) THEN
        RAISE EXCEPTION 'El archivo emitido debe coincidir con el formato de la plantilla';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER proteger_plantilla_publicada BEFORE UPDATE OR DELETE ON plantillas_documento
FOR EACH ROW EXECUTE FUNCTION proteger_documento_reporte();
CREATE TRIGGER proteger_documento_emitido BEFORE INSERT OR UPDATE OR DELETE ON documentos_emitidos
FOR EACH ROW EXECUTE FUNCTION proteger_documento_reporte();

CREATE VIEW reporte_nomina_matriculas AS
SELECT m.id AS matricula_id, m.anio_id, m.grado_id, m.estado, m.confirmada_en, m.tipo_ingreso,
       e.id AS estudiante_id, e.codigo, e.codigo_siagie,
       p.nombres, p.apellidos, n.nombre AS nivel, g.numero AS grado,
       s.id AS seccion_id, s.nombre AS seccion, ms.vigencia
FROM matriculas m
JOIN estudiantes e ON e.id = m.estudiante_id JOIN personas p ON p.id = e.persona_id
JOIN grados g ON g.id = m.grado_id JOIN niveles n ON n.id = g.nivel_id
LEFT JOIN matricula_secciones ms ON ms.matricula_id = m.id
LEFT JOIN secciones s ON s.id = ms.seccion_id;

CREATE VIEW reporte_notas_publicadas AS
SELECT c.matricula_id, c.anio_id, c.grado_id, x.seccion_id, c.bimestre_id, b.numero AS bimestre,
       e.codigo, e.codigo_siagie, p.nombres, p.apellidos, c.competencia_id,
       a.nombre AS area, k.nombre AS competencia, c.estado, c.nivel_logro, c.conclusion, x.publicado_en
FROM calificaciones_competencia c JOIN cierres_evaluacion x ON x.id = c.cierre_id AND x.estado = 'publicado'
JOIN bimestres b ON b.id = c.bimestre_id JOIN matriculas m ON m.id = c.matricula_id
JOIN estudiantes e ON e.id = m.estudiante_id JOIN personas p ON p.id = e.persona_id
JOIN competencias k ON k.id = c.competencia_id LEFT JOIN areas_curriculares a ON a.id = k.area_id;

CREATE FUNCTION reporte_cuotas_al_corte(p_anio bigint, p_corte date)
RETURNS TABLE (cuota_id bigint, matricula_id bigint, grado_id bigint, concepto text, vence_en date,
               importe numeric, ajustes numeric, abonado numeric, saldo numeric)
LANGUAGE sql STABLE STRICT SET search_path = excelencia_seruna, public AS $$
    WITH limite AS (
        SELECT (p_corte + 1)::timestamp AT TIME ZONE 'America/Lima' AS instante
    ), seleccion AS (
        SELECT q.* FROM cuotas q CROSS JOIN limite l WHERE q.anio_id = p_anio AND q.emitida_en < l.instante
    ), ajustes AS (
        SELECT j.cuota_id, sum(j.importe) AS total
        FROM ajustes_cuota j JOIN seleccion q ON q.id = j.cuota_id CROSS JOIN limite l
        WHERE j.registrado_en < l.instante GROUP BY j.cuota_id
    ), devoluciones_corte AS (
        SELECT d.aplicacion_id, sum(d.importe) AS total
        FROM devoluciones d JOIN aplicaciones_pago a ON a.id = d.aplicacion_id
        JOIN seleccion q ON q.id = a.cuota_id CROSS JOIN limite l
        WHERE d.devuelto_en < l.instante GROUP BY d.aplicacion_id
    ), pagos_corte AS (
        SELECT a.cuota_id, sum(a.importe - coalesce(d.total,0)) AS total
        FROM aplicaciones_pago a JOIN seleccion q ON q.id = a.cuota_id
        JOIN pagos p ON p.id = a.pago_id CROSS JOIN limite l
        LEFT JOIN devoluciones_corte d ON d.aplicacion_id = a.id
        WHERE p.pagado_en < l.instante AND NOT EXISTS (
            SELECT 1 FROM reversiones_pago r WHERE r.pago_id = p.id AND r.revertido_en < l.instante
        ) GROUP BY a.cuota_id
    )
    SELECT q.id, q.matricula_id, q.grado_id, q.concepto, q.vence_en,
           q.importe, coalesce(j.total,0), coalesce(a.total,0),
           q.importe + coalesce(j.total,0) - coalesce(a.total,0)
    FROM seleccion q LEFT JOIN ajustes j ON j.cuota_id = q.id LEFT JOIN pagos_corte a ON a.cuota_id = q.id;
$$;

CREATE FUNCTION indicadores_dashboard(p_anio bigint, p_desde date, p_hasta date, p_bimestre bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = excelencia_seruna, public AS $$
DECLARE
    resultado jsonb;
BEGIN
    IF p_desde IS NULL OR p_hasta IS NULL OR p_desde > p_hasta OR NOT isfinite(p_hasta)
       OR NOT isfinite(p_desde) OR NOT EXISTS (SELECT 1 FROM anios_academicos WHERE id = p_anio) THEN
        RAISE EXCEPTION 'Indique un año académico y un rango de fechas válido';
    END IF;
    IF p_bimestre IS NOT NULL AND NOT EXISTS (SELECT 1 FROM bimestres WHERE id = p_bimestre AND anio_id = p_anio) THEN
        RAISE EXCEPTION 'El bimestre no pertenece al año académico';
    END IF;

    WITH limites AS (
        SELECT p_desde::timestamp AT TIME ZONE 'America/Lima' AS desde,
               (p_hasta + 1)::timestamp AT TIME ZONE 'America/Lima' AS hasta
    ), ocupacion AS (
        SELECT s.id, s.cupo, count(m.id) AS alumnos,
               count(m.id) FILTER (WHERE ms.tipo_vacante = 'regular') AS regulares,
               count(m.id) FILTER (WHERE ms.tipo_vacante = 'reservada') AS reservadas,
               s.reserva
        FROM secciones s CROSS JOIN limites l
        LEFT JOIN matricula_secciones ms ON ms.seccion_id = s.id AND ms.vigencia @> p_hasta
        LEFT JOIN matriculas m ON m.id = ms.matricula_id AND m.confirmada_en < l.hasta AND m.estado <> 'anulada'
        WHERE s.anio_id = p_anio AND s.activa
        GROUP BY s.id
    ), cobros AS (
        SELECT sum(a.importe) AS total
        FROM aplicaciones_pago a JOIN cuotas q ON q.id = a.cuota_id JOIN pagos p ON p.id = a.pago_id
        CROSS JOIN limites l WHERE q.anio_id = p_anio AND p.pagado_en >= l.desde AND p.pagado_en < l.hasta
    ), salidas_caja AS (
        SELECT sum(d.importe) AS devoluciones
        FROM devoluciones d JOIN aplicaciones_pago a ON a.id = d.aplicacion_id
        JOIN cuotas q ON q.id = a.cuota_id CROSS JOIN limites l
        WHERE q.anio_id = p_anio AND d.devuelto_en >= l.desde AND d.devuelto_en < l.hasta
    ), reversiones AS (
        SELECT sum(a.importe - coalesce((
            SELECT sum(d.importe) FROM devoluciones d
            WHERE d.aplicacion_id = a.id AND d.devuelto_en <= r.revertido_en
        ),0)) AS total
        FROM reversiones_pago r JOIN aplicaciones_pago a ON a.pago_id = r.pago_id
        JOIN cuotas q ON q.id = a.cuota_id CROSS JOIN limites l
        WHERE q.anio_id = p_anio AND r.revertido_en >= l.desde AND r.revertido_en < l.hasta
    ), cuotas_corte AS (
        SELECT * FROM reporte_cuotas_al_corte(p_anio, p_hasta)
    ), notas_esperadas AS (
        SELECT s.id AS seccion_id, ms.matricula_id, pc.competencia_id, b.id AS bimestre_id
        FROM bimestres b JOIN secciones s ON s.anio_id = b.anio_id
        JOIN seccion_planes_estudio sp ON sp.seccion_id = s.id AND sp.vigencia @> b.fin
        JOIN plan_competencias pc ON pc.plan_id = sp.plan_id
        JOIN matricula_secciones ms ON ms.seccion_id = s.id AND ms.vigencia @> b.fin
        JOIN matriculas m ON m.id = ms.matricula_id AND m.estado <> 'anulada' AND m.confirmada_en IS NOT NULL
        WHERE b.id = p_bimestre
    ), asistencia AS (
        SELECT 'alumnos' AS grupo, estado FROM asistencia_diaria_estudiantes
        WHERE anio_id = p_anio AND fecha BETWEEN p_desde AND p_hasta
        UNION ALL
        SELECT 'docentes', estado FROM asistencia_diaria_docentes
        WHERE anio_id = p_anio AND fecha BETWEEN p_desde AND p_hasta
    ), resumen_asistencia AS (
        SELECT g.grupo, count(a.estado) AS esperadas,
               count(*) FILTER (WHERE a.estado = 'presente') AS presentes,
               count(*) FILTER (WHERE a.estado = 'tarde') AS tardanzas,
               count(*) FILTER (WHERE a.estado = 'ausente') AS ausencias,
               count(*) FILTER (WHERE a.estado = 'justificado') AS justificadas,
               count(*) FILTER (WHERE a.estado = 'pendiente') AS pendientes
        FROM (VALUES ('alumnos'), ('docentes')) g(grupo)
        LEFT JOIN asistencia a ON a.grupo = g.grupo GROUP BY g.grupo
    )
    SELECT jsonb_build_object(
        'anio_id', p_anio, 'desde', p_desde, 'hasta', p_hasta, 'bimestre_id', p_bimestre,
        'matricula', (SELECT jsonb_build_object(
            'activas', coalesce(sum(alumnos),0), 'cupo', coalesce(sum(cupo),0),
            'vacantes_totales', coalesce(sum(greatest(cupo - alumnos,0)),0),
            'vacantes_regulares', coalesce(sum(greatest(least(cupo - alumnos, cupo - reserva - regulares),0)),0),
            'vacantes_reservadas', coalesce(sum(greatest(least(cupo - alumnos, reserva - reservadas),0)),0)
        ) FROM ocupacion),
        'pagos', (SELECT jsonb_build_object(
            'cobrado_bruto_aplicado', coalesce(c.total,0), 'devuelto', coalesce(d.devoluciones,0),
            'revertido', coalesce(r.total,0), 'cobrado_neto_aplicado',
                coalesce(c.total,0) - coalesce(d.devoluciones,0) - coalesce(r.total,0),
            'saldo_pendiente', (SELECT coalesce(sum(greatest(saldo,0)),0) FROM cuotas_corte),
            'saldo_vencido', (SELECT coalesce(sum(saldo),0) FROM cuotas_corte WHERE vence_en < p_hasta AND saldo > 0),
            'matriculas_con_mora', (SELECT count(DISTINCT matricula_id)
                FROM cuotas_corte WHERE vence_en < p_hasta AND saldo > 0)
        ) FROM cobros c CROSS JOIN salidas_caja d CROSS JOIN reversiones r),
        'notas', CASE WHEN p_bimestre IS NOT NULL THEN (
            SELECT jsonb_build_object('esperadas', count(*),
                'resueltas', count(*) FILTER (WHERE c.estado IN ('evaluada','no_desarrollada')),
                'publicadas', count(*) FILTER (WHERE x.publicado_en < l.hasta),
                'avance_pct', round(100.0 * count(*) FILTER (WHERE c.estado IN ('evaluada','no_desarrollada'))
                    / nullif(count(*),0),2))
            FROM notas_esperadas ne CROSS JOIN limites l
            LEFT JOIN calificaciones_competencia c USING (matricula_id, bimestre_id, competencia_id)
            LEFT JOIN cierres_evaluacion x ON x.id = c.cierre_id AND x.estado = 'publicado'
                AND x.seccion_id = ne.seccion_id
        ) END,
        'asistencia', (SELECT jsonb_object_agg(grupo, to_jsonb(s) - 'grupo') FROM resumen_asistencia s)
    ) INTO resultado;

    RETURN resultado;
END;
$$;

CREATE FUNCTION preparar_documento_reporte(
    p_uuid uuid, p_plantilla bigint, p_actor bigint,
    p_desde date, p_hasta date, p_matricula bigint DEFAULT NULL,
    p_seccion bigint DEFAULT NULL, p_bimestre bigint DEFAULT NULL
) RETURNS documentos_emitidos
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    plantilla plantillas_documento;
    documento documentos_emitidos;
    parametros jsonb;
    filas jsonb;
BEGIN
    IF p_uuid IS NULL OR p_desde IS NULL OR p_hasta IS NULL OR p_desde > p_hasta
       OR NOT isfinite(p_desde) OR NOT isfinite(p_hasta) THEN
        RAISE EXCEPTION 'Indique identificador y fechas válidas para el reporte';
    END IF;
    SELECT * INTO STRICT plantilla FROM plantillas_documento
    WHERE id = p_plantilla AND publicada_en <= clock_timestamp() FOR SHARE;
    IF NOT EXISTS (
        SELECT 1 FROM usuarios u JOIN usuario_roles ur ON ur.usuario_id = u.id
        JOIN rol_permisos rp ON rp.rol_id = ur.rol_id JOIN permisos p ON p.id = rp.permiso_id
        JOIN tipos_reporte t ON t.permiso = p.codigo
        WHERE u.id = p_actor AND u.estado = 'activo' AND t.codigo = plantilla.tipo
    ) THEN
        RAISE EXCEPTION 'La cuenta no está autorizada para este tipo de reporte';
    END IF;
    IF (p_matricula IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM matriculas WHERE id = p_matricula AND anio_id = plantilla.anio_id
    )) OR (p_seccion IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM secciones WHERE id = p_seccion AND anio_id = plantilla.anio_id
    )) OR (p_bimestre IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM bimestres WHERE id = p_bimestre AND anio_id = plantilla.anio_id
    )) THEN
        RAISE EXCEPTION 'Los filtros no pertenecen al año de la plantilla';
    END IF;
    IF (p_bimestre IS NOT NULL AND plantilla.tipo NOT IN ('notas','dashboard'))
       OR (p_seccion IS NOT NULL AND plantilla.tipo NOT IN ('nomina','notas','asistencia_alumnos'))
       OR (p_matricula IS NOT NULL AND plantilla.tipo NOT IN ('ficha_matricula','estado_cuenta','notas','asistencia_alumnos')) THEN
        RAISE EXCEPTION 'El tipo de reporte no admite uno de los filtros enviados';
    END IF;

    parametros := jsonb_build_object('desde', p_desde, 'hasta', p_hasta, 'matricula_id', p_matricula,
        'seccion_id', p_seccion, 'bimestre_id', p_bimestre);
    PERFORM pg_advisory_xact_lock(hashtextextended('reporte:' || p_uuid::text, 0));
    SELECT * INTO documento FROM documentos_emitidos WHERE solicitud_uuid = p_uuid;
    IF FOUND THEN
        IF documento.plantilla_id <> p_plantilla OR documento.solicitado_por <> p_actor
            OR documento.parametros <> parametros THEN
            RAISE EXCEPTION 'El identificador ya corresponde a otra solicitud';
        END IF;
        RETURN documento;
    END IF;

    CASE plantilla.tipo
        WHEN 'ficha_matricula' THEN
            IF p_matricula IS NULL THEN RAISE EXCEPTION 'Seleccione una matrícula'; END IF;
            SELECT jsonb_agg(to_jsonb(r) ORDER BY lower(r.vigencia)) INTO filas
            FROM reporte_nomina_matriculas r WHERE r.matricula_id = p_matricula;
        WHEN 'nomina' THEN
            SELECT jsonb_agg(to_jsonb(r) ORDER BY r.apellidos,r.nombres,r.matricula_id) INTO filas
            FROM reporte_nomina_matriculas r WHERE r.anio_id = plantilla.anio_id
              AND r.vigencia @> p_hasta AND r.estado <> 'anulada'
              AND r.confirmada_en < (p_hasta + 1)::timestamp AT TIME ZONE 'America/Lima'
              AND (p_seccion IS NULL OR r.seccion_id = p_seccion);
        WHEN 'estado_cuenta' THEN
            IF p_matricula IS NULL THEN RAISE EXCEPTION 'Seleccione una matrícula'; END IF;
            SELECT jsonb_agg(to_jsonb(r) ORDER BY r.vence_en,r.cuota_id) INTO filas
            FROM reporte_cuotas_al_corte(plantilla.anio_id, p_hasta) r WHERE r.matricula_id = p_matricula;
        WHEN 'notas' THEN
            IF p_bimestre IS NULL THEN RAISE EXCEPTION 'Seleccione un bimestre'; END IF;
            SELECT jsonb_agg(to_jsonb(r) ORDER BY r.apellidos,r.nombres,r.matricula_id,r.competencia_id) INTO filas
            FROM reporte_notas_publicadas r
            WHERE r.anio_id = plantilla.anio_id AND r.bimestre_id = p_bimestre
              AND r.publicado_en < (p_hasta + 1)::timestamp AT TIME ZONE 'America/Lima'
              AND (p_matricula IS NULL OR r.matricula_id = p_matricula)
              AND (p_seccion IS NULL OR r.seccion_id = p_seccion);
        WHEN 'asistencia_alumnos' THEN
            SELECT jsonb_agg(to_jsonb(r) || jsonb_build_object('codigo', e.codigo, 'nombres', p.nombres,
                'apellidos', p.apellidos) ORDER BY r.fecha,p.apellidos,p.nombres,r.matricula_id) INTO filas
            FROM asistencia_diaria_estudiantes r
            JOIN estudiantes e ON e.id = r.estudiante_id JOIN personas p ON p.id = e.persona_id
            WHERE r.anio_id = plantilla.anio_id AND r.fecha BETWEEN p_desde AND p_hasta
              AND (p_matricula IS NULL OR r.matricula_id = p_matricula)
              AND (p_seccion IS NULL OR r.seccion_id = p_seccion);
        WHEN 'asistencia_docentes' THEN
            SELECT jsonb_agg(to_jsonb(r) || jsonb_build_object('codigo', d.codigo, 'nombres', p.nombres,
                'apellidos', p.apellidos) ORDER BY r.fecha,p.apellidos,p.nombres,r.jornada_id) INTO filas
            FROM asistencia_diaria_docentes r
            JOIN docentes d ON d.id = r.docente_id JOIN personas p ON p.id = d.persona_id
            WHERE r.anio_id = plantilla.anio_id AND r.fecha BETWEEN p_desde AND p_hasta;
        WHEN 'dashboard' THEN
            filas := jsonb_build_array(indicadores_dashboard(plantilla.anio_id, p_desde, p_hasta, p_bimestre));
        ELSE
            RAISE EXCEPTION 'Tipo de reporte sin consulta implementada';
    END CASE;

    INSERT INTO documentos_emitidos (solicitud_uuid, plantilla_id, tipo, anio_id, formato, parametros, datos, solicitado_por)
    VALUES (p_uuid, plantilla.id, plantilla.tipo, plantilla.anio_id, plantilla.formato, parametros,
        jsonb_build_object('version_esquema', 1, 'titulo', plantilla.nombre, 'filas', coalesce(filas,'[]'::jsonb)), p_actor)
    RETURNING * INTO documento;
    RETURN documento;
END;
$$;

CREATE FUNCTION auditar_documento_reporte() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    INSERT INTO bitacora (actor_id, accion, entidad, registro_id, motivo, resultado)
    VALUES (coalesce(NEW.anulado_por, NEW.procesado_por, NEW.solicitado_por),
        lower(TG_OP), TG_TABLE_NAME, NEW.id::text, NEW.motivo_anulacion, NEW.estado);
    RETURN NEW;
END;
$$;

CREATE TRIGGER auditar_documento_reporte AFTER INSERT OR UPDATE ON documentos_emitidos
FOR EACH ROW EXECUTE FUNCTION auditar_documento_reporte();

INSERT INTO permisos (codigo, descripcion) VALUES
    ('reportes.configurar','Administrar y publicar plantillas de documentos'),
    ('reportes.matriculas','Emitir ficha y nómina de matrícula'),
    ('reportes.tesoreria','Emitir estados de cuenta'),
    ('reportes.academico','Emitir reportes de notas publicadas'),
    ('reportes.asistencia','Emitir reportes de asistencia'),
    ('reportes.dashboard','Consultar y exportar indicadores institucionales');

INSERT INTO tipos_reporte (codigo,nombre,permiso) VALUES
    ('ficha_matricula','Ficha de matrícula','reportes.matriculas'),
    ('nomina','Nómina de matrícula','reportes.matriculas'),
    ('estado_cuenta','Estado de cuenta','reportes.tesoreria'),
    ('notas','Informe de notas','reportes.academico'),
    ('asistencia_alumnos','Asistencia de alumnos','reportes.asistencia'),
    ('asistencia_docentes','Asistencia de docentes','reportes.asistencia'),
    ('dashboard','Indicadores institucionales','reportes.dashboard');

INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permisos p
WHERE r.codigo = 'admin' AND p.codigo LIKE 'reportes.%';

REVOKE EXECUTE ON FUNCTION reporte_cuotas_al_corte(bigint, date),
    indicadores_dashboard(bigint, date, date, bigint),
    preparar_documento_reporte(uuid, bigint, bigint, date, date, bigint, bigint, bigint) FROM PUBLIC;

COMMIT;

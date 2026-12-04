BEGIN;
SET LOCAL search_path = excelencia_seruna, public;

CREATE TABLE lotes_importacion (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sistema text NOT NULL CHECK (sistema = lower(btrim(sistema)) AND sistema <> ''),
    sha256 bytea NOT NULL CHECK (octet_length(sha256) = 32),
    conteos_esperados jsonb NOT NULL CHECK (jsonb_typeof(conteos_esperados) = 'object'),
    creado_por bigint NOT NULL REFERENCES usuarios,
    creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    estado text NOT NULL DEFAULT 'carga' CHECK (estado IN ('carga','revision','cerrado')),
    sellado_en timestamptz,
    cerrado_en timestamptz,
    UNIQUE (sistema, sha256),
    CHECK (
        (estado = 'carga' AND sellado_en IS NULL AND cerrado_en IS NULL)
        OR (estado = 'revision' AND sellado_en IS NOT NULL AND cerrado_en IS NULL)
        OR (estado = 'cerrado' AND sellado_en IS NOT NULL AND cerrado_en IS NOT NULL)
    )
);

CREATE TABLE filas_importacion (
    lote_id bigint NOT NULL REFERENCES lotes_importacion,
    entidad text NOT NULL CHECK (entidad IN (
        'estudiantes','profesores','cursos','estudiantes_cursos','notas_bimestre','entradas_notas',
        'reportes_notas','materias_reportes_notas','puntuaciones_notas','valores_puntuaciones_notas',
        'registros_asistencia','comentarios_estudiantes'
    )),
    clave_origen text NOT NULL CHECK (btrim(clave_origen) <> ''),
    datos jsonb NOT NULL CHECK (jsonb_typeof(datos) = 'object' AND datos <> '{}'),
    PRIMARY KEY (lote_id, entidad, clave_origen)
);

CREATE TABLE equivalencias_historicas (
    sistema text NOT NULL,
    entidad text NOT NULL,
    clave_origen text NOT NULL,
    lote_id bigint NOT NULL,
    estudiante_id bigint REFERENCES estudiantes,
    docente_id bigint REFERENCES docentes,
    curso_id bigint REFERENCES cursos_seccion,
    matricula_id bigint REFERENCES matriculas,
    PRIMARY KEY (sistema, entidad, clave_origen),
    FOREIGN KEY (lote_id, entidad, clave_origen) REFERENCES filas_importacion,
    CHECK (num_nonnulls(estudiante_id, docente_id, curso_id, matricula_id) = 1),
    CHECK ((entidad = 'estudiantes' AND estudiante_id IS NOT NULL)
        OR (entidad = 'profesores' AND docente_id IS NOT NULL)
        OR (entidad = 'cursos' AND curso_id IS NOT NULL)
        OR (entidad = 'estudiantes_cursos' AND matricula_id IS NOT NULL))
);

CREATE TABLE conciliaciones_historicas (
    lote_id bigint NOT NULL,
    entidad text NOT NULL,
    clave_origen text NOT NULL,
    accion text NOT NULL CHECK (accion IN ('crear','vincular','archivar','excluir')),
    destino_id bigint,
    motivo text NOT NULL CHECK (btrim(motivo) <> ''),
    revisada_por bigint NOT NULL REFERENCES usuarios,
    revisada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (lote_id, entidad, clave_origen),
    FOREIGN KEY (lote_id, entidad, clave_origen) REFERENCES filas_importacion,
    CHECK ((accion IN ('crear','vincular')) = (destino_id IS NOT NULL))
);

CREATE FUNCTION validar_operador_importacion(p_actor bigint) RETURNS void
LANGUAGE plpgsql STABLE SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM usuarios u JOIN usuario_roles ur ON ur.usuario_id = u.id
        JOIN rol_permisos rp ON rp.rol_id = ur.rol_id JOIN permisos p ON p.id = rp.permiso_id
        WHERE u.id = p_actor AND u.estado = 'activo' AND p.codigo = 'datos.conciliar_historico'
    ) THEN
        RAISE EXCEPTION 'La cuenta no está autorizada para conciliar datos históricos';
    END IF;
END;
$$;

CREATE FUNCTION controlar_carga_historica() RETURNS trigger
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
BEGIN
    IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'El archivo de origen es inmutable'; END IF;
    PERFORM id FROM lotes_importacion WHERE id = NEW.lote_id AND estado = 'carga' FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'El lote debe estar en carga'; END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_each(NEW.datos) AS d
        WHERE jsonb_typeof(d.value) IN ('object','array')
           OR d.key ~* '(clave|contras|password|hash|token|secret|salt|credencial)'
    ) THEN
        RAISE EXCEPTION 'La fila contiene credenciales o una estructura no permitida';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER controlar_fila_importacion BEFORE INSERT OR UPDATE OR DELETE ON filas_importacion
FOR EACH ROW EXECUTE FUNCTION controlar_carga_historica();
CREATE TRIGGER conservar_equivalencia BEFORE UPDATE OR DELETE ON equivalencias_historicas
FOR EACH ROW EXECUTE FUNCTION conservar_evento_asistencia();
CREATE TRIGGER conservar_conciliacion BEFORE UPDATE OR DELETE ON conciliaciones_historicas
FOR EACH ROW EXECUTE FUNCTION conservar_evento_asistencia();

CREATE VIEW resumen_importacion_historica AS
SELECT f.lote_id, f.entidad, count(*) AS cargadas,
       count(*) FILTER (WHERE c.accion = 'crear') AS creadas,
       count(*) FILTER (WHERE c.accion = 'vincular') AS vinculadas,
       count(*) FILTER (WHERE c.accion = 'archivar') AS archivadas,
       count(*) FILTER (WHERE c.accion = 'excluir') AS excluidas,
       count(*) FILTER (WHERE c.accion IS NULL) AS pendientes
FROM filas_importacion f LEFT JOIN conciliaciones_historicas c USING (lote_id, entidad, clave_origen)
GROUP BY f.lote_id, f.entidad;

CREATE VIEW archivo_historico AS
SELECT l.sistema, l.sha256, f.lote_id, f.entidad, f.clave_origen, f.datos, c.motivo, c.revisada_en
FROM filas_importacion f JOIN lotes_importacion l ON l.id = f.lote_id
JOIN conciliaciones_historicas c USING (lote_id, entidad, clave_origen)
WHERE c.accion = 'archivar';

CREATE FUNCTION avanzar_lote_historico(p_lote bigint, p_actor bigint) RETURNS text
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    lote lotes_importacion;
    conteos jsonb;
    destino text;
BEGIN
    PERFORM validar_operador_importacion(p_actor);
    SELECT * INTO STRICT lote FROM lotes_importacion WHERE id = p_lote FOR UPDATE;
    CASE lote.estado
        WHEN 'carga' THEN
            SELECT jsonb_object_agg(entidad, cargadas) INTO conteos
            FROM resumen_importacion_historica WHERE lote_id = p_lote;
            IF conteos IS NULL OR conteos <> lote.conteos_esperados THEN
                RAISE EXCEPTION 'El conteo de filas cargadas difiere del manifiesto';
            END IF;
            destino := 'revision';
            UPDATE lotes_importacion SET estado = destino, sellado_en = clock_timestamp() WHERE id = p_lote;
        WHEN 'revision' THEN
            IF EXISTS (SELECT 1 FROM resumen_importacion_historica WHERE lote_id = p_lote AND pendientes > 0) THEN
                RAISE EXCEPTION 'El lote tiene filas pendientes de conciliación';
            END IF;
            destino := 'cerrado';
            UPDATE lotes_importacion SET estado = destino, cerrado_en = clock_timestamp() WHERE id = p_lote;
        ELSE
            RETURN lote.estado;
    END CASE;
    INSERT INTO bitacora (actor_id,accion,entidad,registro_id,resultado)
    VALUES (p_actor,'avanzar','lotes_importacion',p_lote::text,destino);
    RETURN destino;
END;
$$;

CREATE FUNCTION conciliar_fila_historica(
    p_lote bigint, p_entidad text, p_clave text, p_actor bigint, p_accion text, p_motivo text,
    p_destino bigint DEFAULT NULL, p_codigo text DEFAULT NULL, p_persona_existente bigint DEFAULT NULL
) RETURNS conciliaciones_historicas
LANGUAGE plpgsql SET search_path = excelencia_seruna, public AS $$
DECLARE
    lote lotes_importacion;
    fila filas_importacion;
    resultado conciliaciones_historicas;
    equivalente equivalencias_historicas;
    persona bigint;
    destino bigint := p_destino;
    nacimiento date;
BEGIN
    PERFORM validar_operador_importacion(p_actor);
    IF p_accion IS NULL OR p_accion NOT IN ('crear','vincular','archivar','excluir')
       OR nullif(btrim(p_motivo),'') IS NULL THEN
        RAISE EXCEPTION 'Indique una acción y su sustento';
    END IF;
    IF (p_accion = 'vincular') <> (p_destino IS NOT NULL)
       OR (p_accion <> 'crear' AND (p_codigo IS NOT NULL OR p_persona_existente IS NOT NULL)) THEN
        RAISE EXCEPTION 'Los parámetros no corresponden a la acción';
    END IF;
    SELECT * INTO STRICT lote FROM lotes_importacion WHERE id = p_lote FOR SHARE;
    SELECT * INTO STRICT fila FROM filas_importacion
    WHERE lote_id = p_lote AND entidad = p_entidad AND clave_origen = p_clave FOR UPDATE;

    SELECT * INTO resultado FROM conciliaciones_historicas
    WHERE lote_id = p_lote AND entidad = p_entidad AND clave_origen = p_clave;
    IF FOUND THEN
        IF p_accion = resultado.accion AND p_motivo = resultado.motivo
           AND p_accion <> 'crear' AND p_destino IS NOT DISTINCT FROM resultado.destino_id THEN
            RETURN resultado;
        END IF;
        RAISE EXCEPTION 'La fila ya está conciliada en este lote';
    END IF;
    IF lote.estado <> 'revision' THEN RAISE EXCEPTION 'El lote debe estar en revisión'; END IF;

    IF p_accion IN ('crear','vincular') THEN
        IF p_entidad NOT IN ('estudiantes','profesores','cursos','estudiantes_cursos') THEN
            RAISE EXCEPTION 'Este origen se conserva en el archivo histórico';
        END IF;
        PERFORM pg_advisory_xact_lock(hashtextextended(
            jsonb_build_array(lote.sistema,p_entidad,p_clave)::text, 0));
        SELECT * INTO equivalente FROM equivalencias_historicas
        WHERE sistema = lote.sistema AND entidad = p_entidad AND clave_origen = p_clave;

        IF FOUND THEN
            IF p_accion <> 'vincular' OR destino IS DISTINCT FROM coalesce(
                equivalente.estudiante_id,equivalente.docente_id,equivalente.curso_id,equivalente.matricula_id
            ) THEN
                RAISE EXCEPTION 'El origen ya tiene otra equivalencia registrada';
            END IF;
        ELSE
            IF p_accion = 'crear' THEN
                IF p_entidad NOT IN ('estudiantes','profesores') OR nullif(btrim(p_codigo),'') IS NULL THEN
                    RAISE EXCEPTION 'Solo se crean perfiles con código interno validado';
                END IF;
                persona := p_persona_existente;
                IF persona IS NULL THEN
                    IF nullif(btrim(fila.datos->>'primer_nombre'),'') IS NULL
                       OR nullif(btrim(fila.datos->>'apellido'),'') IS NULL THEN
                        RAISE EXCEPTION 'Verifique nombres y apellidos o vincule con una persona existente';
                    END IF;
                    nacimiento := nullif(nullif(fila.datos->>'fecha_nacimiento',''),'0000-00-00')::date;
                    IF nacimiento > current_date THEN RAISE EXCEPTION 'Verifique la fecha de nacimiento'; END IF;
                    INSERT INTO personas (nombres,apellidos,fecha_nacimiento,correo_contacto,telefono,direccion)
                    VALUES (btrim(fila.datos->>'primer_nombre'),btrim(fila.datos->>'apellido'),nacimiento,
                        nullif(btrim(fila.datos->>'correo'), ''),
                        nullif(btrim(coalesce(fila.datos->>'telefono',fila.datos->>'numero_telefono')), ''),
                        nullif(btrim(fila.datos->>'direccion'), ''))
                    RETURNING id INTO persona;
                END IF;
                IF p_entidad = 'estudiantes' THEN
                    INSERT INTO estudiantes (persona_id,codigo,activo) VALUES (persona,btrim(p_codigo),false)
                    RETURNING id INTO destino;
                ELSE
                    INSERT INTO docentes (persona_id,codigo,activo) VALUES (persona,btrim(p_codigo),false)
                    RETURNING id INTO destino;
                END IF;
            END IF;

            IF p_entidad = 'estudiantes_cursos' AND NOT EXISTS (
                SELECT 1 FROM matriculas m
                JOIN equivalencias_historicas e ON e.estudiante_id = m.estudiante_id
                WHERE m.id = destino AND m.confirmada_en IS NOT NULL AND m.estado <> 'anulada'
                  AND e.sistema = lote.sistema AND e.entidad = 'estudiantes'
                  AND e.clave_origen = fila.datos->>'id_estudiante'
            ) THEN
                RAISE EXCEPTION 'La matrícula debe estar confirmada y pertenecer al estudiante conciliado';
            END IF;

            INSERT INTO equivalencias_historicas
                (sistema,entidad,clave_origen,lote_id,estudiante_id,docente_id,curso_id,matricula_id)
            VALUES (lote.sistema,p_entidad,p_clave,p_lote,
                CASE WHEN p_entidad = 'estudiantes' THEN destino END,
                CASE WHEN p_entidad = 'profesores' THEN destino END,
                CASE WHEN p_entidad = 'cursos' THEN destino END,
                CASE WHEN p_entidad = 'estudiantes_cursos' THEN destino END);
        END IF;
    END IF;

    INSERT INTO conciliaciones_historicas (lote_id,entidad,clave_origen,accion,destino_id,motivo,revisada_por)
    VALUES (p_lote,p_entidad,p_clave,p_accion,destino,p_motivo,p_actor) RETURNING * INTO resultado;
    INSERT INTO bitacora (actor_id,accion,entidad,registro_id,motivo,resultado)
    VALUES (p_actor,'conciliar','lotes_importacion',p_lote::text,p_motivo,p_accion);
    RETURN resultado;
END;
$$;

INSERT INTO permisos (codigo,descripcion) VALUES
    ('datos.conciliar_historico','Revisar y conciliar lotes de datos históricos');
INSERT INTO rol_permisos (rol_id,permiso_id)
SELECT r.id,p.id FROM roles r CROSS JOIN permisos p
WHERE r.codigo = 'admin' AND p.codigo = 'datos.conciliar_historico';

REVOKE EXECUTE ON FUNCTION avanzar_lote_historico(bigint,bigint),
    conciliar_fila_historica(bigint,text,text,bigint,text,text,bigint,text,bigint) FROM PUBLIC;

COMMIT;

-- Ejecutar una sola vez sobre seruna_db v3.2. No recrea ni rellena marcaciones.
CREATE TABLE asistencia_jornadas (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    anio YEAR NOT NULL,
    id_grado_seccion INT UNSIGNED NULL,
    id_profesor INT UNSIGNED NULL,
    dia TINYINT UNSIGNED NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    tolerancia_min TINYINT UNSIGNED NOT NULL DEFAULT 0,
    FOREIGN KEY (anio) REFERENCES anio_escolar_config(anio) ON DELETE CASCADE,
    FOREIGN KEY (id_grado_seccion) REFERENCES grados_secciones(id),
    FOREIGN KEY (id_profesor) REFERENCES profesores(id),
    CONSTRAINT chk_asistencia_jornada_destino CHECK ((id_grado_seccion IS NULL) <> (id_profesor IS NULL)),
    CONSTRAINT chk_asistencia_jornada_dia CHECK (dia BETWEEN 1 AND 7),
    CONSTRAINT chk_asistencia_jornada_horas CHECK (
        hora_inicio >= '00:00:00' AND hora_fin <= '23:59:00'
        AND SECOND(hora_inicio)=0 AND SECOND(hora_fin)=0
        AND tolerancia_min <= 120 AND TIME_TO_SEC(hora_inicio)+tolerancia_min*60 < TIME_TO_SEC(hora_fin)
    ),
    UNIQUE KEY uk_asistencia_jornada_seccion (anio,id_grado_seccion,dia),
    UNIQUE KEY uk_asistencia_jornada_docente (anio,id_profesor,dia)
) ENGINE=InnoDB;

-- Una falta o justificacion sin entrada no tiene hora de marcacion.
ALTER TABLE registros_asistencia MODIFY hora_marcacion DATETIME NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE asistencia_docentes MODIFY hora_marcacion DATETIME NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE asistencia_revision_bitacora (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    grupo ENUM('estudiante','docente') NOT NULL,
    id_persona INT UNSIGNED NOT NULL,
    fecha DATE NOT NULL,
    tipo ENUM('entrada','salida') NOT NULL,
    accion ENUM('ausencia','correccion','justificacion') NOT NULL,
    id_usuario INT UNSIGNED NULL,
    motivo VARCHAR(300) NOT NULL,
    anterior JSON NULL,
    resultado JSON NOT NULL,
    registrado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE SET NULL,
    INDEX idx_asistencia_revision_persona (grupo,id_persona,fecha)
) ENGINE=InnoDB;

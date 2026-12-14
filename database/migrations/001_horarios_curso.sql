-- Ejecutar sobre seruna_db v3.2, sin volver a importar el esquema base.
CREATE TABLE IF NOT EXISTS horarios_curso (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_curso    INT UNSIGNED NOT NULL,
    dia         TINYINT UNSIGNED NOT NULL COMMENT 'ISO: lunes=1, domingo=7',
    hora_inicio TIME NOT NULL,
    hora_fin    TIME NOT NULL,
    CONSTRAINT fk_horarios_curso FOREIGN KEY (id_curso) REFERENCES cursos(id) ON DELETE CASCADE,
    CONSTRAINT chk_horarios_dia CHECK (dia BETWEEN 1 AND 7),
    CONSTRAINT chk_horarios_horas CHECK (
        hora_inicio >= '00:00:00' AND hora_fin <= '23:59:00' AND hora_inicio < hora_fin
        AND SECOND(hora_inicio) = 0 AND SECOND(hora_fin) = 0
    ),
    UNIQUE KEY uk_horarios_curso_inicio (id_curso, dia, hora_inicio)
) ENGINE=InnoDB;

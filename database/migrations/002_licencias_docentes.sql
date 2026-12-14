-- Ejecutar sobre seruna_db v3.2, sin volver a importar el esquema base.
CREATE TABLE IF NOT EXISTS solicitudes_licencia_docentes (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_profesor    INT UNSIGNED NOT NULL,
    tipo           ENUM('Enfermedad','Asunto Personal','Capacitación','Otro') NOT NULL,
    fecha_inicio   DATE NOT NULL,
    fecha_fin      DATE NOT NULL,
    motivo         TEXT NOT NULL,
    estado         ENUM('pendiente','aprobada','rechazada','retirada') NOT NULL DEFAULT 'pendiente',
    id_revisor     INT UNSIGNED NULL,
    fecha_revision DATETIME NULL,
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lic_doc_profesor FOREIGN KEY (id_profesor) REFERENCES profesores(id) ON DELETE RESTRICT,
    CONSTRAINT fk_lic_doc_revisor FOREIGN KEY (id_revisor) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT chk_lic_doc_periodo CHECK (fecha_inicio <= fecha_fin),
    INDEX idx_lic_doc_historial (id_profesor, created_at),
    INDEX idx_lic_doc_revision (estado, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

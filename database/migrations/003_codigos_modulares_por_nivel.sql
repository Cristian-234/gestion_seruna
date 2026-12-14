-- Ejecutar una vez en la base seruna_db existente.
-- Se conserva codigo_modular como dato historico: su nivel no esta confirmado.
ALTER TABLE configuracion_colegio
  ADD COLUMN codigo_modular_primaria VARCHAR(15) NULL,
  ADD COLUMN codigo_modular_secundaria VARCHAR(15) NULL,
  ADD CONSTRAINT chk_colegio_codigos_modulares_distintos CHECK (
    codigo_modular_primaria IS NULL OR codigo_modular_secundaria IS NULL
    OR codigo_modular_primaria <> codigo_modular_secundaria
  );

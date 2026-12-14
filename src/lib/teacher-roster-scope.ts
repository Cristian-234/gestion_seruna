export const teacherRosterScope = `
  vigente AS (
    SELECT MAX(anio) AS anio FROM anio_escolar_config WHERE activo=1
  ), asignados AS (
    SELECT c.id,c.nombre,c.descripcion,c.id_grado_seccion,s.nivel,s.grado,s.seccion,
      a.nombre AS area,a.codigo_siagie
    FROM cursos c JOIN vigente y ON y.anio=c.anio
    JOIN grados_secciones s ON s.id=c.id_grado_seccion AND s.activo=1
    JOIN areas_curriculares a ON a.id=c.id_area AND a.activo=1
    WHERE c.id_profesor=? AND c.activo=1 AND s.nivel IN ('primaria','secundaria')
  ), secciones AS (
    SELECT DISTINCT id_grado_seccion FROM asignados
  ), matriculados AS (
    SELECT m.id_estudiante,m.id_grado_seccion
    FROM matriculas m JOIN vigente y ON y.anio=m.anio
    JOIN secciones s ON s.id_grado_seccion=m.id_grado_seccion
    JOIN estudiantes e ON e.id=m.id_estudiante AND e.deleted_at IS NULL
    WHERE m.estado='activo' AND m.fecha_matricula<=DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR)
  )`;

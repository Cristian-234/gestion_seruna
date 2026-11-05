import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import mysql from 'mysql2/promise';

const seedFile = join(process.cwd(), 'src', 'sofia_demo_seed.sql');

const connection = await mysql.createConnection({
  host: process.env.DB_HOST ?? '76.13.175.12',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? 'sofia_local',
  password: process.env.DB_PASSWORD ?? 'roy+2026',
  database: process.env.DB_NAME ?? 'sofia_local',
  multipleStatements: true,
});

try {
  const seed = readFileSync(seedFile, 'utf8');
  await connection.query(seed);

  const [counts] = await connection.query(`
    SELECT 'estudiantes' AS tabla, COUNT(*) AS total FROM estudiantes
    UNION ALL SELECT 'profesores', COUNT(*) FROM profesores
    UNION ALL SELECT 'cursos', COUNT(*) FROM cursos
    UNION ALL SELECT 'estudiantes_cursos', COUNT(*) FROM estudiantes_cursos
    UNION ALL SELECT 'registros_asistencia', COUNT(*) FROM registros_asistencia
    UNION ALL SELECT 'notas_bimestre', COUNT(*) FROM notas_bimestre
    UNION ALL SELECT 'tareas', COUNT(*) FROM tareas
    UNION ALL SELECT 'comunicados', COUNT(*) FROM comunicados
  `);

  console.log('Seed importado correctamente.');
  console.table(counts);
} finally {
  await connection.end();
}

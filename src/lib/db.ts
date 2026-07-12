import mysql from 'mysql2/promise';

// Configuración usando los datos proporcionados
const pool = mysql.createPool({
  host: 'MYSQL5044.site4now.net',
  user: 'acbf0e_gestion',
  password: 'gestion23',
  database: 'db_acbf0e_gestion',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Función para obtener una conexión del pool
export async function getConnection() {
  return pool.getConnection();
}

// También puedes exportar el pool para consultas directas
export default pool;

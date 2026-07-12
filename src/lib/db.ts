import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: '76.13.175.12',
  port: 3306,
  user: 'sofia_local',
  password: 'roy+2026',
  database: 'sofia_local',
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
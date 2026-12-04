import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'seruna_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});
/*
const pool = mysql.createPool({
  host: process.env.DB_HOST || '76.13.175.12',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'sofia_local',
  password: process.env.DB_PASSWORD || 'roy+2026',
  database: process.env.DB_NAME || 'sofia_local',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});*/

// Función para obtener una conexión del pool
export async function getConnection() {
  return pool.getConnection();
}

// Exportar el pool para consultas directas
export default pool;

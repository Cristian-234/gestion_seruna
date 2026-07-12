import mysql from 'mysql2/promise';

// Configuración usando los datos proporcionados
const pool = mysql.createPool({
  host: '158.69.18.253',
  user: 'teclatin_educacionf',
  password: 'tSfHIi6Xpb@GP;IR',
  database: 'teclatin_gestion_edu',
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

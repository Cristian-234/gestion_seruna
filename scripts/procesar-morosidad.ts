import { config } from 'dotenv';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';

async function main() {
  config({ path: ['.env.local', '.env'] });
  if (!process.env.DB_HOST || !process.env.DB_USER || process.env.DB_NAME !== 'seruna_db') {
    throw new Error('Configure explícitamente DB_HOST, DB_USER y DB_NAME=seruna_db para el proceso programado.');
  }
  const { default: pool } = await import('../src/lib/db');
  try {
    const { processMorosidad } = await import('../src/lib/morosidad');
    const conn = await pool.getConnection();
    try {
      const [rows] = await conn.query<RowDataPacket[]>('SELECT anio FROM anio_escolar_config WHERE activo=1');
      if (rows.length !== 1) throw new Error('Debe existir exactamente un año escolar activo.');
      const year = z.number().int().parse(rows[0].anio);
      console.log(JSON.stringify({ anio: year, ...await processMorosidad(conn, year, null) }));
    } finally { conn.release(); }
  } finally { await pool.end(); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'No se completó la morosidad.');
  process.exitCode = 1;
});

import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { CardGroup, MarkType } from './asistencia-qr';
import { attendanceTarget } from './attendance-review';

export async function classifyStoredEntry(conn: PoolConnection, group: CardGroup, rowId: number, target: number, tipo: MarkType) {
  if (tipo !== 'entrada') return false;
  const { table, target: foreignKey } = attendanceTarget(group);
  try {
    const [updated] = await conn.execute<ResultSetHeader>(`
      UPDATE ${table} r JOIN asistencia_jornadas j
        ON j.${foreignKey}=? AND j.anio=YEAR(r.fecha) AND j.dia=WEEKDAY(r.fecha)+1
      SET r.estado='tardanza'
      WHERE r.id=? AND r.estado='presente'
        AND FLOOR(TIME_TO_SEC(TIME(r.hora_marcacion))/60) > TIME_TO_SEC(j.hora_inicio)/60+j.tolerancia_min
    `, [target, rowId]);
    return updated.affectedRows > 0;
  } catch (error) {
    // Existing reader stations remain usable during deployment before migration 004.
    if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ER_NO_SUCH_TABLE')) throw error;
    return false;
  }
}

export async function attendanceClock(conn: PoolConnection) {
  const [[row]] = await conn.query<(RowDataPacket & { now: string })[]>(
    "SELECT DATE_FORMAT(UTC_TIMESTAMP()-INTERVAL 5 HOUR,'%Y-%m-%d %H:%i:%s') AS now");
  return row.now;
}

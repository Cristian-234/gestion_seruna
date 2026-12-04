import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { effectiveDue } from '@/lib/morosidad';
import type { GuardianInbox, GuardianNotice } from '@/lib/guardian-notices';

const today = 'DATE(UTC_TIMESTAMP() - INTERVAL 5 HOUR)';
const recent = `DATE_SUB(${today}, INTERVAL 29 DAY)`;
const marker = '/apoderado/dashboard#aviso-';
const readSchema = z.object({ id: z.string().regex(/^(?:[nao]:[1-9]\d{0,9}:[1-9]\d{0,9}|p:\d{4}-\d{2}-\d{2})$/) }).strict();

// No stored message or URL is returned: current source rows and links define visibility.
const feed = `
  WITH familia AS (
    SELECT m.id AS matricula,m.anio,m.estado,m.fecha_matricula,m.fecha_retiro,e.id AS id_estudiante,
      CONCAT_WS(' ',e.nombre,e.apellido_paterno,e.apellido_materno) AS estudiante,
      ae.puede_ver_notas,ae.puede_ver_asistencia,ae.puede_ver_pagos,ae.puede_ver_obs
    FROM apoderado_estudiante ae
    JOIN estudiantes e ON e.id=ae.id_estudiante AND e.deleted_at IS NULL
    JOIN usuarios u ON u.id=e.id_usuario AND u.deleted_at IS NULL AND u.rol='estudiante'
    JOIN matriculas m ON m.id_estudiante=e.id
    JOIN grados_secciones s ON s.id=m.id_grado_seccion AND s.nivel IN ('primaria','secundaria')
    WHERE ae.id_apoderado=? AND ae.activo=1
  ), avisos AS (
    SELECT CONCAT('n:',f.matricula,':',g.id) AS id,'notas' AS modulo,'nota_publicada' AS tipo,
      f.matricula,f.estudiante,'Calificación registrada' AS titulo,
      COALESCE(g.fecha_modificacion,g.fecha_registro) AS momento
    FROM familia f JOIN calificaciones g ON g.id_matricula=f.matricula
    WHERE f.puede_ver_notas=1 AND g.nota IS NOT NULL
      AND COALESCE(g.fecha_modificacion,g.fecha_registro)>=${recent}
    UNION ALL
    SELECT CONCAT('a:',f.matricula,':',r.id),'asistencia','asistencia_ausente',f.matricula,f.estudiante,
      'Ausencia registrada',r.fecha
    FROM familia f JOIN registros_asistencia r ON r.id_estudiante=f.id_estudiante
    WHERE f.puede_ver_asistencia=1 AND r.estado='ausente' AND r.fecha BETWEEN ${recent} AND ${today}
      AND YEAR(r.fecha)=f.anio AND r.fecha>=f.fecha_matricula AND (f.fecha_retiro IS NULL OR r.fecha<=f.fecha_retiro)
    UNION ALL
    SELECT CONCAT('o:',f.matricula,':',o.id),'observaciones','otro',f.matricula,f.estudiante,
      'Observación compartida',o.created_at
    FROM familia f JOIN observaciones_estudiantes o ON o.id_matricula=f.matricula
    WHERE f.puede_ver_obs=1 AND o.visible_apoderado=1 AND o.created_at>=${recent}
    UNION ALL
    SELECT CONCAT('p:',${today}),'pagos','pago_vencido',NULL,NULL,'Cuotas vencidas pendientes de pago',${today}
    WHERE EXISTS (
      SELECT 1 FROM familia f JOIN cuotas_estudiante c ON c.id_matricula=f.matricula
      WHERE f.puede_ver_pagos=1 AND f.estado='activo' AND c.estado IN ('pendiente','pagado_parcial')
        AND ${effectiveDue}<${today} AND c.monto_final>(
          SELECT COALESCE(SUM(p.monto_pagado),0) FROM pagos_estudiantes p WHERE p.id_cuota=c.id AND p.anulado=0
        )
    )
  )
`;

async function inbox(conn: PoolConnection, userId: number, profileId: number): Promise<GuardianInbox> {
  const [rows] = await conn.execute<(RowDataPacket & GuardianNotice & { sinLeer: number | string })[]>(`
    ${feed}, estado AS (
      SELECT a.*, EXISTS (
        SELECT 1 FROM notificaciones n
        WHERE n.id_usuario=? AND n.tipo=a.tipo AND n.leida=1 AND n.url_accion=CONCAT(?,a.id)
      ) AS leida FROM avisos a
    )
    SELECT id,modulo,matricula,estudiante,titulo,DATE_FORMAT(momento,'%Y-%m-%d') AS fecha,
      leida,SUM(1-leida) OVER () AS sinLeer
    FROM estado
    ORDER BY leida,momento DESC,id DESC LIMIT 50
  `, [profileId, userId, marker]);
  return {
    sinLeer: Number(rows[0]?.sinLeer ?? 0),
    notificaciones: rows.map(({ id, modulo, matricula, estudiante, titulo, fecha, leida }) =>
      ({ id, modulo, matricula, estudiante, titulo, fecha, leida })),
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) { res.status(401).json({ error: 'Sesión inválida o expirada.' }); return; }
    if (user.rol !== 'apoderado' || user.profile_id === null) {
      res.status(403).json({ error: 'Esta consulta es para apoderados.' });
      return;
    }
    if (req.method === 'GET') { res.json(await inbox(conn, user.id, user.profile_id)); return; }
    const input = readSchema.safeParse(req.body);
    if (!input.success) { res.status(400).json({ error: 'Aviso inválido.' }); return; }
    await conn.beginTransaction();
    // Serialize receipts for this account; v3.2 has no unique key for an event receipt.
    await conn.execute('SELECT id FROM usuarios WHERE id=? FOR UPDATE', [user.id]);
    const [rows] = await conn.execute<RowDataPacket[]>(`${feed} SELECT tipo,titulo FROM avisos WHERE id=?`,
      [user.profile_id, input.data.id]);
    const notice = rows[0];
    if (!notice) {
      await conn.rollback();
      res.status(404).json({ error: 'El aviso ya no está disponible.' });
      return;
    }
    const url = marker + input.data.id;
    await conn.execute(`
      INSERT INTO notificaciones (id_usuario,tipo,titulo,mensaje,url_accion,leida,fecha_lectura)
      SELECT ?,?,?,?, ?,1,NOW() WHERE NOT EXISTS (
        SELECT 1 FROM notificaciones WHERE id_usuario=? AND tipo=? AND url_accion=? AND leida=1
      )
    `, [user.id, notice.tipo, notice.titulo, notice.titulo, url, user.id, notice.tipo, url]);
    await conn.commit();
    res.json(await inbox(conn, user.id, user.profile_id));
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    console.error('Error en notificaciones para apoderados:', error instanceof Error ? error.name : 'operación fallida');
    res.status(500).json({ error: 'No se pudieron consultar las notificaciones.' });
  } finally { conn?.release(); }
}

// pages/api/auth/login.ts
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { serialize } from 'cookie';

interface RawUsuario {
  id: number;
  identificador: string;
  correo: string;
  contrasena: string;
  rol: 'admin' | 'profesor' | 'estudiante' | 'propietario';
  tema: 'claro' | 'oscuro';
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const { correo, contrasena } = req.body;

  if (!correo || !contrasena) {
    return res.status(400).json({ error: 'Correo y contraseña son requeridos' });
  }

  const conn = await getConnection();
  try {
    const [rows]: any[] = await conn.query(
      'SELECT id, identificador, correo, contrasena, rol, tema FROM usuarios WHERE correo = ?',
      [correo]
    );

    if (rows.length === 0) {
      conn.release();
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const usuario: RawUsuario = rows[0];
    const passwordMatch = await bcrypt.compare(contrasena, usuario.contrasena);

    if (!passwordMatch) {
      conn.release();
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    let fullUsuarioData: any = { ...usuario };
    
    // Si es estudiante o profesor, obtener sus datos adicionales en la misma transacción
    if (usuario.rol === 'estudiante') {
      const [studentRows]: any[] = await conn.query('SELECT * FROM estudiantes WHERE id = ?', [usuario.identificador]);
      if (studentRows.length > 0) {
        fullUsuarioData = { ...studentRows[0], ...usuario };
      }
    } else if (usuario.rol === 'profesor') {
      const [teacherRows]: any[] = await conn.query('SELECT * FROM profesores WHERE id = ?', [usuario.identificador]);
      if (teacherRows.length > 0) {
        fullUsuarioData = { ...teacherRows[0], ...usuario };
      }
    }
    
    conn.release();

    const { contrasena: _, ...usuarioSinPassword } = fullUsuarioData;

    const cookie = serialize('auth_token', JSON.stringify(usuarioSinPassword), {
      httpOnly: true,
      secure: process.env.NODE_ENV !== 'development',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });

    res.setHeader('Set-Cookie', cookie);
    res.status(200).json({ 
      mensaje: 'Login exitoso', 
      usuario: usuarioSinPassword,
      rol: usuario.rol,
      tema: usuario.tema
    });
  } catch (error) {
    if (conn) conn.release();
    console.error('Error interno del servidor:', error);
    return res.status(500).json({
      error: 'Ocurrió un error inesperado. Por favor, intenta más tarde.',
    });
  }
}

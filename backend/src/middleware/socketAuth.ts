import { Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { pool } from '../db/init.js';

export interface SocketUser {
  userId: number;
  username: string;
  role: string;
}

export async function authenticateSocket(socket: Socket): Promise<SocketUser | null> {
  const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];

  if (!token) {
    return null;
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as {
      userId: number;
      username: string;
      role: string;
    };

    // Verify user still exists
    const result = await pool.query(
      'SELECT id, username, role FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return {
      userId: result.rows[0].id,
      username: result.rows[0].username,
      role: result.rows[0].role,
    };
  } catch (error) {
    return null;
  }
}


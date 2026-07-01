import jwt, { SignOptions } from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db/pool.js';
import { config } from '../config/index.js';
import type { User, AuthPayload } from '../../shared/types/index.js';

interface UserRow {
  id: string;
  email: string;
  password_hash?: string;
  role: string;
  created_at: Date;
  updated_at: Date;
}

export class AuthService {
  async register(email: string, password: string, role: 'admin' | 'viewer' = 'viewer'): Promise<{ user: Omit<User, 'passwordHash'>; token: string }> {
    const existingUser = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existingUser.rowCount && existingUser.rowCount > 0) {
      throw new Error('User already exists');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const id = uuidv4();

    const result = await query<UserRow>(
      `INSERT INTO users (id, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, role, created_at, updated_at`,
      [id, email, passwordHash, role]
    );

    const user = result.rows[0];
    const token = this.generateToken({
      id: user.id,
      email: user.email,
      role: user.role as 'admin' | 'viewer',
      createdAt: user.created_at,
      updatedAt: user.updated_at
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role as 'admin' | 'viewer',
        createdAt: user.created_at,
        updatedAt: user.updated_at
      },
      token
    };
  }

  async login(email: string, password: string): Promise<{ user: Omit<User, 'passwordHash'>; token: string }> {
    const result = await query<UserRow>(
      'SELECT id, email, password_hash, role, created_at, updated_at FROM users WHERE email = $1',
      [email]
    );

    if (!result.rowCount || result.rowCount === 0) {
      throw new Error('Invalid credentials');
    }

    const user = result.rows[0];
    if (!user.password_hash) {
      throw new Error('Invalid credentials');
    }

    const isValid = await bcrypt.compare(password, user.password_hash);

    if (!isValid) {
      throw new Error('Invalid credentials');
    }

    const token = this.generateToken({
      id: user.id,
      email: user.email,
      role: user.role as 'admin' | 'viewer',
      createdAt: user.created_at,
      updatedAt: user.updated_at
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role as 'admin' | 'viewer',
        createdAt: user.created_at,
        updatedAt: user.updated_at
      },
      token
    };
  }

  generateToken(user: Omit<User, 'passwordHash'>): string {
    const payload = {
      userId: user.id,
      email: user.email,
      role: user.role
    };
    const options: SignOptions = { expiresIn: '24h' };
    return jwt.sign(payload, config.jwt.secret, options);
  }

  verifyToken(token: string): AuthPayload {
    try {
      return jwt.verify(token, config.jwt.secret) as AuthPayload;
    } catch {
      throw new Error('Invalid or expired token');
    }
  }

  async getUserById(id: string): Promise<Omit<User, 'passwordHash'> | null> {
    const result = await query<UserRow>(
      'SELECT id, email, role, created_at, updated_at FROM users WHERE id = $1',
      [id]
    );

    if (!result.rowCount || result.rowCount === 0) {
      return null;
    }

    const user = result.rows[0];
    return {
      id: user.id,
      email: user.email,
      role: user.role as 'admin' | 'viewer',
      createdAt: user.created_at,
      updatedAt: user.updated_at
    };
  }

  async refreshToken(token: string): Promise<string> {
    const payload = this.verifyToken(token);
    const user = await this.getUserById(payload.userId);
    if (!user) {
      throw new Error('User not found');
    }
    return this.generateToken(user);
  }

  async updatePassword(userId: string, oldPassword: string, newPassword: string): Promise<boolean> {
    const result = await query<UserRow>(
      'SELECT password_hash FROM users WHERE id = $1',
      [userId]
    );

    if (!result.rowCount || result.rowCount === 0) {
      throw new Error('User not found');
    }

    const user = result.rows[0];
    if (!user.password_hash) {
      throw new Error('User not found');
    }

    const isValid = await bcrypt.compare(oldPassword, user.password_hash);

    if (!isValid) {
      throw new Error('Current password is incorrect');
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await query(
      'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
      [newHash, userId]
    );

    return true;
  }
}

export const authService = new AuthService();

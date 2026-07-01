import { describe, it, expect, beforeEach } from 'vitest';
import { AuthService } from '../services/auth.service';

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService();
  });

  describe('generateToken', () => {
    it('should generate a valid JWT token', () => {
      const user = {
        id: 'test-id',
        email: 'test@example.com',
        role: 'admin' as const,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const token = authService.generateToken(user);
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);
    });
  });

  describe('verifyToken', () => {
    it('should verify a valid token', () => {
      const user = {
        id: 'test-id',
        email: 'test@example.com',
        role: 'admin' as const,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const token = authService.generateToken(user);
      const payload = authService.verifyToken(token);

      expect(payload.userId).toBe(user.id);
      expect(payload.email).toBe(user.email);
      expect(payload.role).toBe(user.role);
    });

    it('should throw on invalid token', () => {
      expect(() => authService.verifyToken('invalid-token')).toThrow();
    });

    it('should throw on malformed token', () => {
      expect(() => authService.verifyToken('abc.def.ghi')).toThrow();
    });
  });
});

import { describe, it, expect } from 'vitest';
import { schemas } from '../middleware/validation';

describe('Validation Schemas', () => {
  describe('login schema', () => {
    it('should validate correct login data', () => {
      const { error } = schemas.login.validate({
        email: 'test@example.com',
        password: 'password123'
      });
      expect(error).toBeUndefined();
    });

    it('should reject invalid email', () => {
      const { error } = schemas.login.validate({
        email: 'not-an-email',
        password: 'password123'
      });
      expect(error).toBeDefined();
    });

    it('should reject missing password', () => {
      const { error } = schemas.login.validate({
        email: 'test@example.com'
      });
      expect(error).toBeDefined();
    });
  });

  describe('createStream schema', () => {
    it('should validate correct stream data', () => {
      const { error } = schemas.createStream.validate({
        name: 'my-service',
        description: 'Test service',
        retentionDays: 30
      });
      expect(error).toBeUndefined();
    });

    it('should require name', () => {
      const { error } = schemas.createStream.validate({
        description: 'Test service'
      });
      expect(error).toBeDefined();
    });

    it('should enforce retention days range', () => {
      const { error } = schemas.createStream.validate({
        name: 'my-service',
        retentionDays: 500
      });
      expect(error).toBeDefined();
    });
  });

  describe('createAlert schema', () => {
    it('should validate correct alert data', () => {
      const { error } = schemas.createAlert.validate({
        name: 'High Error Rate',
        streamId: '550e8400-e29b-41d4-a716-446655440000',
        dslExpression: 'count(severity=error) > 10 in 5m',
        notificationTargets: [
          { type: 'webhook', endpoint: 'https://hooks.example.com/alerts' }
        ]
      });
      expect(error).toBeUndefined();
    });

    it('should require valid UUID for streamId', () => {
      const { error } = schemas.createAlert.validate({
        name: 'High Error Rate',
        streamId: 'not-a-uuid',
        dslExpression: 'count(severity=error) > 10 in 5m',
        notificationTargets: []
      });
      expect(error).toBeDefined();
    });

    it('should require at least one notification target', () => {
      const { error } = schemas.createAlert.validate({
        name: 'High Error Rate',
        streamId: '550e8400-e29b-41d4-a716-446655440000',
        dslExpression: 'count(severity=error) > 10 in 5m',
        notificationTargets: []
      });
      expect(error).toBeDefined();
    });
  });

  describe('createDashboard schema', () => {
    it('should validate dashboard with layout', () => {
      const { error } = schemas.createDashboard.validate({
        name: 'My Dashboard',
        layout: [
          { i: 'widget-1', x: 0, y: 0, w: 6, h: 4 }
        ]
      });
      expect(error).toBeUndefined();
    });

    it('should use default empty layout', () => {
      const { value } = schemas.createDashboard.validate({
        name: 'My Dashboard'
      });
      expect(value.layout).toEqual([]);
    });
  });

  describe('pagination schema', () => {
    it('should use default values', () => {
      const { value } = schemas.pagination.validate({});
      expect(value.page).toBe(1);
      expect(value.limit).toBe(50);
    });

    it('should accept valid pagination', () => {
      const { value } = schemas.pagination.validate({
        page: 2,
        limit: 100
      });
      expect(value.page).toBe(2);
      expect(value.limit).toBe(100);
    });

    it('should reject page less than 1', () => {
      const { error } = schemas.pagination.validate({
        page: 0
      });
      expect(error).toBeDefined();
    });
  });
});

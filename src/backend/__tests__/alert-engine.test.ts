import { describe, it, expect, beforeEach } from 'vitest';
import { AlertDSLEngine } from '../services/alert-engine';

describe('AlertDSLEngine', () => {
  let engine: AlertDSLEngine;

  beforeEach(() => {
    engine = new AlertDSLEngine();
  });

  describe('parse', () => {
    it('should parse count expression with severity', () => {
      const condition = engine.parse('count(severity=error) > 10 in 5m');
      expect(condition.type).toBe('count');
      expect(condition.expression).toContain('count');
    });

    it('should parse rate expression', () => {
      const condition = engine.parse('rate(severity=warn) > 0.5 in 10m');
      expect(condition.type).toBe('rate');
      expect(condition.expression).toContain('rate');
    });

    it('should parse simple threshold expression', () => {
      const condition = engine.parse('total > 100');
      expect(condition.type).toBe('threshold');
    });

    it('should throw on invalid expression', () => {
      expect(() => engine.parse('invalid expression')).toThrow();
    });
  });

  describe('evaluate', () => {
    it('should evaluate count condition correctly', () => {
      const condition = engine.parse('count(severity=error) > 0 in 5m');
      const events = [
        { severity: 'error', message: 'test', metadata: {}, timestamp: new Date() }
      ];

      const result = engine.evaluate(condition, events, 'stream1', 'rule1');
      expect(result.triggered).toBe(true);
      expect(result.value).toBe(1);
    });

    it('should not trigger when threshold not met', () => {
      const condition = engine.parse('count(severity=error) > 10 in 5m');
      const events = [
        { severity: 'error', message: 'test', metadata: {}, timestamp: new Date() }
      ];

      const result = engine.evaluate(condition, events, 'stream1', 'rule1');
      expect(result.triggered).toBe(false);
      expect(result.value).toBe(1);
    });

    it('should evaluate rate condition correctly', () => {
      const condition = engine.parse('rate(severity=error) > 0 in 1m');
      const events = [
        { severity: 'error', message: 'test', metadata: {}, timestamp: new Date() }
      ];

      const result = engine.evaluate(condition, events, 'stream1', 'rule1');
      expect(result.triggered).toBe(true);
    });

    it('should evaluate threshold condition correctly', () => {
      const condition = engine.parse('total > 5');
      const events = [
        { severity: 'info', message: 'test', metadata: {}, timestamp: new Date() },
        { severity: 'info', message: 'test', metadata: {}, timestamp: new Date() }
      ];

      const result = engine.evaluate(condition, events, 'stream1', 'rule1');
      expect(result.triggered).toBe(false);
      expect(result.value).toBe(2);
    });
  });

  describe('clearWindows', () => {
    it('should clear all sliding windows', () => {
      const condition = engine.parse('count(severity=error) > 0 in 5m');
      const events = [{ severity: 'error', message: 'test', metadata: {}, timestamp: new Date() }];

      engine.evaluate(condition, events, 'stream1', 'rule1');
      engine.clearWindows();

      const result = engine.evaluate(condition, events, 'stream1', 'rule1');
      expect(result.value).toBe(1);
    });
  });
});

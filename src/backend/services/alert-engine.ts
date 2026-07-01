import { NodeVM } from 'vm2';

export interface AlertCondition {
  type: 'count' | 'rate' | 'threshold';
  expression: string;
}

export interface AlertEvaluationResult {
  triggered: boolean;
  value: number;
  message: string;
  timestamp: Date;
}

export interface EventData {
  severity: string;
  message: string;
  metadata: Record<string, unknown>;
  timestamp: Date;
}

export class AlertDSLEngine {
  private slidingWindows: Map<string, { count: number; timestamps: number[] }> = new Map();

  parse(expression: string): AlertCondition {
    const trimmed = expression.trim().toLowerCase();

    const countMatch = trimmed.match(/^count\s*\(\s*severity\s*=\s*(\w+)\s*\)\s*(\>|<|>=|<=|==|!=)\s*(\d+)\s+in\s+(\d+)(ms|[smh])?$/);
    if (countMatch) {
      const severity = countMatch[1];
      const operator = countMatch[2];
      const threshold = parseInt(countMatch[3], 10);
      const duration = parseInt(countMatch[4], 10);
      const unit = countMatch[5] || 'm';

      const durationMs = this.unitToMs(duration, unit);

      return {
        type: 'count',
        expression: `count(severity=${severity}) ${operator} ${threshold} in ${durationMs}ms`
      };
    }

    const rateMatch = trimmed.match(/^rate\s*\(\s*severity\s*=\s*(\w+)\s*\)\s*(\>|<|>=|<=|==|!=)\s*(\d+\.?\d*)\s+in\s+(\d+)(ms|[smh])?$/);
    if (rateMatch) {
      const severity = rateMatch[1];
      const operator = rateMatch[2];
      const threshold = parseFloat(rateMatch[3]);
      const duration = parseInt(rateMatch[4], 10);
      const unit = rateMatch[5] || 'm';

      const durationMs = this.unitToMs(duration, unit);

      return {
        type: 'rate',
        expression: `rate(severity=${severity}) ${operator} ${threshold} in ${durationMs}ms`
      };
    }

    const simpleMatch = trimmed.match(/^(\w+)\s*(\>|<|>=|<=|==|!=)\s*(\d+)$/);
    if (simpleMatch) {
      return {
        type: 'threshold',
        expression: trimmed
      };
    }

    throw new Error(`Invalid DSL expression: ${expression}`);
  }

  evaluate(
    condition: AlertCondition,
    events: EventData[],
    streamId: string,
    ruleId: string
  ): AlertEvaluationResult {
    switch (condition.type) {
      case 'count':
        return this.evaluateCount(condition, events, streamId, ruleId);
      case 'rate':
        return this.evaluateRate(condition, events, streamId, ruleId);
      case 'threshold':
        return this.evaluateThreshold(condition, events);
      default:
        throw new Error(`Unknown condition type: ${condition.type}`);
    }
  }

  private evaluateCount(
    condition: AlertCondition,
    events: EventData[],
    streamId: string,
    ruleId: string
  ): AlertEvaluationResult {
    const parsed = this.parseExpression(condition.expression);
    const { severity, operator, threshold, windowMs } = parsed;

    const now = Date.now();
    const windowStart = now - windowMs;

    const key = `${streamId}:${ruleId}:${severity}`;
    let window = this.slidingWindows.get(key);

    if (!window) {
      window = { count: 0, timestamps: [] };
      this.slidingWindows.set(key, window);
    }

    const eventsInWindow = window.timestamps.filter((ts) => ts > windowStart);
    window.timestamps = eventsInWindow;

    for (const event of events) {
      const eventTime = new Date(event.timestamp).getTime();
      if (eventTime > windowStart && eventTime <= now) {
        if (severity === 'all' || event.severity.toLowerCase() === severity) {
          window.timestamps.push(eventTime);
        }
      }
    }

    window.count = window.timestamps.length;

    const triggered = this.compare(window.count, operator, threshold);

    return {
      triggered,
      value: window.count,
      message: triggered
        ? `Alert: ${window.count} ${severity === 'all' ? 'events' : severity + ' events'} in the last ${this.formatDuration(windowMs)} (threshold: ${operator} ${threshold})`
        : `Count: ${window.count} ${severity === 'all' ? 'events' : severity + ' events'} (threshold: ${operator} ${threshold})`,
      timestamp: new Date()
    };
  }

  private evaluateRate(
    condition: AlertCondition,
    events: EventData[],
    streamId: string,
    ruleId: string
  ): AlertEvaluationResult {
    const parsed = this.parseExpression(condition.expression);
    const { severity, operator, threshold, windowMs } = parsed;

    const now = Date.now();
    const windowStart = now - windowMs;

    const key = `${streamId}:${ruleId}:${severity}:rate`;
    let window = this.slidingWindows.get(key);

    if (!window) {
      window = { count: 0, timestamps: [] };
      this.slidingWindows.set(key, window);
    }

    const eventsInWindow = window.timestamps.filter((ts) => ts > windowStart);
    window.timestamps = eventsInWindow;

    for (const event of events) {
      const eventTime = new Date(event.timestamp).getTime();
      if (eventTime > windowStart && eventTime <= now) {
        if (severity === 'all' || event.severity.toLowerCase() === severity) {
          window.timestamps.push(eventTime);
        }
      }
    }

    const rate = window.timestamps.length / (windowMs / 1000);
    const triggered = this.compareRate(rate, operator, threshold);

    return {
      triggered,
      value: rate,
      message: triggered
        ? `Alert: Rate of ${rate.toFixed(3)} ${severity === 'all' ? 'events/sec' : severity + '/sec'} in the last ${this.formatDuration(windowMs)} (threshold: ${operator} ${threshold})`
        : `Rate: ${rate.toFixed(3)} ${severity === 'all' ? 'events/sec' : severity + '/sec'} (threshold: ${operator} ${threshold})`,
      timestamp: new Date()
    };
  }

  private evaluateThreshold(condition: AlertCondition, events: EventData[]): AlertEvaluationResult {
    const parsed = this.parseExpression(condition.expression);
    const { field, operator, threshold } = parsed;

    let value = 0;
    switch (field) {
      case 'total':
        value = events.length;
        break;
      case 'errors':
        value = events.filter((e) => ['error', 'fatal'].includes(e.severity.toLowerCase())).length;
        break;
      default:
        value = events.length;
    }

    const triggered = this.compare(value, operator, threshold);

    return {
      triggered,
      value,
      message: triggered
        ? `Alert: ${field} count ${operator} ${threshold} (current: ${value})`
        : `${field}: ${value} (threshold: ${operator} ${threshold})`,
      timestamp: new Date()
    };
  }

  private parseExpression(expression: string): {
    severity: string;
    operator: string;
    threshold: number;
    windowMs: number;
    field?: string;
  } {
    const countMatch = expression.match(/count\s*\(\s*severity\s*=\s*(\w+)\s*\)\s*(\>|<|>=|<=|==|!=)\s*(\d+)\s+in\s+(\d+)(ms|[smh])?/);
    if (countMatch) {
      const severity = countMatch[1];
      const operator = countMatch[2];
      const threshold = parseInt(countMatch[3], 10);
      const duration = parseInt(countMatch[4], 10);
      const unit = countMatch[5] || 'm';
      const windowMs = this.unitToMs(duration, unit);
      return { severity, operator, threshold, windowMs };
    }

    const rateMatch = expression.match(/rate\s*\(\s*severity\s*=\s*(\w+)\s*\)\s*(\>|<|>=|<=|==|!=)\s*(\d+\.?\d*)\s+in\s+(\d+)(ms|[smh])?/);
    if (rateMatch) {
      const severity = rateMatch[1];
      const operator = rateMatch[2];
      const threshold = parseFloat(rateMatch[3]);
      const duration = parseInt(rateMatch[4], 10);
      const unit = rateMatch[5] || 'm';
      const windowMs = this.unitToMs(duration, unit);
      return { severity, operator, threshold, windowMs };
    }

    const simpleMatch = expression.match(/(\w+)\s*(\>|<|>=|<=|==|!=)\s*(\d+)/);
    if (simpleMatch) {
      return {
        field: simpleMatch[1],
        operator: simpleMatch[2],
        threshold: parseInt(simpleMatch[3], 10),
        windowMs: 0,
        severity: 'all'
      };
    }

    throw new Error(`Cannot parse expression: ${expression}`);
  }

  private compare(value: number, operator: string, threshold: number): boolean {
    switch (operator) {
      case '>': return value > threshold;
      case '<': return value < threshold;
      case '>=': return value >= threshold;
      case '<=': return value <= threshold;
      case '==': return value === threshold;
      case '!=': return value !== threshold;
      default: return false;
    }
  }

  private compareRate(value: number, operator: string, threshold: number): boolean {
    return this.compare(value, operator, threshold);
  }

  private unitToMs(value: number, unit: string): number {
    switch (unit) {
      case 's': return value * 1000;
      case 'm': return value * 60 * 1000;
      case 'h': return value * 60 * 60 * 1000;
      case 'ms': return value;
      default: return value * 60 * 1000;
    }
  }

  private formatDuration(ms: number): string {
    if (ms >= 3600000) return `${ms / 3600000}h`;
    if (ms >= 60000) return `${ms / 60000}m`;
    if (ms >= 1000) return `${ms / 1000}s`;
    return `${ms}ms`;
  }

  clearWindows(): void {
    this.slidingWindows.clear();
  }

  clearWindow(streamId: string, ruleId: string): void {
    const keys = Array.from(this.slidingWindows.keys()).filter(
      (key) => key.startsWith(`${streamId}:${ruleId}:`)
    );
    for (const key of keys) {
      this.slidingWindows.delete(key);
    }
  }
}

export const alertEngine = new AlertDSLEngine();

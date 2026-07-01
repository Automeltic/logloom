import { v4 as uuidv4 } from 'uuid';
import { query } from '../db/pool.js';
import { alertEngine, type AlertEvaluationResult } from './alert-engine.js';
import { notificationService } from './notification.service.js';
import type { AlertRule, LogEvent, NotificationTarget } from '../../shared/types/index.js';

interface AlertRuleRow {
  id: string;
  name: string;
  stream_id: string;
  dsl_expression: string;
  enabled: boolean;
  notification_targets: NotificationTarget[];
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

interface CountRow {
  count: string;
}

interface NotificationRow {
  id: string;
  message: string;
  sent_at: Date;
  read: boolean;
}

export class AlertService {
  private activeAlerts: Map<string, { lastTriggered: Date; consecutiveCount: number }> = new Map();

  async create(
    name: string,
    streamId: string,
    dslExpression: string,
    notificationTargets: NotificationTarget[],
    createdBy: string
  ): Promise<AlertRule> {
    alertEngine.parse(dslExpression);

    const id = uuidv4();
    const result = await query<AlertRuleRow>(
      `INSERT INTO alert_rules (id, name, stream_id, dsl_expression, enabled, notification_targets, created_by)
       VALUES ($1, $2, $3, $4, true, $5, $6)
       RETURNING *`,
      [id, name, streamId, dslExpression, JSON.stringify(notificationTargets), createdBy]
    );
    return this.mapToAlertRule(result.rows[0]);
  }

  async findById(id: string): Promise<AlertRule | null> {
    const result = await query<AlertRuleRow>('SELECT * FROM alert_rules WHERE id = $1', [id]);
    if (!result.rowCount || result.rowCount === 0) {
      return null;
    }
    return this.mapToAlertRule(result.rows[0]);
  }

  async findAll(page: number = 1, limit: number = 50): Promise<{
    data: AlertRule[];
    total: number;
    page: number;
    limit: number;
  }> {
    const offset = (page - 1) * limit;
    const countResult = await query<CountRow>('SELECT COUNT(*) FROM alert_rules');
    const total = parseInt(countResult.rows[0].count, 10);

    const result = await query<AlertRuleRow>(
      'SELECT * FROM alert_rules ORDER BY created_at DESC LIMIT $1 OFFSET $2',
      [limit, offset]
    );

    return {
      data: result.rows.map((row) => this.mapToAlertRule(row)),
      total,
      page,
      limit
    };
  }

  async findByStream(streamId: string): Promise<AlertRule[]> {
    const result = await query<AlertRuleRow>(
      'SELECT * FROM alert_rules WHERE stream_id = $1 ORDER BY created_at DESC',
      [streamId]
    );
    return result.rows.map((row) => this.mapToAlertRule(row));
  }

  async update(
    id: string,
    updates: Partial<Pick<AlertRule, 'name' | 'dslExpression' | 'enabled' | 'notificationTargets'>>
  ): Promise<AlertRule | null> {
    if (updates.dslExpression) {
      alertEngine.parse(updates.dslExpression);
    }

    const setClauses: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (updates.name !== undefined) {
      setClauses.push(`name = $${paramIndex++}`);
      values.push(updates.name);
    }
    if (updates.dslExpression !== undefined) {
      setClauses.push(`dsl_expression = $${paramIndex++}`);
      values.push(updates.dslExpression);
    }
    if (updates.enabled !== undefined) {
      setClauses.push(`enabled = $${paramIndex++}`);
      values.push(updates.enabled);
    }
    if (updates.notificationTargets !== undefined) {
      setClauses.push(`notification_targets = $${paramIndex++}`);
      values.push(JSON.stringify(updates.notificationTargets));
    }

    if (setClauses.length === 0) {
      return this.findById(id);
    }

    setClauses.push('updated_at = NOW()');
    values.push(id);

    const result = await query<AlertRuleRow>(
      `UPDATE alert_rules SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    if (!result.rowCount || result.rowCount === 0) {
      return null;
    }

    if (updates.enabled === false) {
      const existing = await this.findById(id);
      if (existing) {
        alertEngine.clearWindow(existing.streamId, id);
      }
    }

    return this.mapToAlertRule(result.rows[0]);
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.findById(id);
    if (existing) {
      alertEngine.clearWindow(existing.streamId, id);
    }
    const result = await query('DELETE FROM alert_rules WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async evaluateEvent(event: LogEvent): Promise<void> {
    const rules = await this.findByStream(event.streamId);

    for (const rule of rules) {
      if (!rule.enabled) continue;

      try {
        const condition = alertEngine.parse(rule.dslExpression);
        const evalResult = alertEngine.evaluate(condition, [event], event.streamId, rule.id);

        if (evalResult.triggered) {
          await this.handleAlertTrigger(rule, evalResult);
        }
      } catch (err) {
        console.error(`Error evaluating alert rule ${rule.id}:`, err);
      }
    }
  }

  async evaluateBatch(events: LogEvent[], streamId: string): Promise<void> {
    const rules = await this.findByStream(streamId);

    for (const rule of rules) {
      if (!rule.enabled) continue;

      try {
        const condition = alertEngine.parse(rule.dslExpression);
        const evalResult = alertEngine.evaluate(condition, events, streamId, rule.id);

        if (evalResult.triggered) {
          await this.handleAlertTrigger(rule, evalResult);
        }
      } catch (err) {
        console.error(`Error evaluating alert rule ${rule.id}:`, err);
      }
    }
  }

  private async handleAlertTrigger(rule: AlertRule, evalResult: AlertEvaluationResult): Promise<void> {
    const alertKey = `${rule.id}`;
    const now = new Date();

    const existing = this.activeAlerts.get(alertKey);
    if (existing) {
      const timeSinceLastTrigger = now.getTime() - existing.lastTriggered.getTime();
      if (timeSinceLastTrigger < 60000) {
        return;
      }
    }

    this.activeAlerts.set(alertKey, {
      lastTriggered: now,
      consecutiveCount: (existing?.consecutiveCount || 0) + 1
    });

    if (rule.createdBy) {
      await query(
        `INSERT INTO notifications (id, alert_rule_id, user_id, message)
         VALUES ($1, $2, $3, $4)`,
        [uuidv4(), rule.id, rule.createdBy, evalResult.message]
      );
    }

    for (const target of rule.notificationTargets) {
      try {
        await notificationService.send(target, {
          title: `Alert: ${rule.name}`,
          body: evalResult.message,
          data: {
            ruleId: rule.id,
            streamId: rule.streamId,
            value: evalResult.value,
            timestamp: evalResult.timestamp.toISOString()
          }
        });
      } catch (err) {
        console.error(`Failed to send notification to ${target.type}:`, err);
      }
    }
  }

  async getHistory(ruleId: string, limit: number = 50): Promise<{
    data: Array<{ id: string; message: string; sentAt: Date; read: boolean }>;
    total: number;
  }> {
    const result = await query<NotificationRow>(
      `SELECT id, message, sent_at, read
       FROM notifications
       WHERE alert_rule_id = $1
       ORDER BY sent_at DESC
       LIMIT $2`,
      [ruleId, limit]
    );

    const countResult = await query<CountRow>(
      'SELECT COUNT(*) FROM notifications WHERE alert_rule_id = $1',
      [ruleId]
    );

    return {
      data: result.rows.map((row) => ({
        id: row.id,
        message: row.message,
        sentAt: row.sent_at,
        read: row.read
      })),
      total: parseInt(countResult.rows[0].count, 10)
    };
  }

  private mapToAlertRule(row: AlertRuleRow): AlertRule {
    return {
      id: row.id,
      name: row.name,
      streamId: row.stream_id,
      dslExpression: row.dsl_expression,
      enabled: row.enabled,
      notificationTargets: row.notification_targets,
      createdBy: row.created_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}

export const alertService = new AlertService();

import { v4 as uuidv4 } from 'uuid';
import { query, transaction } from '../db/pool.js';
import type { Stream, LogEvent, PaginatedResponse } from '../../shared/types/index.js';

export class StreamService {
  async create(name: string, description: string, ownerId: string, retentionDays: number = 30): Promise<Stream> {
    const id = uuidv4();
    const result = await query(
      `INSERT INTO streams (id, name, description, owner_id, retention_days)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [id, name, description, ownerId, retentionDays]
    );
    return this.mapToStream(result.rows[0]);
  }

  async findById(id: string): Promise<Stream | null> {
    const result = await query('SELECT * FROM streams WHERE id = $1', [id]);
    if (!result.rowCount || result.rowCount === 0) {
      return null;
    }
    return this.mapToStream(result.rows[0]);
  }

  async findAll(page: number = 1, limit: number = 50): Promise<PaginatedResponse<Stream>> {
    const offset = (page - 1) * limit;
    const countResult = await query('SELECT COUNT(*) FROM streams');
    const total = parseInt(countResult.rows[0].count, 10);

    const result = await query(
      'SELECT * FROM streams ORDER BY created_at DESC LIMIT $1 OFFSET $2',
      [limit, offset]
    );

    return {
      data: result.rows.map(this.mapToStream),
      total,
      page,
      limit
    };
  }

  async findByOwner(ownerId: string): Promise<Stream[]> {
    const result = await query('SELECT * FROM streams WHERE owner_id = $1 ORDER BY created_at DESC', [ownerId]);
    return result.rows.map(this.mapToStream);
  }

  async update(id: string, updates: Partial<Pick<Stream, 'name' | 'description' | 'retentionDays'>>): Promise<Stream | null> {
    const setClauses: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (updates.name !== undefined) {
      setClauses.push(`name = $${paramIndex++}`);
      values.push(updates.name);
    }
    if (updates.description !== undefined) {
      setClauses.push(`description = $${paramIndex++}`);
      values.push(updates.description);
    }
    if (updates.retentionDays !== undefined) {
      setClauses.push(`retention_days = $${paramIndex++}`);
      values.push(updates.retentionDays);
    }

    if (setClauses.length === 0) {
      return this.findById(id);
    }

    setClauses.push('updated_at = NOW()');
    values.push(id);

    const result = await query(
      `UPDATE streams SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    if (!result.rowCount || result.rowCount === 0) {
      return null;
    }
    return this.mapToStream(result.rows[0]);
  }

  async delete(id: string): Promise<boolean> {
    const result = await query('DELETE FROM streams WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async ingestEvent(streamId: string, event: Omit<LogEvent, 'id' | 'streamId' | 'createdAt'>): Promise<LogEvent> {
    const id = uuidv4();
    const result = await query(
      `INSERT INTO log_events (id, stream_id, timestamp, severity, message, metadata)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [id, streamId, event.timestamp, event.severity, event.message, JSON.stringify(event.metadata)]
    );
    return this.mapToLogEvent(result.rows[0]);
  }

  async ingestBatch(streamId: string, events: Omit<LogEvent, 'id' | 'streamId' | 'createdAt'>[]): Promise<LogEvent[]> {
    return transaction(async (client) => {
      const insertedEvents: LogEvent[] = [];
      for (const event of events) {
        const id = uuidv4();
        const result = await client.query(
          `INSERT INTO log_events (id, stream_id, timestamp, severity, message, metadata)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING *`,
          [id, streamId, event.timestamp, event.severity, event.message, JSON.stringify(event.metadata)]
        );
        insertedEvents.push(this.mapToLogEvent(result.rows[0]));
      }
      return insertedEvents;
    });
  }

  async getEvents(
    streamId: string,
    options: {
      severity?: string[];
      from?: Date;
      to?: Date;
      search?: string;
      limit?: number;
      cursor?: string;
    } = {}
  ): Promise<PaginatedResponse<LogEvent>> {
    const limit = options.limit || 50;
    const conditions: string[] = ['stream_id = $1'];
    const values: unknown[] = [streamId];
    let paramIndex = 2;

    if (options.severity && options.severity.length > 0) {
      conditions.push(`severity = ANY($${paramIndex++})`);
      values.push(options.severity);
    }

    if (options.from) {
      conditions.push(`timestamp >= $${paramIndex++}`);
      values.push(options.from);
    }

    if (options.to) {
      conditions.push(`timestamp <= $${paramIndex++}`);
      values.push(options.to);
    }

    if (options.search) {
      conditions.push(`message ILIKE $${paramIndex++}`);
      values.push(`%${options.search}%`);
    }

    if (options.cursor) {
      conditions.push(`timestamp < $${paramIndex++}`);
      values.push(options.cursor);
    }

    const whereClause = conditions.join(' AND ');
    const countResult = await query(
      `SELECT COUNT(*) FROM log_events WHERE ${whereClause}`,
      values
    );
    const total = parseInt(countResult.rows[0].count, 10);

    values.push(limit);
    const result = await query(
      `SELECT * FROM log_events WHERE ${whereClause}
       ORDER BY timestamp DESC
       LIMIT $${paramIndex}`,
      values
    );

    return {
      data: result.rows.map(this.mapToLogEvent),
      total,
      page: 1,
      limit,
      nextCursor: result.rows.length > 0 ? result.rows[result.rows.length - 1].timestamp : undefined
    };
  }

  async getEventStats(streamId: string, from: Date, to: Date): Promise<{
    total: number;
    bySeverity: Record<string, number>;
    byMinute: Array<{ timestamp: Date; count: number; errorRate: number }>;
  }> {
    const result = await query(
      `SELECT
         DATE_TRUNC('minute', timestamp) as minute,
         severity,
         COUNT(*) as count
       FROM log_events
       WHERE stream_id = $1 AND timestamp >= $2 AND timestamp <= $3
       GROUP BY minute, severity
       ORDER BY minute`,
      [streamId, from, to]
    );

    const byMinuteMap = new Map<string, { timestamp: Date; total: number; errors: number }>();

    for (const row of result.rows) {
      const minute = row.minute;
      if (!byMinuteMap.has(minute)) {
        byMinuteMap.set(minute, { timestamp: minute, total: 0, errors: 0 });
      }
      const entry = byMinuteMap.get(minute)!;
      entry.total += parseInt(row.count, 10);
      if (['error', 'fatal'].includes(row.severity)) {
        entry.errors += parseInt(row.count, 10);
      }
    }

    const byMinute = Array.from(byMinuteMap.values()).map((entry) => ({
      timestamp: entry.timestamp,
      count: entry.total,
      errorRate: entry.total > 0 ? entry.errors / entry.total : 0
    }));

    const bySeverity: Record<string, number> = {};
    let total = 0;
    for (const row of result.rows) {
      const count = parseInt(row.count, 10);
      bySeverity[row.severity] = (bySeverity[row.severity] || 0) + count;
      total += count;
    }

    return { total, bySeverity, byMinute };
  }

  async purgeOldEvents(streamId: string, olderThan: Date): Promise<number> {
    const result = await query(
      'DELETE FROM log_events WHERE stream_id = $1 AND timestamp < $2',
      [streamId, olderThan]
    );
    return result.rowCount ?? 0;
  }

  private mapToStream(row: unknown): Stream {
    const r = row as Record<string, unknown>;
    return {
      id: r.id as string,
      name: r.name as string,
      description: r.description as string,
      ownerId: r.owner_id as string,
      retentionDays: r.retention_days as number,
      createdAt: r.created_at as Date,
      updatedAt: r.updated_at as Date
    };
  }

  private mapToLogEvent(row: unknown): LogEvent {
    const r = row as Record<string, unknown>;
    return {
      id: r.id as string,
      streamId: r.stream_id as string,
      timestamp: r.timestamp as Date,
      severity: r.severity as LogEvent['severity'],
      message: r.message as string,
      metadata: r.metadata as Record<string, unknown>,
      createdAt: r.created_at as Date
    };
  }
}

export const streamService = new StreamService();

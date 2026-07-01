import bcrypt from 'bcryptjs';
import { query } from './pool.js';
import { v4 as uuidv4 } from 'uuid';

interface ReturningId {
  id: string;
}

export async function seed(): Promise<void> {
  console.log('Seeding database...');

  const adminPassword = await bcrypt.hash('admin123', 10);
  const viewerPassword = await bcrypt.hash('viewer123', 10);

  const adminResult = await query<ReturningId>(
    `INSERT INTO users (id, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
     RETURNING id`,
    [uuidv4(), 'admin@logloom.io', adminPassword, 'admin']
  );

  const viewerResult = await query<ReturningId>(
    `INSERT INTO users (id, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
     RETURNING id`,
    [uuidv4(), 'viewer@logloom.io', viewerPassword, 'viewer']
  );

  const adminId = adminResult.rows[0]?.id || uuidv4();
  const viewerId = viewerResult.rows[0]?.id || uuidv4();

  const streamResult = await query<ReturningId>(
    `INSERT INTO streams (id, name, description, owner_id, retention_days)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [uuidv4(), 'auth-service', 'Authentication and authorization service logs', adminId, 30]
  );

  const streamId = streamResult.rows[0]?.id || uuidv4();

  await query(
    `INSERT INTO streams (id, name, description, owner_id, retention_days)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT DO NOTHING`,
    [uuidv4(), 'api-gateway', 'API Gateway request logs', adminId, 30]
  );

  await query(
    `INSERT INTO streams (id, name, description, owner_id, retention_days)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT DO NOTHING`,
    [uuidv4(), 'payment-service', 'Payment processing service logs', adminId, 60]
  );

  await query(
    `INSERT INTO alert_rules (id, name, stream_id, dsl_expression, enabled, notification_targets, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT DO NOTHING`,
    [
      uuidv4(),
      'High Error Rate',
      streamId,
      'count(severity=error) > 10 in 5m',
      true,
      JSON.stringify([{ type: 'webhook', endpoint: 'https://hooks.example.com/alerts' }]),
      adminId
    ]
  );

  const dashboardResult = await query<ReturningId>(
    `INSERT INTO dashboards (id, name, owner_id, layout)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [
      uuidv4(),
      'Main Dashboard',
      adminId,
      JSON.stringify([
        { i: 'heatmap-1', x: 0, y: 0, w: 6, h: 4, minW: 2, minH: 2 },
        { i: 'trend-1', x: 6, y: 0, w: 6, h: 4, minW: 2, minH: 2 },
        { i: 'timeline-1', x: 0, y: 4, w: 12, h: 4, minW: 4, minH: 2 }
      ])
    ]
  );

  const dashboardId = dashboardResult.rows[0]?.id;

  if (dashboardId) {
    await query(
      `INSERT INTO widgets (id, dashboard_id, type, title, config, position)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING`,
      [
        uuidv4(),
        dashboardId,
        'heatmap',
        'Error Heatmap',
        JSON.stringify({ streamId, timeRange: { type: 'relative', value: 60 } }),
        { i: 'heatmap-1', x: 0, y: 0, w: 6, h: 4 }
      ]
    );

    await query(
      `INSERT INTO widgets (id, dashboard_id, type, title, config, position)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING`,
      [
        uuidv4(),
        dashboardId,
        'trend',
        'Error Rate Trend',
        JSON.stringify({ streamId, timeRange: { type: 'relative', value: 60 }, chartType: 'line' }),
        { i: 'trend-1', x: 6, y: 0, w: 6, h: 4 }
      ]
    );

    await query(
      `INSERT INTO widgets (id, dashboard_id, type, title, config, position)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING`,
      [
        uuidv4(),
        dashboardId,
        'timeline',
        'Recent Events',
        JSON.stringify({ streamId, limit: 100 }),
        { i: 'timeline-1', x: 0, y: 4, w: 12, h: 4 }
      ]
    );
  }

  console.log('Database seeding completed');
  console.log('Admin credentials: admin@logloom.io / admin123');
  console.log('Viewer credentials: viewer@logloom.io / viewer123');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seeding failed:', err);
      process.exit(1);
    });
}

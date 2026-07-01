import { Router, Request, Response } from 'express';
import { query } from '../db/pool.js';
import { notificationService } from '../services/notification.service.js';
import { validate, schemas } from '../middleware/validation.js';
import { authenticate } from '../middleware/auth.js';

interface NotificationRow {
  id: string;
  alert_rule_id: string;
  alert_name: string;
  message: string;
  read: boolean;
  sent_at: Date;
}

const router = Router();

router.use(authenticate);

router.get('/', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string, 10) || 50;
    const result = await query<NotificationRow>(
      `SELECT n.*, a.name as alert_name
       FROM notifications n
       JOIN alert_rules a ON n.alert_rule_id = a.id
       WHERE n.user_id = $1
       ORDER BY n.sent_at DESC
       LIMIT $2`,
      [req.user!.userId, limit]
    );

    res.json({
      success: true,
      data: result.rows.map((row) => ({
        id: row.id,
        alertRuleId: row.alert_rule_id,
        alertName: row.alert_name,
        message: row.message,
        read: row.read,
        sentAt: row.sent_at
      }))
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to list notifications' });
  }
});

router.put('/:id/read', async (req: Request, res: Response) => {
  try {
    await query(
      'UPDATE notifications SET read = true WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user!.userId]
    );
    res.json({ success: true, message: 'Notification marked as read' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to mark notification as read' });
  }
});

router.post('/subscribe', validate(schemas.pushSubscription), async (req: Request, res: Response) => {
  try {
    const { endpoint, keys } = req.body;
    await notificationService.subscribe(req.user!.userId, endpoint, keys);
    res.json({ success: true, message: 'Push subscription saved' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to save subscription' });
  }
});

router.delete('/subscribe', async (req: Request, res: Response) => {
  try {
    const { endpoint } = req.body;
    await notificationService.unsubscribe(req.user!.userId, endpoint);
    res.json({ success: true, message: 'Push subscription removed' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to remove subscription' });
  }
});

router.get('/vapid-key', (req: Request, res: Response) => {
  const publicKey = notificationService.getVapidPublicKey();
  if (!publicKey) {
    res.status(503).json({ success: false, error: 'Push notifications not configured' });
    return;
  }
  res.json({ success: true, data: { publicKey } });
});

export default router;

import webpush from 'web-push';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db/pool.js';
import { config } from '../config/index.js';
import type { NotificationTarget } from '../../shared/types/index.js';

interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export class NotificationService {
  constructor() {
    if (config.vapid.publicKey && config.vapid.privateKey) {
      webpush.setVapidDetails(
        config.vapid.subject || 'mailto:admin@logloom.io',
        config.vapid.publicKey,
        config.vapid.privateKey
      );
    }
  }

  async send(target: NotificationTarget, payload: PushPayload): Promise<boolean> {
    switch (target.type) {
      case 'webpush':
        return this.sendWebPush(target, payload);
      case 'webhook':
        return this.sendWebhook(target, payload);
      case 'email':
        return this.sendEmail(target, payload);
      default:
        console.warn(`Unknown notification target type: ${target.type}`);
        return false;
    }
  }

  private async sendWebPush(target: NotificationTarget, payload: PushPayload): Promise<boolean> {
    try {
      const subscriptions = await this.getPushSubscriptions(target.endpoint);

      for (const subscription of subscriptions) {
        try {
          await webpush.sendNotification(
            {
              endpoint: subscription.endpoint,
              keys: subscription.keys
            },
            JSON.stringify(payload)
          );
        } catch (err) {
          console.error('Failed to send web push notification:', err);
          if ((err as { statusCode?: number }).statusCode === 404 || (err as { statusCode?: number }).statusCode === 410) {
            await this.removePushSubscription(subscription.endpoint);
          }
        }
      }
      return true;
    } catch (err) {
      console.error('WebPush error:', err);
      return false;
    }
  }

  private async sendWebhook(target: NotificationTarget, payload: PushPayload): Promise<boolean> {
    try {
      const response = await fetch(target.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'LogLoom/1.0'
        },
        body: JSON.stringify(payload)
      });
      return response.ok;
    } catch (err) {
      console.error('Webhook error:', err);
      return false;
    }
  }

  private async sendEmail(target: NotificationTarget, payload: PushPayload): Promise<boolean> {
    console.log(`[Email] To: ${target.endpoint}, Subject: ${payload.title}, Body: ${payload.body}`);
    return true;
  }

  async subscribe(userId: string, endpoint: string, keys: { p256dh: string; auth: string }): Promise<void> {
    await query(
      `INSERT INTO push_subscriptions (id, user_id, endpoint, keys)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, endpoint) DO UPDATE SET keys = EXCLUDED.keys`,
      [uuidv4(), userId, endpoint, JSON.stringify(keys)]
    );
  }

  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await query(
      'DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2',
      [userId, endpoint]
    );
  }

  private async getPushSubscriptions(endpoint: string): Promise<Array<{ endpoint: string; keys: { p256dh: string; auth: string } }>> {
    const result = await query(
      'SELECT endpoint, keys FROM push_subscriptions WHERE endpoint = $1',
      [endpoint]
    );
    return result.rows.map((row) => ({
      endpoint: row.endpoint,
      keys: row.keys as { p256dh: string; auth: string }
    }));
  }

  private async removePushSubscription(endpoint: string): Promise<void> {
    await query('DELETE FROM push_subscriptions WHERE endpoint = $1', [endpoint]);
  }

  getVapidPublicKey(): string | null {
    return config.vapid.publicKey || null;
  }
}

export const notificationService = new NotificationService();

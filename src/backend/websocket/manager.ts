import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config/index.js';
import { authService } from '../services/auth.service.js';
import { streamService } from '../services/stream.service.js';
import { alertService } from '../services/alert.service.js';
import { processorService } from '../services/processor.service.js';
import { redisService } from '../services/redis.service.js';
import type { AuthPayload, WebSocketMessage, LogEvent } from '../../shared/types/index.js';

interface AuthenticatedWebSocket extends WebSocket {
  userId?: string;
  userEmail?: string;
  userRole?: string;
  streamIds?: string[];
  isAlive?: boolean;
}

export class WebSocketManager {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, AuthenticatedWebSocket> = new Map();
  private streamSubscriptions: Map<string, Set<string>> = new Map();

  initialize(server: Server): void {
    this.wss = new WebSocketServer({
      server,
      path: '/ws',
      maxPayload: config.server.wsMaxPayload
    });

    this.wss.on('connection', (ws: AuthenticatedWebSocket, req) => {
      this.handleConnection(ws, req);
    });

    this.wss.on('error', (err) => {
      console.error('WebSocket server error:', err);
    });

    console.log(`WebSocket server initialized on path /ws`);
  }

  private async handleConnection(ws: AuthenticatedWebSocket, req: { url?: string }): Promise<void> {
    const clientId = uuidv4();
    ws.isAlive = true;
    this.clients.set(clientId, ws);

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString()) as WebSocketMessage;
        await this.handleMessage(ws, clientId, message);
      } catch (err) {
        this.sendError(ws, 'Invalid message format');
      }
    });

    ws.on('close', () => {
      this.handleDisconnect(clientId);
    });

    ws.on('error', (err) => {
      console.error(`WebSocket client ${clientId} error:`, err);
      this.handleDisconnect(clientId);
    });

    const pingInterval = setInterval(() => {
      if (ws.isAlive === false) {
        ws.terminate();
        return;
      }
      ws.isAlive = false;
      ws.ping();
    }, 30000);

    ws.on('close', () => {
      clearInterval(pingInterval);
    });

    this.send(ws, {
      type: 'connected',
      payload: { clientId }
    });
  }

  private async handleMessage(ws: AuthenticatedWebSocket, clientId: string, message: WebSocketMessage): Promise<void> {
    switch (message.type) {
      case 'auth':
        await this.handleAuth(ws, clientId, message.payload as { token: string });
        break;
      case 'subscribe':
        await this.handleSubscribe(ws, clientId, message.payload as { streamIds: string[] });
        break;
      case 'unsubscribe':
        await this.handleUnsubscribe(ws, clientId, message.payload as { streamIds: string[] });
        break;
      case 'event':
        await this.handleEvent(ws, clientId, message.payload as {
          streamId: string;
          events: Array<{
            timestamp: string;
            severity: string;
            message: string;
            metadata?: Record<string, unknown>;
          }>;
        });
        break;
      case 'ping':
        this.send(ws, { type: 'pong', payload: {} });
        break;
      default:
        this.sendError(ws, `Unknown message type: ${message.type}`);
    }
  }

  private async handleAuth(ws: AuthenticatedWebSocket, clientId: string, payload: { token: string }): Promise<void> {
    try {
      const authPayload = authService.verifyToken(payload.token);

      const wsClient = this.clients.get(clientId);
      if (wsClient) {
        wsClient.userId = authPayload.userId;
        wsClient.userEmail = authPayload.email;
        wsClient.userRole = authPayload.role;
        wsClient.streamIds = [];
      }

      this.send(ws, {
        type: 'auth_success',
        payload: {
          userId: authPayload.userId,
          email: authPayload.email,
          role: authPayload.role
        }
      });
    } catch (err) {
      this.sendError(ws, 'Authentication failed');
    }
  }

  private async handleSubscribe(ws: AuthenticatedWebSocket, clientId: string, payload: { streamIds: string[] }): Promise<void> {
    const wsClient = this.clients.get(clientId);
    if (!wsClient?.userId) {
      this.sendError(ws, 'Not authenticated');
      return;
    }

    for (const streamId of payload.streamIds) {
      if (!this.streamSubscriptions.has(streamId)) {
        this.streamSubscriptions.set(streamId, new Set());
        await redisService.subscribe(`stream:${streamId}`, (message) => {
          this.broadcastToSubscribers(streamId, {
            type: 'stream_event',
            payload: JSON.parse(message)
          });
        });
      }
      this.streamSubscriptions.get(streamId)!.add(clientId);
      wsClient.streamIds?.push(streamId);
    }

    this.send(ws, {
      type: 'subscribed',
      payload: { streamIds: payload.streamIds }
    });
  }

  private async handleUnsubscribe(ws: AuthenticatedWebSocket, clientId: string, payload: { streamIds: string[] }): Promise<void> {
    const wsClient = this.clients.get(clientId);
    if (!wsClient?.userId) {
      this.sendError(ws, 'Not authenticated');
      return;
    }

    for (const streamId of payload.streamIds) {
      const subscribers = this.streamSubscriptions.get(streamId);
      if (subscribers) {
        subscribers.delete(clientId);
        if (subscribers.size === 0) {
          this.streamSubscriptions.delete(streamId);
          await redisService.unsubscribe(`stream:${streamId}`);
        }
      }
      wsClient.streamIds = wsClient.streamIds?.filter((id) => id !== streamId);
    }

    this.send(ws, {
      type: 'unsubscribed',
      payload: { streamIds: payload.streamIds }
    });
  }

  private async handleEvent(
    ws: AuthenticatedWebSocket,
    clientId: string,
    payload: {
      streamId: string;
      events: Array<{
        timestamp: string;
        severity: string;
        message: string;
        metadata?: Record<string, unknown>;
      }>;
    }
  ): Promise<void> {
    const wsClient = this.clients.get(clientId);
    if (!wsClient?.userId) {
      this.sendError(ws, 'Not authenticated');
      return;
    }

    const stream = await streamService.findById(payload.streamId);
    if (!stream) {
      this.sendError(ws, 'Stream not found');
      return;
    }

    const events: LogEvent[] = [];
    for (const eventData of payload.events) {
      const event = await streamService.ingestEvent(payload.streamId, {
        timestamp: new Date(eventData.timestamp),
        severity: eventData.severity as LogEvent['severity'],
        message: eventData.message,
        metadata: eventData.metadata || {}
      });
      events.push(event);
    }

    await redisService.publish(`stream:${payload.streamId}`, JSON.stringify({ events }));

    await alertService.evaluateBatch(events, payload.streamId);
  }

  private async handleDisconnect(clientId: string): Promise<void> {
    const ws = this.clients.get(clientId);
    if (ws?.streamIds) {
      for (const streamId of ws.streamIds) {
        const subscribers = this.streamSubscriptions.get(streamId);
        if (subscribers) {
          subscribers.delete(clientId);
          if (subscribers.size === 0) {
            this.streamSubscriptions.delete(streamId);
            await redisService.unsubscribe(`stream:${streamId}`);
          }
        }
      }
    }
    this.clients.delete(clientId);
  }

  private broadcastToSubscribers(streamId: string, message: WebSocketMessage): void {
    const subscribers = this.streamSubscriptions.get(streamId);
    if (!subscribers) return;

    const messageStr = JSON.stringify(message);
    for (const clientId of subscribers) {
      const ws = this.clients.get(clientId);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(messageStr);
      }
    }
  }

  private send(ws: WebSocket, message: WebSocketMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private sendError(ws: WebSocket, error: string): void {
    this.send(ws, {
      type: 'error',
      payload: { error }
    });
  }

  getClientCount(): number {
    return this.clients.size;
  }

  getStreamSubscriberCount(streamId: string): number {
    return this.streamSubscriptions.get(streamId)?.size || 0;
  }

  close(): void {
    for (const [clientId, ws] of this.clients) {
      ws.terminate();
    }
    this.clients.clear();
    this.streamSubscriptions.clear();
    this.wss?.close();
  }
}

export const wsManager = new WebSocketManager();

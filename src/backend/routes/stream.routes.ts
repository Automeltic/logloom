import { Router, Request, Response } from 'express';
import { streamService } from '../services/stream.service.js';
import { validate, schemas } from '../middleware/validation.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.post('/', validate(schemas.createStream), async (req: Request, res: Response) => {
  try {
    const { name, description, retentionDays } = req.body;
    const stream = await streamService.create(name, description || '', req.user!.userId, retentionDays);
    res.status(201).json({ success: true, data: stream });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create stream';
    res.status(400).json({ success: false, error: message });
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string, 10) || 1;
    const limit = parseInt(req.query.limit as string, 10) || 50;
    const result = await streamService.findAll(page, limit);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to list streams' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const stream = await streamService.findById(req.params.id);
    if (!stream) {
      res.status(404).json({ success: false, error: 'Stream not found' });
      return;
    }
    res.json({ success: true, data: stream });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to get stream' });
  }
});

router.put('/:id', validate(schemas.updateStream), async (req: Request, res: Response) => {
  try {
    const { name, description, retentionDays } = req.body;
    const stream = await streamService.update(req.params.id, { name, description, retentionDays });
    if (!stream) {
      res.status(404).json({ success: false, error: 'Stream not found' });
      return;
    }
    res.json({ success: true, data: stream });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update stream' });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await streamService.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Stream not found' });
      return;
    }
    res.json({ success: true, message: 'Stream deleted' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete stream' });
  }
});

router.get('/:id/events', validate(schemas.queryEvents), async (req: Request, res: Response) => {
  try {
    const { severity, from, to, search, limit, cursor } = req.query;

    const severities = severity
      ? (Array.isArray(severity) ? (severity as string[]).filter((s): s is string => typeof s === 'string') : [severity as string])
      : undefined;

    const result = await streamService.getEvents(req.params.id, {
      severity: severities,
      from: from ? new Date(from as string) : undefined,
      to: to ? new Date(to as string) : undefined,
      search: search as string,
      limit: limit ? parseInt(limit as string, 10) : 50,
      cursor: cursor as string
    });

    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to get events' });
  }
});

router.post('/:id/events', async (req: Request, res: Response) => {
  try {
    const { events } = req.body;
    if (!Array.isArray(events) || events.length === 0) {
      res.status(400).json({ success: false, error: 'Events array is required' });
      return;
    }

    const validSeverities = ['debug', 'info', 'warn', 'error', 'fatal'] as const;
    const parsedEvents = events.map((e: { timestamp: string; severity: string; message: string; metadata?: Record<string, unknown> }) => ({
      timestamp: new Date(e.timestamp),
      severity: validSeverities.includes(e.severity as typeof validSeverities[number]) ? e.severity as typeof validSeverities[number] : 'info',
      message: e.message,
      metadata: e.metadata || {}
    }));

    const ingestedEvents = await streamService.ingestBatch(req.params.id, parsedEvents);
    res.status(201).json({ success: true, data: ingestedEvents });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to ingest events';
    res.status(400).json({ success: false, error: message });
  }
});

router.delete('/:id/events', async (req: Request, res: Response) => {
  try {
    const { olderThan } = req.query;
    if (!olderThan) {
      res.status(400).json({ success: false, error: 'olderThan date is required' });
      return;
    }

    const count = await streamService.purgeOldEvents(req.params.id, new Date(olderThan as string));
    res.json({ success: true, data: { deleted: count } });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to purge events' });
  }
});

router.get('/:id/stats', async (req: Request, res: Response) => {
  try {
    const { from, to } = req.query;
    if (!from || !to) {
      res.status(400).json({ success: false, error: 'from and to dates are required' });
      return;
    }

    const stats = await streamService.getEventStats(
      req.params.id,
      new Date(from as string),
      new Date(to as string)
    );
    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to get stats' });
  }
});

export default router;

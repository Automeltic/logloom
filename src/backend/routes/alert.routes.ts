import { Router, Request, Response } from 'express';
import { alertService } from '../services/alert.service.js';
import { validate, schemas } from '../middleware/validation.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.post('/', validate(schemas.createAlert), async (req: Request, res: Response) => {
  try {
    const { name, streamId, dslExpression, notificationTargets } = req.body;
    const alert = await alertService.create(
      name,
      streamId,
      dslExpression,
      notificationTargets,
      req.user!.userId
    );
    res.status(201).json({ success: true, data: alert });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create alert rule';
    res.status(400).json({ success: false, error: message });
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string, 10) || 1;
    const limit = parseInt(req.query.limit as string, 10) || 50;
    const result = await alertService.findAll(page, limit);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to list alert rules' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const alert = await alertService.findById(req.params.id);
    if (!alert) {
      res.status(404).json({ success: false, error: 'Alert rule not found' });
      return;
    }
    res.json({ success: true, data: alert });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to get alert rule' });
  }
});

router.put('/:id', validate(schemas.updateAlert), async (req: Request, res: Response) => {
  try {
    const { name, dslExpression, enabled, notificationTargets } = req.body;
    const alert = await alertService.update(req.params.id, {
      name,
      dslExpression,
      enabled,
      notificationTargets
    });
    if (!alert) {
      res.status(404).json({ success: false, error: 'Alert rule not found' });
      return;
    }
    res.json({ success: true, data: alert });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update alert rule';
    res.status(400).json({ success: false, error: message });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await alertService.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Alert rule not found' });
      return;
    }
    res.json({ success: true, message: 'Alert rule deleted' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete alert rule' });
  }
});

router.get('/:id/history', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string, 10) || 50;
    const result = await alertService.getHistory(req.params.id, limit);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to get alert history' });
  }
});

export default router;

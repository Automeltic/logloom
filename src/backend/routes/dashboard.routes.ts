import { Router, Request, Response } from 'express';
import { dashboardService } from '../services/dashboard.service.js';
import { validate, schemas } from '../middleware/validation.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.post('/', validate(schemas.createDashboard), async (req: Request, res: Response) => {
  try {
    const { name, layout } = req.body;
    const dashboard = await dashboardService.create(name, req.user!.userId, layout || []);
    res.status(201).json({ success: true, data: dashboard });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create dashboard';
    res.status(400).json({ success: false, error: message });
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const dashboards = await dashboardService.findByOwner(req.user!.userId);
    res.json({ success: true, data: dashboards });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to list dashboards' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const dashboard = await dashboardService.findById(req.params.id);
    if (!dashboard) {
      res.status(404).json({ success: false, error: 'Dashboard not found' });
      return;
    }

    const widgets = await dashboardService.getWidgets(req.params.id);
    res.json({ success: true, data: { ...dashboard, widgets } });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to get dashboard' });
  }
});

router.put('/:id', validate(schemas.updateDashboard), async (req: Request, res: Response) => {
  try {
    const { name, layout } = req.body;
    const dashboard = await dashboardService.update(req.params.id, { name, layout });
    if (!dashboard) {
      res.status(404).json({ success: false, error: 'Dashboard not found' });
      return;
    }
    res.json({ success: true, data: dashboard });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update dashboard' });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await dashboardService.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Dashboard not found' });
      return;
    }
    res.json({ success: true, message: 'Dashboard deleted' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete dashboard' });
  }
});

router.post('/:id/widgets', validate(schemas.createWidget), async (req: Request, res: Response) => {
  try {
    const { type, title, config, position } = req.body;
    const widget = await dashboardService.addWidget(req.params.id, { type, title, config, position });
    res.status(201).json({ success: true, data: widget });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to add widget';
    res.status(400).json({ success: false, error: message });
  }
});

router.put('/widgets/:widgetId', validate(schemas.updateWidget), async (req: Request, res: Response) => {
  try {
    const { title, config, position } = req.body;
    const widget = await dashboardService.updateWidget(req.params.widgetId, { title, config, position });
    if (!widget) {
      res.status(404).json({ success: false, error: 'Widget not found' });
      return;
    }
    res.json({ success: true, data: widget });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update widget' });
  }
});

router.delete('/widgets/:widgetId', async (req: Request, res: Response) => {
  try {
    const deleted = await dashboardService.deleteWidget(req.params.widgetId);
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Widget not found' });
      return;
    }
    res.json({ success: true, message: 'Widget deleted' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete widget' });
  }
});

export default router;

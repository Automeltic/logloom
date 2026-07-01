import { Router, Request, Response } from 'express';
import { processorService } from '../services/processor.service.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', async (req: Request, res: Response) => {
  try {
    const type = req.query.type as 'transform' | 'filter' | 'enrich' | undefined;
    const processors = type
      ? await processorService.findByType(type)
      : await processorService.findAll();
    res.json({ success: true, data: processors });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to list processors' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const processor = await processorService.findById(req.params.id);
    if (!processor) {
      res.status(404).json({ success: false, error: 'Processor not found' });
      return;
    }
    res.json({ success: true, data: processor });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to get processor' });
  }
});

router.post('/:id/toggle', authenticate, async (req: Request, res: Response) => {
  try {
    const { enabled } = req.body;
    const processor = await processorService.toggleEnabled(req.params.id, enabled);
    if (!processor) {
      res.status(404).json({ success: false, error: 'Processor not found' });
      return;
    }
    res.json({ success: true, data: processor });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to toggle processor' });
  }
});

router.delete('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const deleted = await processorService.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Processor not found' });
      return;
    }
    res.json({ success: true, message: 'Processor uninstalled' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to uninstall processor' });
  }
});

export default router;

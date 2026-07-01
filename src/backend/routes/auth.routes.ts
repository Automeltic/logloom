import { Router, Request, Response } from 'express';
import { authService } from '../services/auth.service.js';
import { validate, schemas } from '../middleware/validation.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/register', authenticate, validate(schemas.register), requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const { email, password, role } = req.body;
    const result = await authService.register(email, password, role);
    res.status(201).json({
      success: true,
      data: result
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Registration failed';
    res.status(400).json({ success: false, error: message });
  }
});

router.post('/login', validate(schemas.login), async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);
    res.json({
      success: true,
      data: result
    });
  } catch (err) {
    res.status(401).json({ success: false, error: 'Invalid credentials' });
  }
});

router.post('/refresh', authenticate, async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      res.status(401).json({ success: false, error: 'No token provided' });
      return;
    }
    const token = authHeader.split(' ')[1];
    const newToken = await authService.refreshToken(token);
    res.json({
      success: true,
      data: { token: newToken }
    });
  } catch (err) {
    res.status(401).json({ success: false, error: 'Token refresh failed' });
  }
});

router.get('/me', authenticate, async (req: Request, res: Response) => {
  try {
    const user = await authService.getUserById(req.user!.userId);
    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }
    res.json({
      success: true,
      data: user
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to get user' });
  }
});

router.put('/password', authenticate, async (req: Request, res: Response) => {
  try {
    const { oldPassword, newPassword } = req.body;
    await authService.updatePassword(req.user!.userId, oldPassword, newPassword);
    res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Password update failed';
    res.status(400).json({ success: false, error: message });
  }
});

export default router;

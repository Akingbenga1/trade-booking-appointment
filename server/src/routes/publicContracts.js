import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { listOpenPublicContracts, syncPublicContracts } from '../services/contractsFinder.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('cleaning_agency', 'admin'),
  async (req, res) => {
    try {
      res.json(await listOpenPublicContracts());
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  }
);

router.post(
  '/sync',
  requireAuth,
  requireRole('admin'),
  async (req, res) => {
    try {
      const result = await syncPublicContracts();
      res.json(result);
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  }
);

export default router;

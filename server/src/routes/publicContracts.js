import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { listAgenciesForUser } from '../services/agencyService.js';
import {
  agencyPlaceForList,
  listOpenPublicContracts,
  publicContractRevision,
  syncPublicContracts,
} from '../services/contractsFinder.js';

const router = Router();

router.get(
  '/revision',
  requireAuth,
  requireRole('cleaning_agency', 'admin'),
  async (req, res) => {
    try {
      res.json(await publicContractRevision());
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  }
);

router.get(
  '/',
  requireAuth,
  requireRole('cleaning_agency', 'admin'),
  async (req, res) => {
    try {
      const agencies = await listAgenciesForUser(req.user.id);
      let agency = null;
      if (req.query.agencyId) {
        agency = agencies.find((row) => String(row._id) === String(req.query.agencyId)) || null;
        if (!agency && req.user.role !== 'admin') {
          return res.status(403).json({ error: 'Forbidden' });
        }
      }
      if (!agency && agencies.length) agency = agencies[0];
      if (req.user.role === 'cleaning_agency' && !agency) {
        return res.json({
          syncedAt: null,
          radiusMiles: 20,
          agencyPostcode: '',
          notices: [],
        });
      }
      const place = agency ? await agencyPlaceForList(agency) : null;
      res.json(await listOpenPublicContracts(new Date(), place));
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

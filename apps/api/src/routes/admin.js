import { Router } from 'express';
import { Organisation, User } from '../models.js';
import { requireAuth, requireAdmin } from '../security.js';
const router = Router();
router.get(
  '/organisations',
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      res.json({
        organisations: await Organisation.find().sort({ name: 1 }).lean(),
      });
    } catch (e) {
      next(e);
    }
  },
);
router.get(
  '/users/assignees',
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      res.json({
        users: await User.find({ role: 'platform_admin', active: true })
          .select('name email')
          .lean(),
      });
    } catch (e) {
      next(e);
    }
  },
);

export default router;

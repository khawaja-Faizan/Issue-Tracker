import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Notification } from '../models.js';
import { requireAuth, validate } from '../security.js';
import {
  notificationScope,
  safeNotification,
} from '../services/notifications.js';
const router = Router();
router.use(requireAuth, (req, _res, next) => {
  try {
    notificationScope(req.user);
    next();
  } catch (error) {
    next(error);
  }
});
router.get('/', async (req, res, next) => {
  try {
    const { page } = validate(
      z.object({ page: z.coerce.number().int().min(1).max(100000).default(1) }),
      req.query,
    );
    // Ownership is always session-derived; another recipient's ID is never accepted.
    const scope = notificationScope(req.user);
    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(scope)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * 20)
        .limit(20)
        .lean(),
      Notification.countDocuments(scope),
      Notification.countDocuments({ ...scope, readAt: null }),
    ]);
    res.json({
      notifications: notifications.map(safeNotification),
      total,
      unreadCount,
      page,
      pages: Math.ceil(total / 20),
    });
  } catch (error) {
    next(error);
  }
});
router.patch('/read-all', async (req, res, next) => {
  try {
    await Notification.updateMany(
      { ...notificationScope(req.user), readAt: null },
      { $set: { readAt: new Date() } },
    );
    req.app.locals.notifyRead?.(String(req.user._id));
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
router.patch('/:id/read', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ error: 'Notification not found' });
    const notification = await Notification.findOne({
      _id: req.params.id,
      ...notificationScope(req.user),
    });
    if (!notification)
      return res.status(404).json({ error: 'Notification not found' });
    // Conditional update makes repeated reads idempotent and preserves the first read timestamp.
    await Notification.updateOne(
      { _id: notification._id, ...notificationScope(req.user), readAt: null },
      { $set: { readAt: new Date() } },
    );
    req.app.locals.notifyRead?.(String(req.user._id));
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
export default router;

import { User } from '../models.js';

/** Reload roles and tenant membership so revoked accounts cannot reuse sessions. */
export const loadSessionUser = async (req, res, next) => {
  if (!req.session?.userId) return next();
  try {
    // The session stores a user ID only. Reload company/role so account changes apply
    // on the next protected request instead of trusting stale browser/session fields.
    const user = await User.findOne({
      _id: req.session.userId,
      active: true,
    });
    if (!user) {
      req.session.destroy(() => {});
      return res.status(401).json({ error: 'Session expired' });
    }
    // Downstream guards and ticketScope must use this server-loaded identity.
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
};

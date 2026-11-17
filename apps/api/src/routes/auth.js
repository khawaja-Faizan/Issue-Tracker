import {
  registrationSchema,
  activationSchema,
  registerCompany,
  activateAccount,
} from '../services/accounts.js';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { User } from '../models.js';
import { loginSchema, validate, requireAuth } from '../security.js';
import { loadSessionUser } from '../middleware/session.js';
/** Create public login and session-protected identity/logout routes with their own limiter. */
export function createAuthRoutes() {
  const router = Router();
  // Count failed attempts per IP; successful sign-ins do not exhaust the failure budget.
  // Counters live in this process, so multiple API instances need shared/edge throttling.
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many login attempts; try later' },
  });
  const accountLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many account requests; try later' },
  });
  router.post('/register', accountLimiter, async (req, res, next) => {
    try {
      const input = validate(registrationSchema, req.body);
      await registerCompany(input);
      res.status(201).json({ ok: true, emailVerified: false });
    } catch (error) {
      next(error);
    }
  });
  router.post('/activate', accountLimiter, async (req, res, next) => {
    try {
      await activateAccount(validate(activationSchema, req.body));
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });
  router.post('/login', loginLimiter, async (req, res, next) => {
    try {
      const input = validate(loginSchema, req.body);
      const user = await User.findOne({
        email: input.email.toLowerCase(),
        active: true,
      }).select('+passwordHash');
      // Return the same message for an unknown email and a wrong password.
      if (!user || !(await bcrypt.compare(input.password, user.passwordHash)))
        return res.status(401).json({ error: 'Invalid credentials' });
      // Rotate the session ID at login to prevent session fixation.
      const previousSessionId = req.sessionID;
      req.session.regenerate((err) => {
        if (err) return next(err);
        // Persist the session before responding so the next request can load the identity.
        req.app.locals.disconnectSession?.(previousSessionId);
        req.session.userId = String(user._id);
        req.session.save((err2) =>
          err2 ? next(err2) : res.json({ user: safeUser(user) }),
        );
      });
    } catch (e) {
      next(e);
    }
  });
  router.use(loadSessionUser);
  // Delete the server session as well as the browser cookie to invalidate the old ID.
  router.post('/logout', requireAuth, (req, res, next) => {
    const sessionId = req.sessionID;
    req.session.destroy((error) => {
      if (error) return next(error);
      req.app.locals.disconnectSession?.(sessionId);
      res.clearCookie('zartash.sid').json({ ok: true });
    });
  });
  router.get('/me', requireAuth, (req, res) =>
    res.json({ user: safeUser(req.user) }),
  );
  return router;
}
/** Explicit response allowlist keeps password hashes and other account fields private. */
function safeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    organisationId: user.organisationId ? String(user.organisationId) : null,
  };
}

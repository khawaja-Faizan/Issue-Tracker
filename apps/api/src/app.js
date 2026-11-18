import express from 'express';
import { mountWeb } from './web.js';
import { createCompanyRoutes } from './routes/companies.js';
import notificationRoutes from './routes/notifications.js';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import mongoose from 'mongoose';
import { csrfGuard } from './security.js';
import { loadSessionUser } from './middleware/session.js';
import { handleError } from './middleware/errors.js';
import { createAuthRoutes } from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import ticketRoutes from './routes/tickets.js';
import boardRoutes from './routes/board.js';

/** Assemble the API; tests may supply their own disposable session store. */
export function createApp({
  mongoUri = process.env.MONGODB_URI,
  sessionSecret = process.env.SESSION_SECRET,
  sessionStore,
  activationDelivery,
  serveWeb = process.env.NODE_ENV === 'production',
  webDirectory,
} = {}) {
  if (!mongoUri || !sessionSecret || sessionSecret.length < 32)
    throw new Error('MONGODB_URI and SESSION_SECRET (32+ chars) required');
  const app = express();
  // Trust one proxy hop only when deployment controls that proxy; this also affects
  // secure-cookie detection and the client IP used by login rate limiting.
  if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);
  app.disable('x-powered-by');
  // Authenticated image previews use revocable browser object URLs, not public file links.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          imgSrc: ["'self'", 'data:', 'blob:'],
          mediaSrc: ["'self'", 'blob:'],
        },
      },
    }),
  );
  app.use(compression());
  app.use(
    cors({
      origin: process.env.WEB_ORIGIN || 'http://localhost:5173',
      credentials: true,
    }),
  );
  // Authenticated responses must never enter shared browser/proxy caches.
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '32kb' }));
  app.get('/api/health', (_req, res) =>
    res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
      status: mongoose.connection.readyState === 1 ? 'ok' : 'unavailable',
    }),
  );
  if (serveWeb) mountWeb(app, webDirectory);
  // Persist sessions in MongoDB so an API restart does not lose sign-ins.
  // Tests inject a disposable store and never connect to the configured Atlas database.
  const store =
    sessionStore ||
    MongoStore.create({
      mongoUrl: mongoUri,
      collectionName: 'sessions',
      ttl: 60 * 60 * 12,
    });
  app.locals.sessionStore = store;
  if (!sessionStore)
    store.on('error', () =>
      console.error(JSON.stringify({ event: 'session_store_failed' })),
    );
  const sessionMiddleware = session({
    name: 'zartash.sid',
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    store,
    // The browser holds a signed session ID, not the user's role or company.
    // HttpOnly blocks JavaScript access; Secure must be enabled for production HTTPS.
    cookie: {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE === 'true',
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 12,
    },
  });
  app.locals.sessionMiddleware = sessionMiddleware;
  app.use(sessionMiddleware);
  // Middleware order matters: restore the session before CSRF/auth checks.
  // Login stays public; the auth router loads users for its protected endpoints.
  app.use('/api', csrfGuard);
  app.use('/api/auth', createAuthRoutes());
  // Populate req.user before any ticket or admin guard checks role/company membership.
  app.use('/api', loadSessionUser);
  app.use('/api/notifications', notificationRoutes);
  app.use(
    '/api',
    createCompanyRoutes({ activationDelivery }),
    boardRoutes,
    adminRoutes,
    ticketRoutes,
  );
  app.use('/api', (_req, res) =>
    res.status(404).json({ error: 'Route not found' }),
  );
  app.use(handleError);
  return app;
}

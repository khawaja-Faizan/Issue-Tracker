import { Server } from 'socket.io';
import { User } from '../models.js';
import { safeNotification } from '../services/notifications.js';

/** Share HTTP sessions with Socket.IO; room membership is derived exclusively on the server. */
export function attachNotifications(
  server,
  app,
  { recheckInterval = 30000 } = {},
) {
  const origin = process.env.WEB_ORIGIN || 'http://localhost:5173';
  const io = new Server(server, {
    maxHttpBufferSize: 32768,
    cors: { origin, credentials: true },
    allowRequest: (req, callback) =>
      callback(
        null,
        req.headers.origin
          ? req.headers.origin === origin
          : req.headers['sec-fetch-site'] === 'same-origin',
      ),
  });
  io.engine.use(app.locals.sessionMiddleware);
  async function authenticate(socket, reload = false) {
    const req = socket.request;
    if (reload)
      await new Promise((resolve, reject) => {
        if (!req.session) return reject(new Error('Session required'));
        req.session.reload((error) => (error ? reject(error) : resolve()));
      });
    if (
      !req.session?.userId ||
      new Date(req.session.cookie.expires).getTime() <= Date.now()
    )
      throw new Error('Session required');
    const user = await User.findOne({
      _id: req.session.userId,
      active: true,
      role: 'platform_admin',
    }).select('_id');
    if (
      !user ||
      (socket.data.userId && socket.data.userId !== String(user._id))
    )
      throw new Error('Admin access required');
    return String(user._id);
  }
  io.use(async (socket, next) => {
    try {
      socket.data.userId = await authenticate(socket);
      next();
    } catch {
      next(new Error('Admin authentication required'));
    }
  });
  io.on('connection', (socket) => {
    socket.join(`admin:${socket.data.userId}`);
    socket.join(`session:${socket.request.sessionID}`);
    // Idle sockets are also checked so disabling an account does not leave a permanent channel open.
    const timer = setInterval(() => {
      authenticate(socket, true).catch(() => socket.disconnect(true));
    }, recheckInterval);
    timer.unref();
    socket.on('disconnect', () => clearInterval(timer));
  });
  async function deliver(userId, event, payload) {
    const sockets = await io.in(`admin:${userId}`).fetchSockets();
    for (const socket of sockets) {
      try {
        await authenticate(socket, true);
        socket.emit(event, payload);
      } catch {
        socket.disconnect(true);
      }
    }
  }
  app.locals.publishNotifications = async (notifications) => {
    for (const notification of notifications)
      await deliver(
        String(notification.recipientId),
        'notification:created',
        safeNotification(notification),
      );
  };
  app.locals.notifyRead = (userId) => {
    deliver(userId, 'notifications:changed', {}).catch(() => {});
  };
  app.locals.disconnectSession = (sessionId) =>
    io.in(`session:${sessionId}`).disconnectSockets(true);
  app.locals.io = io;
  return io;
}

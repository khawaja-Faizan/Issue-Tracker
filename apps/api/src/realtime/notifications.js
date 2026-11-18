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
    }).select('_id role organisationId');
    if (
      !user ||
      !['platform_admin', 'client_user'].includes(user.role) ||
      (user.role === 'client_user' && !user.organisationId) ||
      (socket.data.userId &&
        (socket.data.userId !== String(user._id) ||
          socket.data.role !== user.role ||
          socket.data.organisationId !== String(user.organisationId || '')))
    )
      throw new Error('Notification access required');
    return {
      userId: String(user._id),
      role: user.role,
      organisationId: String(user.organisationId || ''),
    };
  }
  io.use(async (socket, next) => {
    try {
      Object.assign(socket.data, await authenticate(socket));
      next();
    } catch {
      next(new Error('Authentication required'));
    }
  });
  io.on('connection', (socket) => {
    socket.join(`recipient:${socket.data.userId}`);
    socket.join(`session:${socket.request.sessionID}`);
    // Idle sockets are also checked so disabling an account does not leave a permanent channel open.
    const timer = setInterval(() => {
      authenticate(socket, true).catch(() => socket.disconnect(true));
    }, recheckInterval);
    timer.unref();
    socket.on('disconnect', () => clearInterval(timer));
  });
  async function deliver(userId, event, payload) {
    const sockets = await io.in(`recipient:${userId}`).fetchSockets();
    for (const socket of sockets) {
      try {
        const identity = await authenticate(socket, true);
        if (
          identity.role === 'client_user' &&
          payload.organisationId &&
          identity.organisationId !== String(payload.organisationId)
        )
          continue;
        // Organisation context validates delivery but is not exposed in the safe socket payload.
        socket.emit(
          event,
          event === 'notification:created'
            ? safeNotification(payload)
            : payload,
        );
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
        notification,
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

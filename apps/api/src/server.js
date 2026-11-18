import { loadEnvironment } from './loadEnvironment.js';
import { createServer } from 'node:http';
import { attachNotifications } from './realtime/notifications.js';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { validateConfig } from './config.js';

let app;

async function main() {
  loadEnvironment();
  const { port } = validateConfig();
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  app = createApp();
  const server = createServer(app);
  const io = attachNotifications(server, app);
  server.listen(port);
  await once(server, 'listening');
  console.log(`API listening on http://localhost:${port}`);
  let stopping = false;
  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    // Drain HTTP requests before closing the session store and model connection.
    const deadline = setTimeout(() => process.exit(1), 10000).unref();
    try {
      // Socket.IO closes upgraded connections and its HTTP server before stores are drained.
      await new Promise((resolve) => io.close(resolve));
      await app.locals.sessionStore.close();
      await mongoose.disconnect();
      clearTimeout(deadline);
    } catch {
      console.error(
        'API shutdown failed; details suppressed to protect credentials.',
      );
      process.exitCode = 1;
    }
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
main().catch(async () => {
  console.error(
    'API startup failed. Check MONGODB_URI, SESSION_SECRET, PORT, WEB_ORIGIN and cookie settings. Details suppressed to protect credentials.',
  );
  try {
    await app?.locals.sessionStore.close();
  } catch {
    /* The store may not have connected. */
  }
  await mongoose.disconnect();
  process.exitCode = 1;
});

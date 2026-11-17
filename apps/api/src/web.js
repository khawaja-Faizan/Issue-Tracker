import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const defaultWebDirectory = fileURLToPath(
  new URL('../../web/dist/', import.meta.url),
);

/** Serve the SPA on the API origin so sessions and Socket.IO share one HTTPS host. */
export function mountWeb(app, directory = defaultWebDirectory) {
  const root = path.resolve(directory);
  const index = path.join(root, 'index.html');
  if (!existsSync(index))
    throw new Error(
      'Frontend build missing; run npm run build before starting production',
    );
  // Mount before sessions: public assets should not read/write the session database.
  app.use(
    express.static(root, {
      index: false,
      dotfiles: 'deny',
      setHeaders: (res, file) => {
        res.set(
          'Cache-Control',
          file.includes(`${path.sep}assets${path.sep}`)
            ? 'public, max-age=31536000, immutable'
            : 'no-cache',
        );
      },
    }),
  );
  app.get('*', (req, res, next) => {
    // Never replace missing APIs, socket paths or asset files with an HTML success.
    if (
      /^\/(api|socket\.io)(\/|$)/.test(req.path) ||
      path.extname(req.path) ||
      !req.accepts('html')
    )
      return next();
    res.set('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
}

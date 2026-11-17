import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { mountWeb } from '../src/web.js';

let directory, app;
beforeAll(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'zartash-web-'));
  await mkdir(path.join(directory, 'assets'));
  await writeFile(
    path.join(directory, 'index.html'),
    '<!doctype html><title>Portal fixture</title>',
  );
  await writeFile(
    path.join(directory, 'assets', 'app-test.js'),
    '/* build fixture */',
  );
  await writeFile(path.join(directory, 'theme-init.js'), '/* theme fixture */');
  app = express();
  mountWeb(app, directory);
  app.use('/api', (_req, res) =>
    res.status(404).json({ error: 'Route not found' }),
  );
});
afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});
describe('single-origin production frontend', () => {
  it('supports direct navigation to React routes with revalidated HTML', async () => {
    const response = await request(app).get('/tickets/abc').accept('html');
    expect(response.status).toBe(200);
    expect(response.text).toContain('Portal fixture');
    expect(response.headers['cache-control']).toBe('no-cache');
  });
  it('caches hashed assets and revalidates the theme bootstrap', async () => {
    const asset = await request(app).get('/assets/app-test.js');
    expect(asset.status).toBe(200);
    expect(asset.headers['cache-control']).toContain('immutable');
    const bootstrap = await request(app).get('/theme-init.js');
    expect(bootstrap.status).toBe(200);
    expect(bootstrap.headers['cache-control']).toBe('no-cache');
  });
  it('does not serve HTML for missing APIs, sockets, assets or JSON requests', async () => {
    const api = await request(app).get('/api/missing').accept('html');
    expect(api.status).toBe(404);
    expect(api.body.error).toBe('Route not found');
    for (const route of [
      '/socket.io',
      '/assets/missing.js',
      '/theme-missing.js',
    ]) {
      expect((await request(app).get(route).accept('html')).status).toBe(404);
    }
    expect((await request(app).get('/tickets/abc').accept('json')).status).toBe(
      404,
    );
  });
  it('fails early if the frontend has not been built', () => {
    expect(() => mountWeb(express(), path.join(directory, 'missing'))).toThrow(
      'Frontend build missing',
    );
  });
});

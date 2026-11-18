import { afterEach, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadEnvironment } from '../src/loadEnvironment.js';
const directories = [];
function fixtures() {
  const directory = mkdtempSync(join(tmpdir(), 'zartash-env-'));
  directories.push(directory);
  for (const profile of ['development', 'staging']) {
    writeFileSync(
      join(directory, `.env.${profile}`),
      `MONGODB_URI=mongodb://localhost/zartash_${profile}\nSESSION_SECRET=synthetic-${profile}-secret\n`,
    );
  }
  writeFileSync(
    join(directory, '.env'),
    'MONGODB_URI=mongodb://localhost/legacy\nSESSION_SECRET=synthetic-legacy-secret\n',
  );
  return directory;
}
afterEach(() =>
  directories
    .splice(0)
    .forEach((directory) =>
      rmSync(directory, { recursive: true, force: true }),
    ),
);
it('selects independent profiles without reading the legacy .env and overrides stale shell values', () => {
  const directory = fixtures();
  for (const profile of ['development', 'staging']) {
    const env = { MONGODB_URI: 'mongodb://localhost/stale-shell' };
    expect(
      loadEnvironment({ directory, env, args: [`--environment=${profile}`] }),
    ).toBe(profile);
    expect(env.MONGODB_URI).toBe(`mongodb://localhost/zartash_${profile}`);
    expect(env.SESSION_SECRET).toBe(`synthetic-${profile}-secret`);
  }
});
it('fails closed on missing, unknown, duplicated or incomplete profiles', () => {
  const directory = fixtures();
  rmSync(join(directory, '.env.staging'));
  const env = {};
  expect(() =>
    loadEnvironment({ directory, env, args: ['--environment=staging'] }),
  ).toThrow('Unable to load .env.staging');
  expect(env).toEqual({});
  for (const args of [
    ['--environment=production'],
    ['--environment='],
    ['--environment=development', '--environment=staging'],
  ])
    expect(() => loadEnvironment({ directory, env, args })).toThrow(
      'Choose exactly one',
    );
  writeFileSync(join(directory, '.env.staging'), 'SESSION_SECRET=synthetic');
  expect(() =>
    loadEnvironment({ directory, env, args: ['--environment=staging'] }),
  ).toThrow('requires MONGODB_URI and SESSION_SECRET');
  expect(env).toEqual({});
});
it('keeps hosting environment values authoritative and permits hosting without local files', () => {
  const directory = fixtures();
  const env = { MONGODB_URI: 'mongodb://localhost/host-supplied' };
  loadEnvironment({ directory, env, args: [] });
  expect(env.MONGODB_URI).toBe('mongodb://localhost/host-supplied');
  expect(env.SESSION_SECRET).toBeUndefined();
  rmSync(join(directory, '.env'));
  expect(() => loadEnvironment({ directory, env, args: [] })).not.toThrow();
});

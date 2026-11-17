import { describe, it, expect } from 'vitest';
import { validateConfig } from '../src/config.js';
import { startupDiagnostic } from '../src/startupDiagnostic.js';
const valid = {
  MONGODB_URI: 'mongodb://localhost:27017/test',
  SESSION_SECRET: 'test-only-random-session-secret-123456',
  WEB_ORIGIN: 'http://localhost:5173',
};
describe('startup configuration', () => {
  it('accepts local development and validates production HTTPS', () => {
    expect(validateConfig(valid)).toEqual({ port: 4000 });
    expect(
      validateConfig({
        ...valid,
        NODE_ENV: 'production',
        COOKIE_SECURE: 'true',
        WEB_ORIGIN: 'https://portal.example',
      }),
    ).toEqual({ port: 4000 });
  });
  it('rejects missing or invalid credentials without echoing secret values', () => {
    expect(() => validateConfig({ ...valid, SESSION_SECRET: 'short' })).toThrow(
      'SESSION_SECRET',
    );
    expect(() => validateConfig({ ...valid, MONGODB_URI: '' })).toThrow(
      'MONGODB_URI',
    );
    expect(() => validateConfig({ ...valid, PORT: 'bad' })).toThrow('PORT');
    expect(() =>
      validateConfig({ ...valid, WEB_ORIGIN: 'http://localhost:5173/path' }),
    ).toThrow('WEB_ORIGIN');
    expect(() => validateConfig({ ...valid, NODE_ENV: 'production' })).toThrow(
      'Production requires',
    );
  });
});

it('explains invalid production configuration without exposing environment values', () => {
  for (const override of [
    { SESSION_SECRET: 'private-short-value' },
    { WEB_ORIGIN: 'private-invalid-url' },
    { WEB_ORIGIN: 'https://portal.example/' },
    { COOKIE_SECURE: 'false' },
  ]) {
    let failure;
    try {
      validateConfig({
        ...valid,
        NODE_ENV: 'production',
        COOKIE_SECURE: 'true',
        WEB_ORIGIN: 'https://portal.example',
        ...override,
      });
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeTruthy();
    const diagnostic = startupDiagnostic(failure, 'configuration');
    expect(diagnostic.stage).toBe('configuration');
    expect(diagnostic.message).toMatch(
      /SESSION_SECRET|WEB_ORIGIN|COOKIE_SECURE/,
    );
    expect(JSON.stringify(diagnostic)).not.toContain('private-');
  }
});
it('reports database authentication failures without logging driver messages or causes', () => {
  const diagnostic = startupDiagnostic(
    {
      code: 18,
      message: 'private-driver-value',
      cause: { message: 'private-credentials' },
    },
    'database',
  );
  expect(diagnostic.message).toContain('authentication failed');
  expect(JSON.stringify(diagnostic)).not.toContain('private-');
});
it('reports connection stage and safe fallback guidance for unclassified failures', () => {
  expect(startupDiagnostic(new Error('private-uri'), 'database')).toMatchObject(
    { stage: 'database', message: expect.stringContaining('Atlas IP access') },
  );
  expect(
    JSON.stringify(startupDiagnostic(new Error('private-uri'), 'application')),
  ).not.toContain('private-uri');
});

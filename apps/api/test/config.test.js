import { describe, it, expect } from 'vitest';
import { validateConfig } from '../src/config.js';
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

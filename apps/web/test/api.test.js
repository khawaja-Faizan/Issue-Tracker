import { describe, it, expect, vi } from 'vitest';
import { AxiosError } from 'axios';
import { api } from '../src/api.js';

function rejectUnauthorized(config) {
  const response = {
    status: 401,
    data: { error: 'Authentication required' },
    headers: {},
    config,
  };
  return Promise.reject(
    new AxiosError(
      'Unauthorized',
      AxiosError.ERR_BAD_REQUEST,
      config,
      undefined,
      response,
    ),
  );
}

describe('shared Axios client', () => {
  it('sends API requests with the configured base URL, JSON and session credentials', async () => {
    const adapter = vi.fn(async (config) => ({
      data: { tickets: [] },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }));
    const response = await api.get('/tickets', { adapter });
    const config = adapter.mock.calls[0][0];
    expect(config.baseURL).toBe(import.meta.env.VITE_API_URL || '/api');
    expect(config.withCredentials).toBe(true);
    expect(config.headers.get('Content-Type')).toBe('application/json');
    expect(response.data).toEqual({ tickets: [] });
  });
  it('expires protected sessions on 401 but preserves login validation errors', async () => {
    const listener = vi.fn();
    window.addEventListener('portal:session-expired', listener);
    try {
      await expect(
        api.get('/tickets', { adapter: rejectUnauthorized }),
      ).rejects.toMatchObject({ response: { status: 401 } });
      expect(listener).toHaveBeenCalledTimes(1);
      await expect(
        api.post('/auth/login', {}, { adapter: rejectUnauthorized }),
      ).rejects.toMatchObject({ response: { status: 401 } });
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener('portal:session-expired', listener);
    }
  });
});

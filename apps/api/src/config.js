/** Configuration failures contain only developer-authored instructions, never input values. */
export class ConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

/** Validate configuration without including secret values in errors. */
export function validateConfig(env = process.env) {
  if (!/^mongodb(?:\+srv)?:\/\//.test(env.MONGODB_URI || '')) {
    throw new ConfigurationError('MONGODB_URI must be a MongoDB URI');
  }
  if (
    !env.SESSION_SECRET ||
    env.SESSION_SECRET.length < 32 ||
    env.SESSION_SECRET.startsWith('replace-')
  ) {
    throw new ConfigurationError(
      'SESSION_SECRET must be a unique random value of at least 32 characters',
    );
  }
  const port = Number(env.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new ConfigurationError('PORT must be between 1 and 65535');
  let origin;
  try {
    origin = new URL(env.WEB_ORIGIN || 'http://localhost:5173');
  } catch {
    throw new ConfigurationError(
      'WEB_ORIGIN must be an HTTP(S) origin without a path',
    );
  }
  if (
    !['http:', 'https:'].includes(origin.protocol) ||
    origin.origin !== (env.WEB_ORIGIN || 'http://localhost:5173')
  )
    throw new ConfigurationError(
      'WEB_ORIGIN must be an HTTP(S) origin without a path',
    );
  if (
    env.NODE_ENV === 'production' &&
    (env.COOKIE_SECURE !== 'true' || origin.protocol !== 'https:')
  )
    throw new ConfigurationError(
      'Production requires COOKIE_SECURE=true and an HTTPS WEB_ORIGIN',
    );
  return { port };
}

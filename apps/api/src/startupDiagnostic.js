import { ConfigurationError } from './config.js';

/** Allowlist diagnostic text; raw database errors can embed passwords and connection strings. */
export function startupDiagnostic(error, stage) {
  if (error instanceof ConfigurationError)
    return {
      event: 'startup_failed',
      stage: 'configuration',
      message: error.message,
    };
  const hints = {
    18: 'MongoDB authentication failed. Check the database user and URL-encoded password.',
    ENOTFOUND:
      'Database DNS lookup failed. Check the Atlas hostname and cluster availability.',
    EAI_AGAIN:
      'Database DNS lookup failed temporarily. Retry and check cluster availability.',
    ECONNREFUSED:
      'Database connection refused. Check the host and network access.',
    EADDRINUSE:
      'HTTP port is already in use. Check PORT and the start command.',
  };
  let message = hints[error?.code];
  if (!message && error?.name === 'MongoParseError')
    message = 'MongoDB URI format is invalid. Check MONGODB_URI privately.';
  if (!message && stage === 'database')
    message =
      'MongoDB connection failed. Check Atlas IP access, database credentials, URI and cluster availability.';
  return {
    event: 'startup_failed',
    stage,
    message:
      message ||
      'Application startup failed. Check the frontend build and runtime configuration.',
  };
}

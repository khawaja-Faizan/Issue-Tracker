import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import dotenv from 'dotenv';

/** Explicit local profiles never fall back to .env or a different database profile. */
export function loadEnvironment({
  args = process.argv.slice(2),
  env = process.env,
  directory = fileURLToPath(new URL('../', import.meta.url)),
} = {}) {
  const selectors = args.filter((argument) =>
    argument.startsWith('--environment='),
  );
  const profile = selectors[0]?.slice('--environment='.length);
  if (
    selectors.length > 1 ||
    (profile !== undefined && !['development', 'staging'].includes(profile))
  ) {
    throw new Error(
      'Choose exactly one local environment: development or staging',
    );
  }
  // Hosted startup uses only service-provided variables; there is no third local profile.
  if (!profile) return;
  const filename = `.env.${profile}`;
  let values;
  try {
    values = dotenv.parse(readFileSync(join(directory, filename)));
  } catch {
    throw new Error(
      `Unable to load ${filename}; configure that private file before starting`,
    );
  }
  if (!values.MONGODB_URI || !values.SESSION_SECRET) {
    throw new Error(`${filename} requires MONGODB_URI and SESSION_SECRET`);
  }
  for (const [key, value] of Object.entries(values)) {
    // Explicit local selection wins over stale shell exports.
    env[key] = value;
  }
  return profile;
}

import 'dotenv/config';
import mongoose from 'mongoose';
import { seedDemo } from '../services/seed.js';
try {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI required');
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  await seedDemo({
    adminPassword: process.env.SEED_ADMIN_PASSWORD,
    clientPassword: process.env.SEED_CLIENT_PASSWORD,
  });
  console.log(
    'Seed complete: admin@zartash.demo, client.a@zartash.demo, client.b@zartash.demo. Existing accounts preserved.',
  );
} catch {
  console.error(
    'Seed failed. Check MONGODB_URI, replica-set access and both seed passwords (unique values, 12+ characters, at most 72 UTF-8 bytes). Details suppressed to protect credentials.',
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

import { loadEnvironment } from '../loadEnvironment.js';
import mongoose from 'mongoose';
import { seedDemo } from '../services/seed.js';
try {
  loadEnvironment();
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI required');
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  await seedDemo({
    adminEmail: process.env.SEED_ADMIN_EMAIL,
    clientAEmail: process.env.SEED_CLIENT_A_EMAIL,
    clientBEmail: process.env.SEED_CLIENT_B_EMAIL,
    adminPassword: process.env.SEED_ADMIN_PASSWORD,
    clientPassword: process.env.SEED_CLIENT_PASSWORD,
  });
  console.log(
    'Seed complete. Configured demo accounts are ready; existing accounts preserved.',
  );
} catch {
  console.error(
    'Seed failed. Check MONGODB_URI, replica-set access, distinct valid seed emails and both seed passwords (unique values, 12+ characters, at most 72 UTF-8 bytes). Details suppressed to protect credentials.',
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

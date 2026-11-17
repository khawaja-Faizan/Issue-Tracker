import { randomBytes, createHash } from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Organisation, User, AccountActivation } from '../models.js';

const email = z.string().trim().toLowerCase().email().max(254);
const password = z
  .string()
  .min(12)
  .max(72)
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Password must not exceed 72 UTF-8 bytes',
  );
const contactFields = {
  companyName: z.string().trim().min(2).max(120),
  name: z.string().trim().min(2).max(100),
  email,
};
export const companySchema = z.object(contactFields).strict();
export const registrationSchema = z
  .object({ ...contactFields, password, confirmPassword: z.string() })
  .strict()
  .refine((input) => input.password === input.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
export const activationSchema = z
  .object({
    token: z.string().regex(/^[a-f\d]{64}$/i, 'Invalid activation link'),
    password,
    confirmPassword: z.string(),
  })
  .strict()
  .refine((input) => input.password === input.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
export const digestToken = (token) =>
  createHash('sha256').update(token).digest('hex');
function failure(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const companyKey = (value) =>
  value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

/** Atomically create a new company and its initial client; never accept role or tenant IDs. */
async function provision(input, { active, token } = { active: true }) {
  const name = input.companyName.normalize('NFKC').trim().replace(/\s+/g, ' ');
  const nameKey = companyKey(name);
  if (await User.exists({ email: input.email }))
    throw failure(409, 'An account with this email already exists');
  // Legacy companies may not yet have nameKey. Check their names as well as the new unique key.
  if (
    await Organisation.exists({
      $or: [
        { nameKey },
        { name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' } },
      ],
    })
  )
    throw failure(409, 'A company with this name already exists');
  const passwordHash = await bcrypt.hash(
    input.password || randomBytes(32).toString('base64url'),
    12,
  );
  try {
    return await mongoose.connection.transaction(async (session) => {
      const [organisation] = await Organisation.create([{ name, nameKey }], {
        session,
      });
      const [user] = await User.create(
        [
          {
            organisationId: organisation._id,
            name: input.name,
            email: input.email,
            passwordHash,
            role: 'client_user',
            active,
            activationPending: !active,
            emailVerified: false,
          },
        ],
        { session },
      );
      if (token)
        await AccountActivation.create(
          [
            {
              userId: user._id,
              tokenHash: digestToken(token),
              expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            },
          ],
          { session },
        );
      return { organisation, user };
    });
  } catch (error) {
    if (error.code === 11000)
      throw failure(
        409,
        error.keyPattern?.email
          ? 'An account with this email already exists'
          : 'A company with this name already exists',
      );
    throw error;
  }
}

export function registerCompany(input) {
  return provision(input, { active: true });
}

async function deliver(user, token, delivery) {
  const origin = process.env.WEB_ORIGIN || 'http://localhost:5173';
  // Fragment tokens are not sent in HTTP URLs or reverse-proxy access logs.
  const link = `${origin}/activate#token=${token}`;
  try {
    await delivery.send({ email: user.email, name: user.name, link, token });
    return {
      activationStatus:
        delivery.mode === 'development' ? 'development_link' : 'sent',
      ...(delivery.mode === 'development' ? { activationLink: link } : {}),
    };
  } catch {
    return { activationStatus: 'delivery_failed' };
  }
}

/** Pending accounts cannot sign in. Tokens are single-use, expire in 24h and are never logged. */
export async function createCustomer(input, delivery) {
  if (!delivery)
    throw failure(503, 'Account activation delivery is not configured');
  const token = randomBytes(32).toString('hex');
  const result = await provision(input, { active: false, token });
  return { ...result, ...(await deliver(result.user, token, delivery)) };
}

export async function resendActivation(userId, delivery) {
  if (!delivery)
    throw failure(503, 'Account activation delivery is not configured');
  const user = await User.findOne({
    _id: userId,
    role: 'client_user',
    active: false,
    activationPending: true,
  });
  if (!user) throw failure(404, 'Pending client account not found');
  const token = randomBytes(32).toString('hex');
  await mongoose.connection.transaction(async (session) => {
    // Updating the user conflicts with concurrent activation, preventing stale re-invites.
    const pending = await User.findOneAndUpdate(
      { _id: user._id, active: false, activationPending: true },
      { $set: { updatedAt: new Date() } },
      { session, new: true },
    );
    if (!pending) throw failure(409, 'Account is already active');
    await AccountActivation.findOneAndUpdate(
      { userId: user._id },
      {
        $set: {
          tokenHash: digestToken(token),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      },
      { upsert: true, session },
    );
  });
  return deliver(user, token, delivery);
}

/** Consume the digest and activate the pending user in one transaction to prevent token replay. */
export async function activateAccount(input) {
  const passwordHash = await bcrypt.hash(input.password, 12);
  await mongoose.connection.transaction(async (session) => {
    const token = await AccountActivation.findOneAndDelete(
      { tokenHash: digestToken(input.token), expiresAt: { $gt: new Date() } },
      { session },
    );
    if (!token) throw failure(400, 'Activation link is invalid or expired');
    const user = await User.findOneAndUpdate(
      {
        _id: token.userId,
        role: 'client_user',
        active: false,
        activationPending: true,
      },
      { $set: { passwordHash, active: true, activationPending: false } },
      { session, new: true },
    );
    if (!user) throw failure(400, 'Activation link is invalid or expired');
  });
}

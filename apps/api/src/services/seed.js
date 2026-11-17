import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { Organisation, User, Ticket } from '../models.js';
import { createTicket } from './tickets.js';

/** Add synthetic demo records without resetting any existing accounts. */
export async function seedDemo({
  adminPassword,
  clientPassword,
  adminEmail = 'admin@zartash.demo',
  clientAEmail = 'client.a@zartash.demo',
  clientBEmail = 'client.b@zartash.demo',
}) {
  // Validate all identities before any writes; normalized duplicates cannot share roles/tenants.
  const result = z
    .array(z.string().trim().toLowerCase().email().max(254))
    .safeParse([adminEmail, clientAEmail, clientBEmail]);
  if (!result.success || new Set(result.data).size !== 3)
    throw new Error('Seed emails must be valid and distinct');
  [adminEmail, clientAEmail, clientBEmail] = result.data;
  for (const password of [adminPassword, clientPassword]) {
    if (
      typeof password !== 'string' ||
      password.length < 12 ||
      Buffer.byteLength(password, 'utf8') > 72 ||
      password.startsWith('ChangeMe-')
    )
      throw new Error(
        'Seed passwords must be unique values of 12+ characters and at most 72 UTF-8 bytes',
      );
  }
  const a = await Organisation.findOneAndUpdate(
    { name: 'Company A' },
    { $setOnInsert: { name: 'Company A' } },
    { upsert: true, new: true },
  );
  const b = await Organisation.findOneAndUpdate(
    { name: 'Company B' },
    { $setOnInsert: { name: 'Company B' } },
    { upsert: true, new: true },
  );
  const people = [
    [
      'Platform Administrator',
      adminEmail,
      'platform_admin',
      null,
      adminPassword,
    ],
    ['Company A User', clientAEmail, 'client_user', a._id, clientPassword],
    ['Company B User', clientBEmail, 'client_user', b._id, clientPassword],
  ];
  const users = [];
  for (const [name, email, role, organisationId, password] of people) {
    // Insert-only seeding preserves existing credentials, roles and activation state.
    const passwordHash = await bcrypt.hash(password, 12);
    users.push(
      await User.findOneAndUpdate(
        { email },
        {
          $setOnInsert: {
            name,
            role,
            organisationId,
            passwordHash,
            active: true,
          },
        },
        { upsert: true, new: true },
      ),
    );
  }
  // Existing demo emails must not be reused as creators in another tenant.
  for (const [index, user] of users.entries()) {
    const expected = people[index];
    if (
      user.role !== expected[2] ||
      String(user.organisationId) !== String(expected[3])
    ) {
      throw new Error(
        'Existing demo identity has a different role or organisation',
      );
    }
  }
  const examples = [
    {
      organisationId: a._id,
      createdBy: users[1]._id,
      title: 'Access to monthly service report',
      description: 'Please provide access to our latest service report.',
      priority: 'medium',
    },
    {
      organisationId: a._id,
      createdBy: users[1]._id,
      title: 'Update service contact details',
      description: 'We need to update the contact information on our account.',
      priority: 'low',
    },
    {
      organisationId: b._id,
      createdBy: users[2]._id,
      title: 'Unable to access customer portal',
      description: 'Our team is unable to sign into the service portal.',
      priority: 'high',
    },
  ];
  for (const data of examples) {
    const ticket = await Ticket.findOne({
      organisationId: data.organisationId,
      title: data.title,
    });
    if (!ticket) {
      await createTicket(
        {
          title: data.title,
          description: data.description,
          priority: data.priority,
        },
        {
          _id: data.createdBy,
          organisationId: data.organisationId,
          role: 'client_user',
        },
      );
    }
  }
}

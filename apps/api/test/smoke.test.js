import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import MongoStore from 'connect-mongo';
import bcrypt from 'bcryptjs';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import {
  Organisation,
  User,
  Ticket,
  TicketActivity,
  Notification,
  AccountActivation,
} from '../src/models.js';

const password = 'SmokeTestPassword123!';
const origin = 'http://localhost:5173';
const models = [
  Organisation,
  User,
  Ticket,
  TicketActivity,
  Notification,
  AccountActivation,
];
let mongo,
  store,
  app,
  organisation,
  adminUser,
  clientUser,
  passwordHash,
  deliveries;

/** Use the real login endpoint and carry its session cookie into later requests. */
async function signIn(user) {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/auth/login')
    .set('Origin', origin)
    .send({ email: user.email, password });
  expect(response.status).toBe(200);
  return { agent, response };
}

beforeAll(async () => {
  // No .env loading: CI uses a disposable replica set, never Atlas or customer data.
  mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    instanceOpts: [{ launchTimeout: 60000 }],
  });
  await mongoose.connect(mongo.getUri());
  await Promise.all(models.map((model) => model.init()));
  passwordHash = await bcrypt.hash(password, 8);
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
beforeEach(async () => {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('COOKIE_SECURE', 'false');
  vi.stubEnv('TRUST_PROXY', 'false');
  vi.stubEnv('WEB_ORIGIN', origin);
  await Promise.all(models.map((model) => model.deleteMany({})));
  organisation = await Organisation.create({ name: 'Smoke Test Client' });
  [adminUser, clientUser] = await User.create([
    {
      name: 'Smoke Admin',
      email: 'admin@smoke.example.test',
      role: 'platform_admin',
      passwordHash,
    },
    {
      name: 'Smoke Client',
      email: 'client@smoke.example.test',
      role: 'client_user',
      organisationId: organisation._id,
      passwordHash,
    },
  ]);
  deliveries = [];
  store = MongoStore.create({ mongoUrl: mongo.getUri() });
  app = createApp({
    mongoUri: mongo.getUri(),
    sessionSecret: 'smoke-tests-only-session-secret-123456789',
    sessionStore: store,
    serveWeb: false,
    // Assert invitation handoff without sending email or exposing tokens in CI output.
    activationDelivery: {
      mode: 'test',
      send: async (invitation) => deliveries.push(invitation),
    },
  });
});
afterEach(async () => {
  await store?.close();
  vi.unstubAllEnvs();
});

describe('CI critical workflows', () => {
  it('successful login restores an authenticated admin and client session', async () => {
    for (const user of [adminUser, clientUser]) {
      const { agent, response } = await signIn(user);
      expect(response.body.user).toMatchObject({
        id: String(user._id),
        email: user.email,
        role: user.role,
      });
      expect(response.body.user.passwordHash).toBeUndefined();
      expect(
        response.headers['set-cookie'].some(
          (cookie) =>
            cookie.startsWith('zartash.sid=') && cookie.includes('HttpOnly'),
        ),
      ).toBe(true);
      const identity = await agent.get('/api/auth/me');
      expect(identity.status).toBe(200);
      expect(identity.body.user).toEqual(response.body.user);
    }
  });

  it('successful ticket creation persists ownership, activity and an admin notification', async () => {
    const { agent } = await signIn(clientUser);
    const input = {
      title: 'CI service request',
      description: 'Verify the complete ticket creation workflow.',
      priority: 'high',
    };
    const response = await agent
      .post('/api/tickets')
      .set('Origin', origin)
      .send(input);
    expect(response.status).toBe(201);
    const ticketId = response.body.ticket._id;
    const saved = await Ticket.findById(ticketId);
    expect(saved).toMatchObject({ ...input, status: 'open' });
    expect(String(saved.organisationId)).toBe(String(organisation._id));
    expect(String(saved.createdBy)).toBe(String(clientUser._id));
    const detail = await agent.get(`/api/tickets/${ticketId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.activities).toEqual([
      expect.objectContaining({ type: 'created', visibility: 'public' }),
    ]);
    expect(
      await Notification.countDocuments({
        ticketId,
        recipientId: adminUser._id,
        type: 'ticket_created',
      }),
    ).toBe(1);
    const list = await agent.get('/api/tickets');
    expect(list.status).toBe(200);
    expect(list.body.tickets.map((ticket) => ticket._id)).toContain(ticketId);
  });

  it('successful company creation provisions a pending client and refreshes admin directories', async () => {
    const { agent } = await signIn(adminUser);
    const input = {
      companyName: 'New CI Client',
      name: 'CI Contact',
      email: 'new-client@smoke.example.test',
    };
    const response = await agent
      .post('/api/companies')
      .set('Origin', origin)
      .send(input);
    expect(response.status).toBe(201);
    expect(response.body.activationStatus).toBe('sent');
    expect(response.body.activationLink).toBeUndefined();
    const companyId = response.body.organisation._id;
    const saved = await Organisation.findById(companyId);
    expect(saved.name).toBe(input.companyName);
    const user = await User.findById(response.body.user.id);
    expect(user).toMatchObject({
      email: input.email,
      role: 'client_user',
      active: false,
      activationPending: true,
    });
    expect(String(user.organisationId)).toBe(companyId);
    expect(await AccountActivation.countDocuments({ userId: user._id })).toBe(
      1,
    );
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0].email).toBe(input.email);
    const list = await agent
      .get('/api/companies')
      .query({ search: input.companyName });
    expect(list.status).toBe(200);
    expect(list.body.companies).toEqual([
      expect.objectContaining({
        _id: companyId,
        name: input.companyName,
        clientCount: 1,
        ticketCount: 0,
      }),
    ]);
    const selector = await agent.get('/api/organisations');
    expect(selector.status).toBe(200);
    expect(selector.body.organisations).toContainEqual(
      expect.objectContaining({ _id: companyId, name: input.companyName }),
    );
  });
});

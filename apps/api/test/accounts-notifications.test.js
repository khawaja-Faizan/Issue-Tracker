import {
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  describe,
  it,
  expect,
  vi,
} from 'vitest';
import { createServer } from 'node:http';
import { once } from 'node:events';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import MongoStore from 'connect-mongo';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { io as clientSocket } from 'socket.io-client';
import { createApp } from '../src/app.js';
import { attachNotifications } from '../src/realtime/notifications.js';
import {
  Organisation,
  User,
  Ticket,
  TicketActivity,
  Notification,
  AccountActivation,
} from '../src/models.js';
import { activationDelivery } from '../src/services/activationDelivery.js';
let mongo,
  store,
  app,
  server,
  io,
  base,
  orgA,
  orgB,
  admin,
  otherAdmin,
  clientA,
  clientB,
  adminCookie,
  clientCookie,
  deliveries;
const password = 'FeatureTestPassword123!';
const origin = 'http://localhost:5173';
const models = [
  Organisation,
  User,
  Ticket,
  TicketActivity,
  Notification,
  AccountActivation,
];
const sockets = [];
async function login(email) {
  const agent = request.agent(server);
  const response = await agent
    .post('/api/auth/login')
    .send({ email, password });
  expect(response.status).toBe(200);
  return { agent, cookie: response.headers['set-cookie'][0].split(';')[0] };
}
async function connect(cookie, { site = origin, auth = {} } = {}) {
  const socket = clientSocket(base, {
    autoConnect: false,
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    timeout: 3000,
    extraHeaders: { Origin: site, ...(cookie ? { Cookie: cookie } : {}) },
    auth,
  });
  sockets.push(socket);
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (error) => {
      socket.disconnect();
      reject(error);
    });
    socket.connect();
  });
}
const registration = (extra = {}) => ({
  companyName: 'New customer',
  name: 'New Contact',
  email: 'new@example.test',
  password,
  confirmPassword: password,
  ...extra,
});
const newCompany = () => ({
  companyName: 'Invited customer',
  name: 'Invited Contact',
  email: 'invited@example.test',
});
async function ticket() {
  const response = await clientA.post('/api/tickets').send({
    title: 'Feature request',
    description: 'A complete request description',
  });
  expect(response.status).toBe(201);
  return response.body.ticket;
}
beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    instanceOpts: [{ launchTimeout: 60000 }],
  });
  await mongoose.connect(mongo.getUri());
  await Promise.all(models.map((model) => model.init()));
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
beforeEach(async () => {
  await Promise.all(models.map((model) => model.deleteMany({})));
  orgA = await Organisation.create({ name: 'Company A' });
  orgB = await Organisation.create({ name: 'Company B' });
  const hash = await bcrypt.hash(password, 8);
  await User.create([
    {
      name: 'Admin',
      email: 'admin@test.local',
      role: 'platform_admin',
      passwordHash: hash,
    },
    {
      name: 'Other Admin',
      email: 'other@test.local',
      role: 'platform_admin',
      passwordHash: hash,
    },
    {
      name: 'Client A',
      email: 'a@test.local',
      role: 'client_user',
      organisationId: orgA._id,
      passwordHash: hash,
    },
    {
      name: 'Client B',
      email: 'b@test.local',
      role: 'client_user',
      organisationId: orgB._id,
      passwordHash: hash,
    },
  ]);
  deliveries = [];
  store = MongoStore.create({ mongoUrl: mongo.getUri() });
  app = createApp({
    mongoUri: mongo.getUri(),
    sessionSecret: 'feature-tests-only-session-secret-123456789',
    sessionStore: store,
    activationDelivery: {
      mode: 'test',
      send: async (invitation) => deliveries.push(invitation),
    },
  });
  server = createServer(app);
  io = attachNotifications(server, app, { recheckInterval: 100 });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
  ({ agent: admin, cookie: adminCookie } = await login('admin@test.local'));
  ({ agent: otherAdmin } = await login('other@test.local'));
  ({ agent: clientA, cookie: clientCookie } = await login('a@test.local'));
  ({ agent: clientB } = await login('b@test.local'));
});
afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.disconnect();
  await new Promise((resolve) => io.close(resolve));
  await store.close();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
describe('public registration and secure activation', () => {
  it('registers a normalized client and organisation, with no email-verification claim', async () => {
    const response = await request(server)
      .post('/api/auth/register')
      .send(registration({ email: ' New@Example.Test ' }));
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ ok: true, emailVerified: false });
    const user = await User.findOne({ email: 'new@example.test' }).select(
      '+passwordHash',
    );
    expect(user.role).toBe('client_user');
    expect(user.active).toBe(true);
    expect(user.emailVerified).toBe(false);
    expect(await bcrypt.compare(password, user.passwordHash)).toBe(true);
    expect(user.organisationId).toBeTruthy();
    expect(
      (
        await request(server)
          .post('/api/auth/login')
          .send({ email: user.email, password })
      ).status,
    ).toBe(200);
  });
  it('rejects invalid fields, mismatched passwords, role escalation and injected company IDs', async () => {
    for (const extra of [
      { companyName: ' ' },
      { password: 'short', confirmPassword: 'short' },
      { confirmPassword: 'different' },
      { role: 'platform_admin' },
      { organisationId: String(orgB._id) },
    ])
      expect(
        (
          await request(server)
            .post('/api/auth/register')
            .send(registration(extra))
        ).status,
      ).toBe(400);
    expect(await User.countDocuments()).toBe(4);
    expect(await Organisation.countDocuments()).toBe(2);
  });
  it('handles normalized duplicate email and company names without partial accounts', async () => {
    expect(
      (await request(server).post('/api/auth/register').send(registration()))
        .status,
    ).toBe(201);
    expect(
      (
        await request(server)
          .post('/api/auth/register')
          .send(
            registration({
              companyName: 'Other company',
              email: 'NEW@EXAMPLE.TEST',
            }),
          )
      ).status,
    ).toBe(409);
    expect(
      (
        await request(server)
          .post('/api/auth/register')
          .send(
            registration({
              companyName: 'new CUSTOMER',
              email: 'different@example.test',
            }),
          )
      ).status,
    ).toBe(409);
    expect(
      (
        await request(server)
          .post('/api/auth/register')
          .send(
            registration({
              companyName: 'company a',
              email: 'legacy@example.test',
            }),
          )
      ).status,
    ).toBe(409);
    expect(await Organisation.countDocuments()).toBe(3);
  });
  it('rolls back organisation creation if the initial client cannot be saved', async () => {
    vi.spyOn(User, 'create').mockRejectedValueOnce(
      new Error('Simulated account failure'),
    );
    expect(
      (await request(server).post('/api/auth/register').send(registration()))
        .status,
    ).toBe(500);
    expect(await Organisation.countDocuments()).toBe(2);
  });
  it('rate limits abusive registration attempts', async () => {
    for (let attempt = 0; attempt < 10; attempt++)
      expect(
        (await request(server).post('/api/auth/register').send({})).status,
      ).toBe(400);
    expect(
      (await request(server).post('/api/auth/register').send({})).status,
    ).toBe(429);
  });
  it('requires an admin to list/create companies and exposes aggregate counts safely', async () => {
    expect(
      (await request(server).post('/api/companies').send(newCompany())).status,
    ).toBe(401);
    expect(
      (await clientA.post('/api/companies').send(newCompany())).status,
    ).toBe(403);
    expect((await clientA.get('/api/companies')).status).toBe(403);
    const created = await admin.post('/api/companies').send(newCompany());
    expect(created.status).toBe(201);
    expect(created.body.activationLink).toBeUndefined();
    expect(created.body.user.active).toBe(false);
    const list = await admin.get('/api/companies?search=Invited');
    expect(list.body.companies).toHaveLength(1);
    expect(list.body.companies[0]).toMatchObject({
      clientCount: 1,
      ticketCount: 0,
    });
    expect(list.body.companies[0].pendingClientIds).toHaveLength(1);
    expect(
      (await admin.get('/api/organisations')).body.organisations.some(
        (company) => company.name === 'Invited customer',
      ),
    ).toBe(true);
  });
  it('stores only a token digest, activates once, and permits login with the chosen password', async () => {
    await admin.post('/api/companies').send(newCompany());
    expect(deliveries).toHaveLength(1);
    const token = deliveries[0].token;
    const invitation = await AccountActivation.findOne().select('+tokenHash');
    expect(invitation.tokenHash).not.toBe(token);
    expect(deliveries[0].link).toContain('/activate#token=');
    expect(
      (
        await request(server)
          .post('/api/auth/login')
          .send({ email: 'invited@example.test', password })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(server)
          .post('/api/auth/activate')
          .send({ token, password, confirmPassword: password })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(server)
          .post('/api/auth/activate')
          .send({ token, password, confirmPassword: password })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(server)
          .post('/api/auth/login')
          .send({ email: 'invited@example.test', password })
      ).status,
    ).toBe(200);
  });
  it('rejects expired/replaced tokens and prevents resending activation for active users', async () => {
    const created = await admin.post('/api/companies').send(newCompany());
    const old = deliveries[0].token;
    expect(
      (
        await admin
          .post(`/api/users/${created.body.user.id}/activation`)
          .send({})
      ).status,
    ).toBe(200);
    expect(
      (
        await request(server)
          .post('/api/auth/activate')
          .send({ token: old, password, confirmPassword: password })
      ).status,
    ).toBe(400);
    await AccountActivation.updateMany(
      {},
      { $set: { expiresAt: new Date(Date.now() - 1000) } },
    );
    expect(
      (
        await request(server).post('/api/auth/activate').send({
          token: deliveries[1].token,
          password,
          confirmPassword: password,
        })
      ).status,
    ).toBe(400);
    const user = await User.findOne({ role: 'platform_admin' });
    expect(
      (await admin.post(`/api/users/${user._id}/activation`).send({})).status,
    ).toBe(404);
  });
  it('never enables development links in production and refuses unconfigured delivery before writing', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('DEV_ACTIVATION_LINKS', 'true');
    vi.stubEnv('SMTP_HOST', '');
    expect(activationDelivery()).toBeNull();
    const { createCustomer } = await import('../src/services/accounts.js');
    await expect(createCustomer(newCompany(), null)).rejects.toMatchObject({
      status: 503,
    });
    expect(await Organisation.countDocuments()).toBe(2);
  });
});
describe('company-scoped conversations and persisted notifications', () => {
  it('permits public client comments, snapshots role and rejects internal-note injection/cross-company comments', async () => {
    const created = await ticket();
    const comment = await clientA
      .post(`/api/tickets/${created._id}/comments`)
      .send({ message: ' Client reply ' });
    expect(comment.status).toBe(201);
    expect(comment.body.activity).toMatchObject({
      message: 'Client reply',
      actorRole: 'client_user',
      visibility: 'public',
      organisationId: String(orgA._id),
    });
    expect(
      (
        await clientB
          .post(`/api/tickets/${created._id}/comments`)
          .send({ message: 'Cross-company attack' })
      ).status,
    ).toBe(404);
    expect(
      (
        await clientA
          .post(`/api/tickets/${created._id}/comments`)
          .send({ message: 'Hidden', visibility: 'internal' })
      ).status,
    ).toBe(400);
    for (const message of [' ', 'x'.repeat(2001)])
      expect(
        (
          await clientA
            .post(`/api/tickets/${created._id}/comments`)
            .send({ message })
        ).status,
      ).toBe(400);
    expect(
      (
        await clientA
          .post(`/api/tickets/${created._id}/notes`)
          .send({ message: 'Private', visibility: 'internal' })
      ).status,
    ).toBe(403);
  });
  it('keeps admin notes private and does not notify for internal activity', async () => {
    const created = await ticket();
    const count = await Notification.countDocuments();
    await admin
      .post(`/api/tickets/${created._id}/notes`)
      .send({ message: 'Internal only', visibility: 'internal' });
    await admin
      .post(`/api/tickets/${created._id}/comments`)
      .send({ message: 'Public reply' });
    const detail = await clientA.get(`/api/tickets/${created._id}`);
    expect(
      detail.body.activities.some(
        (activity) => activity.message === 'Internal only',
      ),
    ).toBe(false);
    expect(
      detail.body.activities.some(
        (activity) => activity.message === 'Public reply',
      ),
    ).toBe(true);
    expect(await Notification.countDocuments()).toBe(count + 1);
  });
  it('persists one ticket and client-comment notification per active admin, including offline admins', async () => {
    const created = await ticket();
    await clientA
      .post(`/api/tickets/${created._id}/comments`)
      .send({ message: 'Follow-up' });
    expect(await Notification.countDocuments()).toBe(4);
    const list = await otherAdmin.get('/api/notifications');
    expect(list.body.unreadCount).toBe(2);
    expect(
      list.body.notifications.every(
        (item) =>
          item.companyName === 'Company A' && item.ticketId === created._id,
      ),
    ).toBe(true);
    expect(list.body.notifications[0].message).toBeUndefined();
    expect(list.body.notifications[0].recipientId).toBeUndefined();
  });
  it('authorizes notification APIs and isolates read state between admins', async () => {
    await ticket();
    expect(
      (await clientA.get('/api/notifications')).body.notifications,
    ).toEqual([]);
    expect((await request(server).get('/api/notifications')).status).toBe(401);
    const own = (await admin.get('/api/notifications')).body.notifications[0];
    const other = (await otherAdmin.get('/api/notifications')).body
      .notifications[0];
    expect(
      (await admin.patch(`/api/notifications/${other._id}/read`).send({}))
        .status,
    ).toBe(404);
    expect(
      (await admin.patch(`/api/notifications/${own._id}/read`).send({})).status,
    ).toBe(200);
    const readAt = (await Notification.findById(own._id)).readAt;
    await admin.patch(`/api/notifications/${own._id}/read`).send({});
    expect((await Notification.findById(own._id)).readAt).toEqual(readAt);
    expect((await otherAdmin.get('/api/notifications')).body.unreadCount).toBe(
      1,
    );
    await otherAdmin.patch('/api/notifications/read-all').send({});
    expect((await otherAdmin.get('/api/notifications')).body.unreadCount).toBe(
      0,
    );
  });
  it('rolls back ticket/activity creation if notification persistence fails', async () => {
    vi.spyOn(Notification, 'insertMany').mockRejectedValueOnce(
      new Error('Simulated notification failure'),
    );
    expect(
      (
        await clientA.post('/api/tickets').send({
          title: 'Should roll back',
          description: 'No partial transaction',
        })
      ).status,
    ).toBe(500);
    expect(await Ticket.countDocuments()).toBe(0);
    expect(await TicketActivity.countDocuments()).toBe(0);
  });
});
describe('authenticated Socket.IO delivery', () => {
  it('rejects anonymous/disabled sessions and untrusted origins, ignoring forged auth IDs', async () => {
    await expect(connect()).rejects.toBeTruthy();
    const client = await connect(clientCookie, {
      auth: { userId: 'admin', room: 'admins' },
    });
    expect(client.connected).toBe(true);
    await expect(
      connect(adminCookie, { site: 'https://evil.example' }),
    ).rejects.toBeTruthy();
    await User.updateOne(
      { email: 'admin@test.local' },
      { $set: { active: false } },
    );
    await expect(connect(adminCookie)).rejects.toBeTruthy();
  });
  it('delivers committed ticket notifications only to authenticated admins and recovers offline records', async () => {
    const socket = await connect(adminCookie, {
      auth: { userId: 'ignored', room: 'untrusted' },
    });
    const received = once(socket, 'notification:created');
    const created = await ticket();
    const [payload] = await received;
    expect(payload).toMatchObject({
      ticketId: created._id,
      ticketTitle: 'Feature request',
      companyName: 'Company A',
      type: 'ticket_created',
    });
    expect(payload.email).toBeUndefined();
    expect(await Notification.exists({ _id: payload._id })).toBeTruthy();
    socket.disconnect();
    await ticket();
    const reconnected = await connect(adminCookie);
    expect(reconnected.connected).toBe(true);
    expect((await admin.get('/api/notifications')).body.unreadCount).toBe(2);
  });
  it('disconnects immediately on logout and stops delivery after account revocation', async () => {
    const socket = await connect(adminCookie);
    const disconnected = once(socket, 'disconnect');
    expect((await admin.post('/api/auth/logout').send({})).status).toBe(200);
    await disconnected;
    expect(socket.connected).toBe(false);
    const logged = await login('admin@test.local');
    const second = await connect(logged.cookie);
    const revoked = once(second, 'disconnect');
    await User.updateOne(
      { email: 'admin@test.local' },
      { $set: { active: false } },
    );
    await revoked;
    expect(second.connected).toBe(false);
  });
});

it('keeps failed-delivery accounts pending and does not turn disabled clients into activation targets', async () => {
  const { createCustomer } = await import('../src/services/accounts.js');
  const result = await createCustomer(newCompany(), {
    mode: 'smtp',
    send: async () => {
      throw new Error('Simulated mail failure');
    },
  });
  expect(result.activationStatus).toBe('delivery_failed');
  expect(result.activationLink).toBeUndefined();
  expect(result.user.active).toBe(false);
  expect(result.user.activationPending).toBe(true);
  const disabled = await User.findOneAndUpdate(
    { email: 'a@test.local' },
    { $set: { active: false } },
    { new: true },
  );
  expect(
    (await admin.post(`/api/users/${disabled._id}/activation`).send({})).status,
  ).toBe(404);
});
it('resolves concurrent registrations with one company and one safe conflict', async () => {
  const responses = await Promise.all(
    [1, 2].map(() =>
      request(server).post('/api/auth/register').send(registration()),
    ),
  );
  expect(responses.map((response) => response.status).sort()).toEqual([
    201, 409,
  ]);
  expect(await Organisation.countDocuments()).toBe(3);
  expect(await User.countDocuments({ email: 'new@example.test' })).toBe(1);
});
it('never emits a notification from a rolled-back ticket transaction', async () => {
  const socket = await connect(adminCookie);
  const received = vi.fn();
  socket.on('notification:created', received);
  vi.spyOn(Notification, 'insertMany').mockRejectedValueOnce(
    new Error('Simulated persistence failure'),
  );
  expect(
    (
      await clientA.post('/api/tickets').send({
        title: 'Failed ticket',
        description: 'A transaction that must roll back',
      })
    ).status,
  ).toBe(500);
  expect(received).not.toHaveBeenCalled();
  expect(await Notification.countDocuments()).toBe(0);
});

it('delivers only public updates to the owning client, persists offline history and scopes read operations', async () => {
  const socket = await connect(clientCookie, { auth: { room: 'admins' } });
  const received = vi.fn();
  socket.on('notification:created', received);
  const created = await ticket();
  expect(received).not.toHaveBeenCalled();
  const live = once(socket, 'notification:created');
  await admin
    .post(`/api/tickets/${created._id}/comments`)
    .send({ message: 'Public response' });
  const [payload] = await live;
  expect(payload).toMatchObject({ type: 'admin_reply', ticketId: created._id });
  expect(payload.organisationId).toBeUndefined();
  expect(received).toHaveBeenCalledTimes(1);
  await admin
    .post(`/api/tickets/${created._id}/notes`)
    .send({ message: 'Private', visibility: 'internal' });
  expect((await clientA.get('/api/notifications')).body.unreadCount).toBe(1);
  expect((await clientB.get('/api/notifications')).body.notifications).toEqual(
    [],
  );
  expect(
    (await clientB.patch(`/api/notifications/${payload._id}/read`).send({}))
      .status,
  ).toBe(404);
  socket.disconnect();
  await admin
    .patch(`/api/tickets/${created._id}/status`)
    .send({ status: 'resolved' });
  const offline = (await clientA.get('/api/notifications')).body;
  expect(offline.unreadCount).toBe(2);
  expect(offline.notifications.map((item) => item.type)).toContain(
    'status_changed',
  );
  await clientA.patch(`/api/notifications/${payload._id}/read`).send({});
  expect((await clientA.get('/api/notifications')).body.unreadCount).toBe(1);
  await clientA.patch('/api/notifications/read-all').send({});
  expect((await clientA.get('/api/notifications')).body.unreadCount).toBe(0);
  await User.updateOne(
    { email: 'a@test.local' },
    { $set: { organisationId: orgB._id } },
  );
  expect((await clientA.get('/api/notifications')).body.notifications).toEqual(
    [],
  );
  expect(
    (await clientA.patch(`/api/notifications/${payload._id}/read`).send({}))
      .status,
  ).toBe(404);
});
it('disconnects a client socket when its organisation changes', async () => {
  const socket = await connect(clientCookie);
  const disconnected = once(socket, 'disconnect');
  await User.updateOne(
    { email: 'a@test.local' },
    { $set: { organisationId: orgB._id } },
  );
  await disconnected;
  expect(socket.connected).toBe(false);
});

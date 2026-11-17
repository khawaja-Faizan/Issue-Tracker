import {
  beforeAll,
  afterAll,
  afterEach,
  beforeEach,
  describe,
  it,
  expect,
  vi,
} from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import MongoStore from 'connect-mongo';
import { seedDemo } from '../src/services/seed.js';
import { createApp } from '../src/app.js';
import {
  Organisation,
  User,
  Ticket,
  TicketActivity,
  Notification,
  AccountActivation,
} from '../src/models.js';
let mongod, store, app, admin, clientA, clientB, orgA, orgB;
const secret = 'test-session-secret-is-long-enough-123456789';
async function login(email) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/login')
    .send({ email, password: 'TestPassword123!' });
  expect(res.status).toBe(200);
  return agent;
}
beforeAll(async () => {
  mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongod.getUri());
  await Promise.all([
    Organisation.init(),
    User.init(),
    Ticket.init(),
    TicketActivity.init(),
    Notification.init(),
    AccountActivation.init(),
  ]);
}, 90000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongod?.stop();
});
afterEach(async () => {
  await store?.close();
});
beforeEach(async () => {
  store = MongoStore.create({ mongoUrl: mongod.getUri() });
  app = createApp({
    mongoUri: mongod.getUri(),
    sessionSecret: secret,
    sessionStore: store,
  });
  await Promise.all([
    TicketActivity.deleteMany({}),
    Notification.deleteMany({}),
    AccountActivation.deleteMany({}),
    Ticket.deleteMany({}),
    User.deleteMany({}),
    Organisation.deleteMany({}),
  ]);
  orgA = await Organisation.create({ name: 'Company A' });
  orgB = await Organisation.create({ name: 'Company B' });
  const hash = await bcrypt.hash('TestPassword123!', 8);
  await User.create([
    {
      name: 'Admin',
      email: 'admin@test.local',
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
  admin = await login('admin@test.local');
  clientA = await login('a@test.local');
  clientB = await login('b@test.local');
});
describe('secure service portal', () => {
  it('requires login', async () => {
    expect((await request(app).get('/api/tickets')).status).toBe(401);
  });
  it('client creates ticket scoped to own company and cannot forge organisationId', async () => {
    const forged = await clientA.post('/api/tickets').send({
      title: 'Valid title',
      description: 'Valid description',
      priority: 'high',
      organisationId: String(orgB._id),
    });
    expect(forged.status).toBe(400);
    const created = await clientA.post('/api/tickets').send({
      title: 'Valid title',
      description: 'Valid description',
      priority: 'high',
    });
    expect(created.status).toBe(201);
    expect(String(created.body.ticket.organisationId)).toBe(String(orgA._id));
  });
  it('blocks cross-company listing, detail and dashboard leakage', async () => {
    const created = await clientA.post('/api/tickets').send({
      title: 'Company A ticket',
      description: 'Sensitive company A content',
      priority: 'high',
    });
    const id = created.body.ticket._id;
    const list = await clientB.get('/api/tickets');
    expect(list.body.tickets).toHaveLength(0);
    expect((await clientB.get(`/api/tickets/${id}`)).status).toBe(404);
    expect((await clientB.get('/api/dashboard')).body.total).toBe(0);
    expect((await clientA.get(`/api/tickets/${id}`)).status).toBe(200);
    expect((await admin.get(`/api/tickets/${id}`)).status).toBe(200);
  });
  it('restricts client status updates, assignment and notes', async () => {
    const created = await clientA
      .post('/api/tickets')
      .send({ title: 'Request example', description: 'A valid description' });
    const id = created.body.ticket._id;
    expect(
      (
        await clientA
          .patch(`/api/tickets/${id}/status`)
          .send({ status: 'closed' })
      ).status,
    ).toBe(403);
    expect(
      (
        await clientA
          .post(`/api/tickets/${id}/notes`)
          .send({ message: 'Attack' })
      ).status,
    ).toBe(403);
    expect(
      (
        await clientA
          .patch(`/api/tickets/${id}/assign`)
          .send({ userId: String(orgB._id) })
      ).status,
    ).toBe(403);
  });
  it('admin updates ticket and adds public and internal notes; client sees only public notes', async () => {
    const created = await clientA
      .post('/api/tickets')
      .send({ title: 'A request', description: 'Detailed issue description' });
    const id = created.body.ticket._id;
    expect(
      (
        await admin
          .patch(`/api/tickets/${id}/status`)
          .send({ status: 'in_progress' })
      ).status,
    ).toBe(200);
    expect(
      (
        await admin
          .post(`/api/tickets/${id}/notes`)
          .send({ message: 'Customer update', visibility: 'public' })
      ).status,
    ).toBe(201);
    expect(
      (
        await admin
          .post(`/api/tickets/${id}/notes`)
          .send({ message: 'Private admin only', visibility: 'internal' })
      ).status,
    ).toBe(201);
    const client = await clientA.get(`/api/tickets/${id}`);
    expect(
      client.body.activities.some((x) => x.message === 'Customer update'),
    ).toBe(true);
    expect(
      client.body.activities.some((x) => x.message === 'Private admin only'),
    ).toBe(false);
    expect(
      (await admin.get(`/api/tickets/${id}`)).body.activities,
    ).toHaveLength(4);
  });
  it('prevents cross-origin mutations', async () => {
    const res = await clientA
      .post('/api/tickets')
      .set('Origin', 'https://evil.example')
      .send({ title: 'Malicious title', description: 'Malicious description' });
    expect(res.status).toBe(403);
  });
});

// These checks run against a disposable replica set, never the configured Atlas database.
describe('authentication, validation and persistence', () => {
  it('rejects invalid credentials and limits failed login attempts', async () => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'missing@test.local', password: 'wrong' });
      expect(response.status).toBe(401);
    }
    expect(
      (
        await request(app)
          .post('/api/auth/login')
          .send({ email: 'missing@test.local', password: 'wrong' })
      ).status,
    ).toBe(429);
  });
  it('logs out and invalidates the persisted session', async () => {
    expect((await clientA.get('/api/auth/me')).body.user.email).toBe(
      'a@test.local',
    );
    const response = await clientA.post('/api/auth/logout').send({});
    expect(response.status).toBe(200);
    expect(response.headers['set-cookie'][0]).toContain(
      'Expires=Thu, 01 Jan 1970',
    );
    expect((await clientA.get('/api/auth/me')).status).toBe(401);
    expect((await clientA.get('/api/tickets')).status).toBe(401);
  });
  it('rotates session cookies on login and never returns password hashes', async () => {
    const agent = request.agent(app);
    const first = await agent
      .post('/api/auth/login')
      .send({ email: 'a@test.local', password: 'TestPassword123!' });
    const second = await agent
      .post('/api/auth/login')
      .send({ email: 'a@test.local', password: 'TestPassword123!' });
    expect(first.headers['set-cookie'][0]).not.toBe(
      second.headers['set-cookie'][0],
    );
    expect(first.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(first.headers['set-cookie'][0]).toContain('SameSite=Lax');
    expect(first.body.user.passwordHash).toBeUndefined();
    expect((await agent.get('/api/auth/me')).headers['cache-control']).toBe(
      'no-store',
    );
  });
  it('revokes sessions when the account is disabled', async () => {
    await User.updateOne(
      { email: 'a@test.local' },
      { $set: { active: false } },
    );
    expect((await clientA.get('/api/tickets')).status).toBe(401);
  });
  it('fails closed for a client account without an organisation', async () => {
    await User.collection.updateOne(
      { email: 'a@test.local' },
      { $set: { organisationId: null } },
    );
    expect((await clientA.get('/api/tickets')).status).toBe(403);
    expect((await clientA.get('/api/dashboard')).status).toBe(403);
    expect(
      (
        await clientA
          .post('/api/tickets')
          .send({ title: 'Valid title', description: 'Valid description' })
      ).status,
    ).toBe(403);
  });
  it('restricts admin directories and creation privileges', async () => {
    expect((await clientA.get('/api/organisations')).status).toBe(403);
    expect((await clientA.get('/api/users/assignees')).status).toBe(403);
    expect(
      (
        await admin
          .post('/api/tickets')
          .send({ title: 'Valid title', description: 'Valid description' })
      ).status,
    ).toBe(403);
    expect(
      (await admin.get('/api/organisations')).body.organisations,
    ).toHaveLength(2);
  });
  it('validates bodies, IDs, filters and JSON without echoing request bodies', async () => {
    expect(
      (
        await clientA
          .post('/api/tickets')
          .send({ title: ' ', description: 'tiny' })
      ).status,
    ).toBe(400);
    expect((await clientA.get('/api/tickets/invalid-id')).status).toBe(404);
    expect(
      (await clientA.get(`/api/tickets/${new mongoose.Types.ObjectId()}`))
        .status,
    ).toBe(404);
    expect((await clientA.get('/api/tickets?status=invalid')).status).toBe(400);
    const malformed = await clientA
      .post('/api/tickets')
      .set('Content-Type', 'application/json')
      .send('{"secret":"private-value",');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error).toBe('Invalid JSON body');
    expect(
      (
        await clientA
          .post('/api/tickets')
          .send({ title: 'Title', description: 'x'.repeat(40000) })
      ).status,
    ).toBe(413);
  });
  it('rejects simple content types and cross-site metadata', async () => {
    expect(
      (await clientA.post('/api/auth/logout').type('form').send({})).status,
    ).toBe(403);
    expect(
      (
        await clientA
          .post('/api/auth/logout')
          .set('Sec-Fetch-Site', 'cross-site')
          .send({})
      ).status,
    ).toBe(403);
    expect(
      (
        await clientA
          .post('/api/auth/logout')
          .set('Origin', 'http://localhost:5173')
          .send({})
      ).status,
    ).toBe(200);
  });
  it('persists assignments and complete public audit history; rejects client assignees', async () => {
    const created = await clientA.post('/api/tickets').send({
      title: 'Assignment request',
      description: 'Details for assignment',
    });
    const id = created.body.ticket._id;
    const user = await User.findOne({ role: 'platform_admin' });
    const client = await User.findOne({ email: 'b@test.local' });
    expect(
      (
        await admin
          .patch(`/api/tickets/${id}/assign`)
          .send({ userId: String(client._id) })
      ).status,
    ).toBe(400);
    expect(
      (
        await admin
          .patch(`/api/tickets/${id}/assign`)
          .send({ userId: String(user._id) })
      ).status,
    ).toBe(200);
    expect(
      (
        await admin
          .patch(`/api/tickets/${id}/assign`)
          .send({ userId: String(user._id) })
      ).status,
    ).toBe(200);
    expect(
      (
        await admin
          .patch(`/api/tickets/${id}/status`)
          .send({ status: 'resolved' })
      ).status,
    ).toBe(200);
    expect(
      (
        await admin
          .patch(`/api/tickets/${id}/status`)
          .send({ status: 'resolved' })
      ).status,
    ).toBe(200);
    const saved = await Ticket.findById(id);
    expect(String(saved.assignedTo)).toBe(String(user._id));
    expect(saved.status).toBe('resolved');
    const detail = await clientA.get(`/api/tickets/${id}`);
    expect(detail.body.activities.map((a) => a.type)).toEqual([
      'created',
      'assigned',
      'status_changed',
    ]);
    expect(detail.body.activities[2]).toMatchObject({
      from: 'open',
      to: 'resolved',
    });
    expect((await clientA.get('/api/dashboard')).body.byStatus.resolved).toBe(
      1,
    );
    expect(
      (await clientB.get(`/api/tickets?organisationId=${orgA._id}`)).body
        .tickets,
    ).toHaveLength(0);
  });
  it('rolls back ticket creation and status changes when audit persistence fails', async () => {
    const created = await clientA
      .post('/api/tickets')
      .send({ title: 'Rollback request', description: 'Details for rollback' });
    const id = created.body.ticket._id;
    const spy = vi
      .spyOn(TicketActivity, 'create')
      .mockRejectedValue(new Error('Simulated audit failure'));
    try {
      expect(
        (
          await admin
            .patch(`/api/tickets/${id}/status`)
            .send({ status: 'closed' })
        ).status,
      ).toBe(500);
      expect((await Ticket.findById(id)).status).toBe('open');
      expect(
        (
          await clientA.post('/api/tickets').send({
            title: 'Should roll back',
            description: 'No partial ticket should remain',
          })
        ).status,
      ).toBe(500);
      expect(await Ticket.countDocuments()).toBe(1);
      expect(await TicketActivity.countDocuments()).toBe(1);
    } finally {
      spy.mockRestore();
    }
  });
  it('filters and paginates only the authenticated organisation', async () => {
    const user = await User.findOne({ email: 'a@test.local' });
    await Ticket.insertMany(
      Array.from({ length: 21 }, (_, index) => ({
        organisationId: orgA._id,
        createdBy: user._id,
        title: `Request ${index}`,
        description: 'Test details',
        status: 'open',
      })),
    );
    const page = await clientA.get('/api/tickets?page=2&status=open');
    expect(page.body).toMatchObject({ total: 21, page: 2, pages: 2 });
    expect(page.body.tickets).toHaveLength(1);
    expect(
      (await clientB.get('/api/tickets?page=2&status=open')).body.total,
    ).toBe(0);
  });
});

it('seeds repeatably without resetting existing passwords or activation state', async () => {
  const passwords = {
    adminPassword: 'DemoTestAdminPass123!',
    clientPassword: 'DemoTestClientPass123!',
  };
  await seedDemo(passwords);
  const user = await User.findOne({ email: 'client.a@zartash.demo' }).select(
    '+passwordHash',
  );
  expect(
    await bcrypt.compare(passwords.clientPassword, user.passwordHash),
  ).toBe(true);
  await User.updateOne(
    { _id: user._id },
    { $set: { active: false, name: 'Preserved name' } },
  );
  await seedDemo({
    adminPassword: 'ChangedAdminPassword123!',
    clientPassword: 'ChangedClientPassword123!',
  });
  const preserved = await User.findById(user._id).select('+passwordHash');
  expect(preserved.passwordHash).toBe(user.passwordHash);
  expect(preserved.active).toBe(false);
  expect(preserved.name).toBe('Preserved name');
  expect(await Ticket.countDocuments()).toBe(3);
  expect(await TicketActivity.countDocuments()).toBe(3);
  expect(await User.countDocuments({ email: /@zartash\.demo$/ })).toBe(3);
});
it('retries concurrent status writes and preserves each actual transition', async () => {
  const created = await clientA.post('/api/tickets').send({
    title: 'Concurrent updates',
    description: 'Two administrators update the same ticket',
  });
  const id = created.body.ticket._id;
  const responses = await Promise.all(
    ['in_progress', 'resolved'].map((status) =>
      admin.patch(`/api/tickets/${id}/status`).send({ status }),
    ),
  );
  expect(responses.map((response) => response.status)).toEqual([200, 200]);
  const changes = await TicketActivity.find({
    ticketId: id,
    type: 'status_changed',
  })
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  expect(changes).toHaveLength(2);
  expect(changes[0].from).toBe('open');
  expect(changes[1].from).toBe(changes[0].to);
  expect((await Ticket.findById(id)).status).toBe(changes[1].to);
});

describe('business context and queue filters', () => {
  async function fixtures() {
    const a = await User.findOne({ email: 'a@test.local' });
    const b = await User.findOne({ email: 'b@test.local' });
    const operator = await User.findOne({ role: 'platform_admin' });
    const rows = await Ticket.create([
      {
        organisationId: orgA._id,
        createdBy: a._id,
        title: 'Access report',
        description: 'Report issue',
        priority: 'urgent',
        status: 'open',
        assignedTo: operator._id,
      },
      {
        organisationId: orgA._id,
        createdBy: a._id,
        title: 'Billing question',
        description: 'Billing issue',
        priority: 'low',
        status: 'resolved',
      },
      {
        organisationId: orgB._id,
        createdBy: b._id,
        title: 'Access portal',
        description: 'Portal issue',
        priority: 'high',
        status: 'in_progress',
      },
    ]);
    return { rows, operator };
  }
  it('scopes admin lists and every chart to the selected business', async () => {
    await fixtures();
    const list = await admin.get(`/api/tickets?organisationId=${orgA._id}`);
    expect(list.body.total).toBe(2);
    expect(
      list.body.tickets.every(
        (ticket) => ticket.organisationId._id === String(orgA._id),
      ),
    ).toBe(true);
    const dashboard = await admin.get(
      `/api/dashboard?organisationId=${orgB._id}`,
    );
    expect(dashboard.body).toMatchObject({
      total: 1,
      byStatus: { in_progress: 1, open: 0 },
      byPriority: { high: 1, urgent: 0 },
    });
    expect(dashboard.body.byBusiness).toHaveLength(1);
    expect(dashboard.body.byBusiness[0].name).toBe('Company B');
    const all = await admin.get('/api/dashboard');
    expect(all.body.total).toBe(3);
    expect(all.body.byBusiness).toHaveLength(2);
  });
  it('ignores forged client context for lists, counts, charts and direct IDs', async () => {
    const { rows } = await fixtures();
    const list = await clientA.get(`/api/tickets?organisationId=${orgB._id}`);
    expect(list.body.total).toBe(2);
    const dashboard = await clientA.get(
      `/api/dashboard?organisationId=${orgB._id}`,
    );
    expect(dashboard.body.total).toBe(2);
    expect(dashboard.body.byPriority.high).toBe(0);
    expect(dashboard.body.byBusiness).toBeUndefined();
    expect((await clientA.get(`/api/tickets/${rows[2]._id}`)).status).toBe(404);
    expect((await clientA.get('/api/organisations')).status).toBe(403);
  });
  it('validates admin organisation IDs and returns empty data for a business without tickets', async () => {
    expect((await admin.get('/api/tickets?organisationId=bad')).status).toBe(
      400,
    );
    expect((await admin.get('/api/dashboard?organisationId=bad')).status).toBe(
      400,
    );
    const company = await Organisation.create({ name: 'Empty business' });
    expect(
      (await admin.get(`/api/dashboard?organisationId=${company._id}`)).body
        .total,
    ).toBe(0);
    expect(
      (await admin.get(`/api/tickets?organisationId=${company._id}`)).body
        .tickets,
    ).toEqual([]);
  });
  it('combines literal title/ID search, priority, status and admin assignee filters', async () => {
    const { rows, operator } = await fixtures();
    const query = `organisationId=${orgA._id}&search=Access&status=open&priority=urgent&assignee=${operator._id}`;
    expect((await admin.get(`/api/tickets?${query}`)).body.total).toBe(1);
    expect(
      (
        await clientA.get(
          `/api/tickets?search=ZT-${String(rows[0]._id).slice(-6)}`,
        )
      ).body.total,
    ).toBe(1);
    expect(
      (await clientB.get(`/api/tickets?search=${rows[0]._id}`)).body.total,
    ).toBe(0);
    expect((await admin.get('/api/tickets?search=%2E%2A')).body.total).toBe(0);
    expect(
      (await admin.get('/api/tickets?assignee=unassigned')).body.total,
    ).toBe(2);
    expect((await admin.get('/api/tickets?priority=invalid')).status).toBe(400);
    expect((await admin.get('/api/tickets?assignee=invalid')).status).toBe(400);
    expect((await admin.get('/api/tickets?sort=invalid')).status).toBe(400);
    expect((await admin.get('/api/tickets?page=-1')).status).toBe(400);
  });
  it('sorts title and semantic priority on the server', async () => {
    await fixtures();
    const sorted = await admin.get('/api/tickets?sort=priority');
    expect(sorted.body.tickets.map((ticket) => ticket.priority)).toEqual([
      'urgent',
      'high',
      'low',
    ]);
    const alphabetic = await admin.get('/api/tickets?sort=title');
    expect(alphabetic.body.tickets.map((ticket) => ticket.title)).toEqual([
      'Access portal',
      'Access report',
      'Billing question',
    ]);
  });
});

// Admin board URLs always bind the selected company and ticket together on the server.
describe('admin client request boards', () => {
  const input = {
    title: 'Board request',
    description: 'Created from the client board',
    priority: 'high',
  };
  const base = () => `/api/companies/${orgA._id}`;
  async function createClientTicket() {
    const result = await clientA.post('/api/tickets').send(input);
    expect(result.status).toBe(201);
    return result.body.ticket;
  }
  it('requires an admin for every board endpoint while preserving client ticket workflows', async () => {
    const ticket = await createClientTicket();
    expect((await request(app).get(base())).status).toBe(401);
    for (const client of [clientA, clientB]) {
      expect((await client.get(base())).status).toBe(403);
      expect((await client.get(`${base()}/tickets?status=open`)).status).toBe(
        403,
      );
      expect((await client.post(`${base()}/tickets`).send(input)).status).toBe(
        403,
      );
      for (const [action, values] of [
        ['status', { status: 'closed' }],
        ['assign', { userId: null }],
        ['archive', { archived: true }],
      ]) {
        expect(
          (
            await client
              .patch(`${base()}/tickets/${ticket._id}/${action}`)
              .send(values)
          ).status,
        ).toBe(403);
      }
    }
    expect((await admin.get(base())).body.organisation.name).toBe('Company A');
    expect((await admin.get('/api/companies/bad-id')).status).toBe(404);
    expect(
      (await admin.get(`/api/companies/${new mongoose.Types.ObjectId()}`))
        .status,
    ).toBe(404);
    expect((await clientA.get(`/api/tickets/${ticket._id}`)).status).toBe(200);
  });
  it('creates a company-owned request on behalf of its client with initial status and assignment history', async () => {
    const actor = await User.findOne({ role: 'platform_admin' });
    const created = await admin
      .post(`${base()}/tickets`)
      .send({ ...input, status: 'in_progress', assignedTo: String(actor._id) });
    expect(created.status).toBe(201);
    const saved = await Ticket.findById(created.body.ticket._id);
    expect(String(saved.organisationId)).toBe(String(orgA._id));
    expect(String(saved.createdBy)).toBe(String(actor._id));
    expect(String(saved.assignedTo)).toBe(String(actor._id));
    expect(saved.status).toBe('in_progress');
    const history = await TicketActivity.find({ ticketId: saved._id }).sort({
      createdAt: 1,
      _id: 1,
    });
    expect(history.map((event) => event.type)).toEqual(['created', 'assigned']);
    expect(history.every((event) => event.actorRole === 'platform_admin')).toBe(
      true,
    );
    expect(await Notification.countDocuments()).toBe(0);
    expect((await clientA.get(`/api/tickets/${saved._id}`)).status).toBe(200);
    expect((await clientB.get(`/api/tickets/${saved._id}`)).status).toBe(404);
    expect(
      (
        await admin
          .post(`${base()}/tickets`)
          .send({ ...input, organisationId: String(orgB._id) })
      ).status,
    ).toBe(400);
  });
  it('paginates company/status columns and includes legacy records without archive fields', async () => {
    const user = await User.findOne({ email: 'a@test.local' });
    await Ticket.insertMany(
      Array.from({ length: 20 }, (_, index) => ({
        ...input,
        title: `Board ${index}`,
        organisationId: orgA._id,
        createdBy: user._id,
      })),
    );
    await Ticket.collection.insertOne({
      ...input,
      status: 'open',
      organisationId: orgA._id,
      createdBy: user._id,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await clientB.post('/api/tickets').send(input);
    const first = await admin.get(`${base()}/tickets?status=open`);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ total: 21, page: 1, pages: 2 });
    expect(first.body.tickets).toHaveLength(20);
    expect(
      first.body.tickets.every(
        (ticket) => ticket.organisationId === String(orgA._id),
      ),
    ).toBe(true);
    const second = await admin.get(`${base()}/tickets?status=open&page=2`);
    expect(second.body.tickets).toHaveLength(1);
    expect(
      (await admin.get(`${base()}/tickets?status=closed`)).body.total,
    ).toBe(0);
    for (const query of [
      'status=bad',
      'status=open&page=-1',
      'status=open&archived=invalid',
      `status=open&organisationId=${orgB._id}`,
    ]) {
      expect((await admin.get(`${base()}/tickets?${query}`)).status).toBe(400);
    }
  });
  it('rejects tickets from another URL company for status, assignment and archiving', async () => {
    const ticket = await createClientTicket();
    const other = `/api/companies/${orgB._id}/tickets/${ticket._id}`;
    for (const [action, values] of [
      ['status', { status: 'closed' }],
      ['assign', { userId: null }],
      ['archive', { archived: true }],
    ]) {
      expect(
        (await admin.patch(`${other}/${action}`).send(values)).status,
      ).toBe(404);
    }
    expect((await Ticket.findById(ticket._id)).status).toBe('open');
    expect((await Ticket.findById(ticket._id)).archivedAt).toBeNull();
    expect(await TicketActivity.countDocuments({ ticketId: ticket._id })).toBe(
      1,
    );
  });
  it('persists effective moves, assignment and unassignment without duplicate status history', async () => {
    const ticket = await createClientTicket();
    const actor = await User.findOne({ role: 'platform_admin' });
    const path = `${base()}/tickets/${ticket._id}`;
    for (let retry = 0; retry < 2; retry++)
      expect(
        (await admin.patch(`${path}/status`).send({ status: 'resolved' }))
          .status,
      ).toBe(200);
    expect(
      (await admin.patch(`${path}/assign`).send({ userId: String(actor._id) }))
        .status,
    ).toBe(200);
    expect(
      (await admin.patch(`${path}/assign`).send({ userId: null })).status,
    ).toBe(200);
    const saved = await Ticket.findById(ticket._id);
    expect(saved.status).toBe('resolved');
    expect(saved.assignedTo).toBeNull();
    const history = await TicketActivity.find({ ticketId: ticket._id }).sort({
      createdAt: 1,
      _id: 1,
    });
    expect(history.map((event) => event.type)).toEqual([
      'created',
      'status_changed',
      'assigned',
      'assigned',
    ]);
    expect(history[1]).toMatchObject({ from: 'open', to: 'resolved' });
    expect(history[3].to).toBeNull();
  });
  it('archives and restores reversibly while retaining client-visible request history', async () => {
    const ticket = await createClientTicket();
    const path = `${base()}/tickets/${ticket._id}/archive`;
    for (let retry = 0; retry < 2; retry++)
      expect((await admin.patch(path).send({ archived: true })).status).toBe(
        200,
      );
    expect((await admin.get(`${base()}/tickets?status=open`)).body.total).toBe(
      0,
    );
    expect(
      (await admin.get(`${base()}/tickets?status=open&archived=true`)).body
        .total,
    ).toBe(1);
    const saved = await Ticket.findById(ticket._id);
    expect(saved.archivedAt).toBeTruthy();
    expect(saved.archivedBy).toBeTruthy();
    const detail = await clientA.get(`/api/tickets/${ticket._id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.activities.map((event) => event.type)).toEqual([
      'created',
      'archived',
    ]);
    expect((await clientA.get('/api/tickets')).body.total).toBe(1);
    expect((await admin.patch(path).send({ archived: false })).status).toBe(
      200,
    );
    expect((await admin.get(`${base()}/tickets?status=open`)).body.total).toBe(
      1,
    );
    expect((await Ticket.findById(ticket._id)).archivedAt).toBeNull();
    expect(
      (await clientA.get(`/api/tickets/${ticket._id}`)).body.activities.map(
        (event) => event.type,
      ),
    ).toEqual(['created', 'archived', 'restored']);
  });
  it('rejects invalid or inactive assignees before creating partial tickets', async () => {
    const client = await User.findOne({ email: 'a@test.local' });
    const inactive = await User.create({
      name: 'Inactive admin',
      email: 'inactive@test.local',
      passwordHash: 'test-only-unusable-hash',
      role: 'platform_admin',
      active: false,
    });
    for (const assignedTo of [
      'bad-id',
      String(client._id),
      String(inactive._id),
    ]) {
      expect(
        (await admin.post(`${base()}/tickets`).send({ ...input, assignedTo }))
          .status,
      ).toBe(400);
    }
    expect(await Ticket.countDocuments()).toBe(0);
    const ticket = await createClientTicket();
    expect(
      (
        await admin
          .patch(`${base()}/tickets/${ticket._id}/assign`)
          .send({ userId: String(client._id) })
      ).status,
    ).toBe(400);
  });
  it('rolls back admin creation and archive state if the matching audit write fails', async () => {
    const ticket = await createClientTicket();
    const spy = vi
      .spyOn(TicketActivity, 'create')
      .mockRejectedValue(new Error('Simulated audit failure'));
    try {
      expect((await admin.post(`${base()}/tickets`).send(input)).status).toBe(
        500,
      );
      expect(
        (
          await admin
            .patch(`${base()}/tickets/${ticket._id}/archive`)
            .send({ archived: true })
        ).status,
      ).toBe(500);
      expect(await Ticket.countDocuments()).toBe(1);
      expect((await Ticket.findById(ticket._id)).archivedAt).toBeNull();
      expect(await TicketActivity.countDocuments()).toBe(1);
    } finally {
      spy.mockRestore();
    }
  });
});

it('seeds custom normalized emails and preserves their existing credentials on repeat', async () => {
  const settings = {
    adminPassword: 'CustomSeedAdminPass123!',
    clientPassword: 'CustomSeedClientPass123!',
    adminEmail: ' Assessment.Admin@Example.Test ',
    clientAEmail: 'assessment.a@example.test',
    clientBEmail: 'assessment.b@example.test',
  };
  await seedDemo(settings);
  const user = await User.findOne({
    email: 'assessment.a@example.test',
  }).select('+passwordHash');
  expect(user.role).toBe('client_user');
  expect(await bcrypt.compare(settings.clientPassword, user.passwordHash)).toBe(
    true,
  );
  expect(
    (await User.findOne({ email: 'assessment.admin@example.test' })).role,
  ).toBe('platform_admin');
  const other = await User.findOne({ email: 'assessment.b@example.test' });
  expect(String(other.organisationId)).not.toBe(String(user.organisationId));
  await seedDemo({ ...settings, clientPassword: 'ChangedSeedClientPass123!' });
  expect(
    (await User.findById(user._id).select('+passwordHash')).passwordHash,
  ).toBe(user.passwordHash);
  expect(await User.countDocuments({ email: /@example\.test$/ })).toBe(3);
  expect(await User.countDocuments({ email: /@zartash\.demo$/ })).toBe(0);
});
it('rejects invalid and duplicate seed emails before writing any records', async () => {
  const settings = {
    adminPassword: 'ValidSeedAdminPass123!',
    clientPassword: 'ValidSeedClientPass123!',
  };
  for (const emails of [
    { adminEmail: 'invalid' },
    { adminEmail: ' SAME@example.test ', clientAEmail: 'same@example.test' },
  ]) {
    await expect(seedDemo({ ...settings, ...emails })).rejects.toThrow(
      'Seed emails must be valid and distinct',
    );
  }
  expect(await Organisation.countDocuments()).toBe(2);
  expect(await User.countDocuments()).toBe(3);
  expect(await Ticket.countDocuments()).toBe(0);
});

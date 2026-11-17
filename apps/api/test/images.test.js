import {
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  it,
  expect,
  vi,
} from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import MongoStore from 'connect-mongo';
import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import {
  Organisation,
  User,
  Ticket,
  TicketImage,
  TicketActivity,
  Notification,
} from '../src/models.js';
let mongo, store, app, admin, client, other, org, png;
const origin = 'http://localhost:5173';
const payload = {
  title: 'Request with images',
  description: 'Please review these screenshots.',
};
const models = [
  Organisation,
  User,
  Ticket,
  TicketImage,
  TicketActivity,
  Notification,
];
const upload = (agent = client, path = '/api/tickets', body = payload) =>
  agent.post(path).set('Origin', origin).field('payload', JSON.stringify(body));
beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri());
  await Promise.all(models.map((model) => model.init()));
  png = await sharp({
    create: { width: 32, height: 24, channels: 3, background: '#156c63' },
  })
    .png()
    .toBuffer();
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
beforeEach(async () => {
  await Promise.all(models.map((model) => model.deleteMany({})));
  org = await Organisation.create({ name: 'Image Client A' });
  const orgB = await Organisation.create({ name: 'Image Client B' });
  const hash = await bcrypt.hash('ImageTestPassword123!', 8);
  await User.create([
    {
      name: 'Admin',
      email: 'admin@images.test',
      role: 'platform_admin',
      passwordHash: hash,
    },
    {
      name: 'Client',
      email: 'client@images.test',
      role: 'client_user',
      organisationId: org._id,
      passwordHash: hash,
    },
    {
      name: 'Other',
      email: 'other@images.test',
      role: 'client_user',
      organisationId: orgB._id,
      passwordHash: hash,
    },
  ]);
  store = MongoStore.create({ mongoUrl: mongo.getUri() });
  app = createApp({
    mongoUri: mongo.getUri(),
    sessionSecret: 'image-tests-only-session-secret-123456789',
    sessionStore: store,
    serveWeb: false,
  });
  for (const [email, save] of [
    ['admin@images.test', (agent) => (admin = agent)],
    ['client@images.test', (agent) => (client = agent)],
    ['other@images.test', (agent) => (other = agent)],
  ]) {
    const agent = request.agent(app);
    expect(
      (
        await agent
          .post('/api/auth/login')
          .send({ email, password: 'ImageTestPassword123!' })
      ).status,
    ).toBe(200);
    save(agent);
  }
});
afterEach(async () => {
  vi.restoreAllMocks();
  await store?.close();
});

it('stores up to three normalized images atomically and authorizes metadata and binary reads', async () => {
  const created = await upload()
    .attach('images', png, {
      filename: 'capture.png',
      contentType: 'image/png',
    })
    .attach('images', png, { filename: 'second.png', contentType: 'image/png' })
    .attach('images', png, { filename: 'third.png', contentType: 'image/png' });
  expect(created.status).toBe(201);
  const id = created.body.ticket._id;
  const detail = await admin.get(`/api/tickets/${id}`);
  expect(detail.body.images).toHaveLength(3);
  expect(detail.body.images[0].data).toBeUndefined();
  const imageId = detail.body.images[0]._id;
  const path = `/api/tickets/${id}/images/${imageId}`;
  for (const agent of [admin, client]) {
    const image = await agent.get(path);
    expect(image.status).toBe(200);
    expect(image.headers['content-type']).toContain('image/webp');
    expect(image.headers['cache-control']).toBe('no-store');
    expect(image.headers['x-content-type-options']).toBe('nosniff');
    const metadata = await sharp(image.body).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.exif).toBeUndefined();
  }
  expect((await other.get(`/api/tickets/${id}`)).status).toBe(404);
  expect((await other.get(path)).status).toBe(404);
  expect((await request(app).get(path)).status).toBe(401);
  const another = await client.post('/api/tickets').send(payload);
  expect(
    (
      await admin.get(
        `/api/tickets/${another.body.ticket._id}/images/${imageId}`,
      )
    ).status,
  ).toBe(404);
});
it('rejects spoofed, corrupt, excessive and oversized files without partial records', async () => {
  for (const [bytes, type] of [
    [Buffer.from('not an image'), 'image/png'],
    [
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      'image/png',
    ],
    [png, 'application/pdf'],
  ])
    expect(
      (
        await upload().attach('images', bytes, {
          filename: 'fake.png',
          contentType: type,
        })
      ).status,
    ).toBe(400);
  expect(
    (
      await upload().attach('images', Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: 'large.png',
        contentType: 'image/png',
      })
    ).status,
  ).toBe(413);
  let tooMany = upload();
  for (let index = 0; index < 4; index++)
    tooMany = tooMany.attach('images', png, {
      filename: `${index}.png`,
      contentType: 'image/png',
    });
  expect((await tooMany).status).toBe(400);
  expect(await Ticket.countDocuments()).toBe(0);
  expect(await TicketImage.countDocuments()).toBe(0);
});
it('requires trusted multipart Origin and rejects forged tenant fields', async () => {
  expect(
    (
      await client
        .post('/api/tickets')
        .field('payload', JSON.stringify(payload))
        .attach('images', png, 'test.png')
    ).status,
  ).toBe(403);
  expect(
    (
      await client
        .post('/api/tickets')
        .set('Origin', 'https://evil.example')
        .field('payload', JSON.stringify(payload))
        .attach('images', png, 'test.png')
    ).status,
  ).toBe(403);
  expect(
    (
      await upload(client, '/api/tickets', {
        ...payload,
        organisationId: String(org._id),
      }).attach('images', png, 'test.png')
    ).status,
  ).toBe(400);
  expect(await Ticket.countDocuments()).toBe(0);
});
it('supports admin board attachments while keeping existing JSON creation compatible', async () => {
  const path = `/api/companies/${org._id}/tickets`;
  expect(
    (await upload(other, path).attach('images', png, 'test.png')).status,
  ).toBe(403);
  const created = await upload(admin, path).attach('images', png, 'test.png');
  expect(created.status).toBe(201);
  expect(
    (await client.get(`/api/tickets/${created.body.ticket._id}`)).body.images,
  ).toHaveLength(1);
  expect((await client.post('/api/tickets').send(payload)).status).toBe(201);
});
it('rolls back images and ticket when the activity write fails', async () => {
  vi.spyOn(TicketActivity, 'create').mockRejectedValue(
    new Error('Simulated audit failure'),
  );
  expect((await upload().attach('images', png, 'test.png')).status).toBe(500);
  expect(await TicketImage.countDocuments()).toBe(0);
  expect(await Ticket.countDocuments()).toBe(0);
});

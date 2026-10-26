import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Client } from 'pg';
import { Sequelize } from 'sequelize-typescript';
import { Announcement } from './announcement.model';
import { AnnouncementsService } from './announcements.service';
import { type CreateAnnouncementDto } from './announcement.dto';

const url = process.env.ANNOUNCEMENT_TEST_DATABASE_URL;
if (url) {
  const target = new URL(url);
  if (
    !['localhost', '127.0.0.1'].includes(target.hostname) ||
    target.pathname !== '/gallery_announcements_test' ||
    Number(target.port) < 20000
  )
    throw new Error(
      'Announcement tests require an isolated local gallery_announcements_test database on a test port',
    );
}
const text = (ru: string) => ({ ru, en: '', zh: '' });
const draft = (): CreateAnnouncementDto => ({
  kind: 'form',
  ttlHours: 24,
  payload: {
    title: text('Небольшой опрос'),
    body: text('Помогите нам стать лучше'),
    buttonLabel: text(''),
    actionUrl: '',
    imageUrl: '',
    fields: [
      {
        id: 'field_email',
        type: 'email',
        required: true,
        label: text('Email'),
        options: [],
      },
      {
        id: 'field_choice',
        type: 'radio',
        required: true,
        label: text('Выберите'),
        options: [
          { value: 'option_a', label: text('Да') },
          { value: 'option_b', label: text('Нет') },
        ],
      },
      {
        id: 'field_number',
        type: 'number',
        required: false,
        label: text('Число'),
        options: [],
      },
    ],
  },
});
const answers = {
  field_email: 'user@example.com',
  field_choice: 'option_a',
  field_number: 0,
};

(url ? describe : describe.skip)('announcements with PostgreSQL', () => {
  let database: Sequelize;
  let client: Client;
  let service: AnnouncementsService;
  beforeAll(async () => {
    client = new Client({ connectionString: url });
    await client.connect();
    await client.query(
      'CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, is_deleted BOOLEAN DEFAULT FALSE)',
    );
    await client.query(
      'INSERT INTO users(id) VALUES(7),(8),(9) ON CONFLICT DO NOTHING',
    );
    database = new Sequelize(url, {
      dialect: 'postgres',
      models: [Announcement],
      logging: false,
      pool: { max: 12 },
    });
    await database.sync();
    const migration = await readFile(
      resolve(__dirname, '../../../deploy/sql/20261022-site-announcements.sql'),
      'utf8',
    );
    await client.query(migration);
    await client.query(migration);
    service = new AnnouncementsService(Announcement);
  });
  afterAll(async () => {
    await database?.close();
    await client?.end();
  });
  beforeEach(async () => {
    await client.query('TRUNCATE announcements RESTART IDENTITY CASCADE');
  });

  it('delivers only once under simultaneous requests from several tabs and survives pause/resume', async () => {
    const item = await service.create(draft());
    const received = await Promise.all(
      Array.from({ length: 8 }, () => service.next(7)),
    );
    expect(received.filter(Boolean)).toHaveLength(1);
    expect(await Announcement.count({ where: { kind: 'receipt' } })).toBe(1);
    await service.respond(item.id, 7, { status: 'dismissed' });
    await service.setActive(item.id, false);
    expect(await service.next(8)).toBeNull();
    await service.setActive(item.id, true);
    expect(await service.next(7)).toBeNull();
    expect(await service.next(8)).toMatchObject({ id: item.id });
    const list = await service.list({ page: 1, limit: 20 });
    expect(list.items[0]).toMatchObject({
      viewed: 2,
      dismissed: 1,
      submitted: 0,
    });
    expect(list.items[0]).not.toHaveProperty('payload');
  });

  it('allows different users to receive the same publication and never exposes other responses', async () => {
    const item = await service.create(draft());
    const received = await Promise.all([service.next(7), service.next(8)]);
    expect(received).toHaveLength(2);
    expect(received.every((row) => row?.id === item.id)).toBe(true);
    await expect(
      service.respond(item.id, 9, { status: 'submitted', answers }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(service.next(12345)).rejects.toMatchObject({ status: 401 });
  });

  it('validates required answers, email, numbers, options and unknown fields without consuming the response', async () => {
    const item = await service.create(draft());
    await service.next(7);
    for (const values of [
      {},
      { ...answers, field_email: 'wrong' },
      { ...answers, field_choice: 'option_fake' },
      { ...answers, field_number: '0' },
      { ...answers, field_number: Infinity },
      { ...answers, unexpected: 'secret' },
    ]) {
      await expect(
        service.respond(item.id, 7, { status: 'submitted', answers: values }),
      ).rejects.toMatchObject({ status: 400 });
    }
    expect((await Announcement.findOne({ where: { userId: 7 } }))?.status).toBe(
      'viewed',
    );
    await service.respond(item.id, 7, { status: 'submitted', answers });
    const result = await service.responses(item.id, { page: 1, limit: 20 });
    expect(result.items[0].payload).toEqual({ answers });
  });

  it('makes identical retries idempotent and prevents a second answer or dismissal overwriting submitted data', async () => {
    const item = await service.create(draft());
    await service.next(7);
    await Promise.all([
      service.respond(item.id, 7, { status: 'submitted', answers }),
      service.respond(item.id, 7, { status: 'submitted', answers }),
    ]);
    await expect(
      service.respond(item.id, 7, { status: 'dismissed' }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      service.respond(item.id, 7, {
        status: 'submitted',
        answers: { ...answers, field_number: 1 },
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(
      (await Announcement.findOne({ where: { userId: 7 } }))?.payload,
    ).toEqual({ answers });
  });

  it('blocks expired submissions immediately and removes the definition and all receipts together', async () => {
    const item = await service.create(draft());
    await service.next(7);
    await Announcement.update(
      { expiresAt: new Date(Date.now() - 1000) },
      { where: { id: item.id } },
    );
    expect(await service.next(8)).toBeNull();
    await expect(
      service.respond(item.id, 7, { status: 'submitted', answers }),
    ).rejects.toMatchObject({ status: 410 });
    expect((await service.list({ page: 1, limit: 20 })).total).toBe(0);
    await service.cleanup();
    expect(await Announcement.count()).toBe(0);
  });

  it('stores an uploaded raster in the same record and does not include images in the list endpoint', async () => {
    const input = draft();
    input.kind = 'banner';
    input.payload.fields = [];
    const buffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==',
      'base64',
    );
    const item = await service.create(input, {
      buffer,
      size: buffer.length,
      mimetype: 'image/png',
      originalname: 'banner.png',
    });
    expect((item.payload as { imageUrl: string }).imageUrl).toBe(
      `data:image/png;base64,${buffer.toString('base64')}`,
    );
    expect(
      JSON.stringify(await service.list({ page: 1, limit: 20 })),
    ).not.toContain('base64');
    await expect(
      service.create(input, {
        buffer: Buffer.from('<svg/>'),
        size: 6,
        mimetype: 'image/svg+xml',
        originalname: 'bad.svg',
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('rejects malformed definitions and unsafe links and keeps the SQL record constraints', async () => {
    for (const change of [
      { actionUrl: 'javascript:alert(1)' },
      { imageUrl: '//example.com/image.png' },
      { actionUrl: '/\\example.com' },
      { title: undefined },
      { fields: [{ ...draft().payload.fields[0], id: '__proto__' }] },
    ]) {
      await expect(
        service.create({
          ...draft(),
          payload: { ...draft().payload, ...change },
        }),
      ).rejects.toMatchObject({ status: 400 });
    }
    const item = await service.create(draft());
    await service.next(7);
    await expect(
      client.query(
        `INSERT INTO announcements(kind,payload,"parentId","userId",status,"createdAt","updatedAt") VALUES('receipt','{}',$1,7,'viewed',NOW(),NOW())`,
        [item.id],
      ),
    ).rejects.toMatchObject({ code: '23505' });
    await expect(
      client.query(
        `INSERT INTO announcements(kind,payload,"parentId","userId","createdAt","updatedAt") VALUES('receipt','{}',$1,8,NOW(),NOW())`,
        [item.id],
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });
});

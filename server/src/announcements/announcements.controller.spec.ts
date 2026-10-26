import { type Server } from 'node:http';
import { type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { JwtAccessStrategy } from '../auth/strategies/jwt-access.strategy';
import { User } from '../users/users.model';
import { RefreshToken } from '../auth/models/refresh-token.model';
import { AnnouncementsController } from './announcements.controller';
import { AnnouncementsService } from './announcements.service';

describe('announcement API permissions', () => {
  let app: INestApplication;
  let role = 'admin';
  const secret = 'announcement-test-secret';
  const service = {
    list: jest.fn().mockResolvedValue({ items: [] }),
    create: jest.fn().mockResolvedValue({ id: 1 }),
    details: jest.fn().mockResolvedValue({ id: 1 }),
    responses: jest.fn().mockResolvedValue({ items: [] }),
    setActive: jest.fn().mockResolvedValue({ active: false }),
    next: jest.fn().mockResolvedValue(null),
    respond: jest.fn().mockResolvedValue({ status: 'dismissed' }),
  };
  const auth = () =>
    `accessToken=${new JwtService().sign({ sub: 7, jti: 'announcement-session' }, { secret, expiresIn: '1m' })}`;
  const api = () => request(app.getHttpServer() as Server);
  beforeAll(async () => {
    const strategy = new JwtAccessStrategy(
      new ConfigService({ JWT_ACCESS_SECRET: secret }),
      {
        findByPk: () => Promise.resolve({ id: 7, role, is_deleted: false }),
      } as unknown as typeof User,
      {
        findOne: () =>
          Promise.resolve({ expiresAt: new Date(Date.now() + 60000) }),
      } as unknown as typeof RefreshToken,
    );
    const module = await Test.createTestingModule({
      controllers: [AnnouncementsController],
      providers: [
        { provide: AnnouncementsService, useValue: service },
        { provide: JwtAccessStrategy, useValue: strategy },
      ],
    }).compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => {
    role = 'admin';
    jest.clearAllMocks();
  });

  it('denies anonymous users and restricts management and response viewing to administrators', async () => {
    await api().post('/announcements/next').expect(401);
    for (const denied of ['user', 'author', 'moderator']) {
      role = denied;
      await api().get('/announcements').set('Cookie', auth()).expect(403);
      await api()
        .get('/announcements/1/responses')
        .set('Cookie', auth())
        .expect(403);
      await api().get('/announcements/1').set('Cookie', auth()).expect(403);
      await api()
        .post('/announcements')
        .set('Cookie', auth())
        .send({})
        .expect(403);
      await api()
        .patch('/announcements/1')
        .set('Cookie', auth())
        .send({ active: false })
        .expect(403);
    }
    expect(service.responses).not.toHaveBeenCalled();
  });

  it('uses the authenticated account for every role, ignoring a forged recipient', async () => {
    for (const allowed of ['user', 'author', 'moderator', 'admin']) {
      role = allowed;
      await api().post('/announcements/next').set('Cookie', auth()).expect(201);
      await api()
        .post('/announcements/12/respond')
        .set('Cookie', auth())
        .send({ status: 'dismissed', userId: 999 })
        .expect(201);
    }
    expect(service.next).toHaveBeenCalledWith(7);
    expect(service.respond).toHaveBeenCalledWith(12, 7, {
      status: 'dismissed',
    });
  });

  it('validates pagination, publication limits and response shapes before dispatching', async () => {
    await api().get('/announcements').set('Cookie', auth()).expect(200);
    expect(service.list).toHaveBeenCalledWith({ page: 1, limit: 20 });
    await api()
      .get('/announcements?page=0&limit=10000')
      .set('Cookie', auth())
      .expect(400);
    for (const body of [
      { kind: 'html', ttlHours: 24, payload: {} },
      { kind: 'notice', ttlHours: 0, payload: {} },
      { kind: 'notice', ttlHours: 8761, payload: {} },
      { kind: 'notice', ttlHours: 1, payload: 'not-json' },
    ])
      await api()
        .post('/announcements')
        .set('Cookie', auth())
        .send(body)
        .expect(400);
    await api()
      .post('/announcements/1/respond')
      .set('Cookie', auth())
      .send({ status: 'submitted', answers: [] })
      .expect(400);
    expect(service.create).not.toHaveBeenCalled();
  });
});

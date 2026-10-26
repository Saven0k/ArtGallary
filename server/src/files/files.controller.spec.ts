import { type Server } from 'node:http';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/sequelize';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { JwtAccessStrategy } from '../auth/strategies/jwt-access.strategy';
import { User } from '../users/users.model';
import { RefreshToken } from '../auth/models/refresh-token.model';
import { Art } from '../arts/arts.model';
import { FilesController } from './files.controller';
import { STATIC_DIR } from '../shared/helpers/static-dir.helper';

jest.mock('../shared/helpers/static-dir.helper', () => ({ STATIC_DIR: '' }));

describe('adult artwork file access', () => {
  let app: INestApplication;
  let directory: string;
  let birthday: string | null = '2012-01-01';
  const secret = 'adult-file-test-secret';
  const arts = { findOne: jest.fn().mockResolvedValue({ id: 7 }) };
  const auth = () =>
    `accessToken=${new JwtService().sign({ sub: 7, jti: 'age-session' }, { secret, expiresIn: '1m' })}`;
  const api = () => request(app.getHttpServer() as Server);
  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'gallery-age-test-'));
    await writeFile(
      join(directory, 'art.png'),
      Buffer.from('89504e470d0a1a0a', 'hex'),
    );
    Object.assign(jest.requireMock('../shared/helpers/static-dir.helper'), {
      STATIC_DIR: directory,
    });
    expect(STATIC_DIR).toBe(directory);
    const strategy = new JwtAccessStrategy(
      new ConfigService({ JWT_ACCESS_SECRET: secret }),
      {
        findByPk: () =>
          Promise.resolve({
            id: 7,
            role: 'user',
            date_birthday: birthday,
            is_deleted: false,
          }),
      } as unknown as typeof User,
      {
        findOne: () =>
          Promise.resolve({ expiresAt: new Date(Date.now() + 60000) }),
      } as unknown as typeof RefreshToken,
    );
    const module = await Test.createTestingModule({
      controllers: [FilesController],
      providers: [
        { provide: getModelToken(Art), useValue: arts },
        { provide: JwtAccessStrategy, useValue: strategy },
      ],
    }).compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
    if (directory) await rm(directory, { recursive: true, force: true });
  });
  beforeEach(() => {
    birthday = '2012-01-01';
    arts.findOne.mockResolvedValue({ id: 7 });
  });

  it('denies minors even with a guest flag and blocks accounts without a date of birth', async () => {
    await api()
      .get('/static/art.png?age_confirmed=1')
      .set('Cookie', auth())
      .expect(403);
    birthday = null;
    await api()
      .get('/static/art.png?age_confirmed=1')
      .set('Cookie', auth())
      .expect(403);
    birthday = 'invalid';
    await api().get('/static/art.png').set('Cookie', auth()).expect(403);
  });
  it('requires guest confirmation and allows adult accounts without trusting a flag', async () => {
    await api().get('/static/art.png').expect(403);
    await api().get('/static/art.png?age_confirmed=true').expect(403);
    const response = await api()
      .get('/static/art.png?age_confirmed=1')
      .expect(200);
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(response.headers.vary).toBe('Cookie');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    birthday = '1990-01-01';
    await api().get('/static/art.png').set('Cookie', auth()).expect(200);
    birthday = '2012-01-01';
    await api()
      .get('/static/art.png?age_confirmed=1')
      .set('Cookie', auth())
      .set('If-None-Match', response.headers.etag)
      .expect(403);
  });
  it('keeps ordinary art and avatars available and denies missing or unsafe paths', async () => {
    arts.findOne.mockResolvedValue(null);
    await api().get('/static/art.png').expect(200);
    await api().get('/static/art.png').set('Cookie', auth()).expect(200);
    await api().get('/static/missing.png').expect(404);
    await api().get('/static/.env').expect(404);
    await api().get('/static/%2e%2e%2fsecret').expect(404);
  });
});

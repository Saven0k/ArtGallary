import { type Server } from 'node:http';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { Op } from 'sequelize';
import { AuthorsController } from './authors.controller';
import { AuthorsService } from './authors.service';
import { AuthorFollowService } from './author-follow.service';
import { SubscriptionService } from '../subscriptions/subscriptions.service';
import { AccountDeletionGuard } from '../auth/guards/account-deletion.guard';

it('filters professions with OR before pagination and retains public moderation constraints', async () => {
  type Query = {
    where: object;
    include: { required: boolean; where: Record<string | symbol, unknown> }[];
    limit: number;
    offset: number;
    order: unknown;
  };
  const findAndCountAll = jest
    .fn<Promise<{ count: number; rows: never[] }>, [Query]>()
    .mockResolvedValue({ count: 9, rows: [] });
  const service = Object.create(AuthorsService.prototype) as AuthorsService;
  Object.assign(service, {
    userRepository: { findAndCountAll },
    sequelize: { literal: (value: string) => value },
    logger: { log: jest.fn() },
  });
  const result = await service.getModeratedAuthors(2, 4, 'en', [1, 3]);
  const query = findAndCountAll.mock.calls[0][0];
  expect(query.where).toEqual({ role: 'author', is_deleted: false });
  expect(query.include[0].required).toBe(true);
  expect(query.include[0].where.is_deleted).toBe(false);
  expect(query.include[0].where[Op.and]).toContain('moderate');
  expect(query.include[0].where.profession_id).toEqual({ [Op.in]: [1, 3] });
  expect(query).toMatchObject({ limit: 4, offset: 4, order: [['id', 'ASC']] });
  expect(result.pagination).toMatchObject({ total: 9, totalPages: 3, page: 2 });
  await service.getModeratedAuthors();
  const unfiltered = findAndCountAll.mock.calls[1][0];
  expect(unfiltered.include[0].where).not.toHaveProperty('profession_id');
});

describe('public author filters', () => {
  let app: INestApplication;
  const getModeratedAuthors = jest
    .fn()
    .mockResolvedValue({ data: [], pagination: { total: 0 } });
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthorsController],
      providers: [
        { provide: AuthorsService, useValue: { getModeratedAuthors } },
        { provide: SubscriptionService, useValue: {} },
        { provide: AuthorFollowService, useValue: {} },
      ],
    })
      .overrideGuard(AccountDeletionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(async () => app?.close());
  beforeEach(() => jest.clearAllMocks());
  it('accepts multiple professions, explicit pagination and the selected content language', async () => {
    await request(app.getHttpServer() as Server)
      .get('/authors/moderated?page=2&limit=4&lang=en&profession_ids=1%2C3')
      .expect(200);
    expect(getModeratedAuthors).toHaveBeenCalledWith(2, 4, 'en', [1, 3]);
    await request(app.getHttpServer() as Server)
      .get('/authors/moderated?lang=zh')
      .expect(200);
    expect(getModeratedAuthors).toHaveBeenLastCalledWith(1, 12, 'zh', []);
  });
  it('rejects malformed, excessive and non-positive filters or pagination', async () => {
    for (const query of [
      'page=0',
      'limit=101',
      'profession_ids=0',
      'profession_ids=1,,3',
      'profession_ids=abc',
      'profession_ids=-1',
      'profession_ids=1.5',
      'profession_ids=2147483648',
      `profession_ids=${Array(101).fill('1').join(',')}`,
    ])
      await request(app.getHttpServer() as Server)
        .get('/authors/moderated?' + query)
        .expect(400);
    expect(getModeratedAuthors).not.toHaveBeenCalled();
  });
});

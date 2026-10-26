import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Interval } from '@nestjs/schedule';
import { plainToInstance } from 'class-transformer';
import { isEmail, validate } from 'class-validator';
import { Op, QueryTypes } from 'sequelize';
import { isDeepStrictEqual } from 'node:util';
import { imageExtension, type UploadedImage } from '../files/files.service';
import { Announcement } from './announcement.model';
import {
  AnnouncementPageDto,
  AnnouncementPayloadDto,
  AnnouncementTextDto,
  AnnouncementResponseDto,
  CreateAnnouncementDto,
} from './announcement.dto';

export type AnnouncementAnswer = string | number | null;
const fail = () => new BadRequestException('ANNOUNCEMENT_INVALID');

function allowedUrl(value: string): boolean {
  if (!value) return true;
  if (
    /[\s\\]/.test(value) ||
    [...value].some((character) => character.charCodeAt(0) < 32)
  )
    return false;
  if (/^\/(?!\/)/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function validLabel(text: AnnouncementTextDto): boolean {
  return (
    !!text.ru.trim() &&
    [text.ru, text.en, text.zh].every((value) => value.length <= 160)
  );
}

@Injectable()
export class AnnouncementsService implements OnModuleInit {
  private readonly logger = new Logger(AnnouncementsService.name);
  constructor(
    @InjectModel(Announcement) private readonly model: typeof Announcement,
  ) {}

  async onModuleInit() {
    await this.cleanup();
  }

  @Interval(60000)
  async cleanup() {
    try {
      await this.model.destroy({
        where: { parentId: null, expiresAt: { [Op.lte]: new Date() } },
      });
    } catch (error) {
      this.logger.error(
        'Announcement cleanup failed',
        error instanceof Error ? error.message : 'Unknown database error',
      );
    }
  }

  async create(dto: CreateAnnouncementDto, image?: UploadedImage) {
    const payload = plainToInstance(AnnouncementPayloadDto, dto.payload);
    if (
      (await validate(payload, { whitelist: true, forbidNonWhitelisted: true }))
        .length
    )
      throw fail();
    if (!validLabel(payload.title)) throw fail();
    if (
      [
        payload.buttonLabel.ru,
        payload.buttonLabel.en,
        payload.buttonLabel.zh,
      ].some((value) => value.length > 160)
    )
      throw fail();
    if (!allowedUrl(payload.imageUrl) || !allowedUrl(payload.actionUrl))
      throw fail();
    if (image) {
      const extension = imageExtension(image.buffer);
      if (image.buffer.length > 1024 * 1024 || !extension) throw fail();
      payload.imageUrl = `data:image/${extension === 'jpg' ? 'jpeg' : extension};base64,${image.buffer.toString('base64')}`;
    }
    if (dto.kind === 'banner' && !payload.imageUrl) throw fail();
    if (
      (dto.kind === 'poll' || dto.kind === 'form') !==
      payload.fields.length > 0
    )
      throw fail();
    if (
      new Set(payload.fields.map((field) => field.id)).size !==
      payload.fields.length
    )
      throw fail();
    for (const field of payload.fields) {
      if (!validLabel(field.label)) throw fail();
      const choice = field.type === 'radio' || field.type === 'select';
      if (choice ? field.options.length < 2 : field.options.length > 0)
        throw fail();
      if (
        new Set(field.options.map((option) => option.value)).size !==
        field.options.length
      )
        throw fail();
      for (const option of field.options) {
        if (!validLabel(option.label)) throw fail();
      }
    }
    return this.model.create({
      kind: dto.kind,
      payload,
      active: true,
      expiresAt: new Date(Date.now() + dto.ttlHours * 3600000),
    });
  }

  async list({ page, limit }: AnnouncementPageDto) {
    const items = await this.model.sequelize.query(
      `
      SELECT a.id, a.kind, a.active, a."expiresAt", a."createdAt", a.payload->'title' AS title,
        COUNT(r.id)::int AS viewed,
        COUNT(r.id) FILTER (WHERE r.status = 'submitted')::int AS submitted,
        COUNT(r.id) FILTER (WHERE r.status = 'dismissed')::int AS dismissed
      FROM announcements a LEFT JOIN announcements r ON r."parentId" = a.id
      WHERE a."parentId" IS NULL AND a."expiresAt" > NOW()
      GROUP BY a.id ORDER BY a.id DESC LIMIT :limit OFFSET :offset
    `,
      {
        replacements: { limit, offset: (page - 1) * limit },
        type: QueryTypes.SELECT,
      },
    );
    const total = await this.model.count({
      where: { parentId: null, expiresAt: { [Op.gt]: new Date() } },
    });
    return { items, total, page, limit };
  }

  async details(id: number) {
    const row = await this.model.findOne({
      where: { id, parentId: null, expiresAt: { [Op.gt]: new Date() } },
    });
    if (!row) throw new NotFoundException('ANNOUNCEMENT_NOT_FOUND');
    return row;
  }

  async setActive(id: number, active: boolean) {
    const [count] = await this.model.update(
      { active },
      { where: { id, parentId: null, expiresAt: { [Op.gt]: new Date() } } },
    );
    if (!count) throw new NotFoundException('ANNOUNCEMENT_NOT_FOUND');
    return { id, active };
  }

  async responses(id: number, { page, limit }: AnnouncementPageDto) {
    await this.details(id);
    const { rows: items, count: total } = await this.model.findAndCountAll({
      where: { parentId: id, kind: 'receipt' },
      attributes: [
        'id',
        'userId',
        'status',
        'payload',
        'createdAt',
        'updatedAt',
      ],
      order: [['id', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    });
    return { items, total, page, limit };
  }

  async next(userId: number) {
    return this.model.sequelize.transaction(async (transaction) => {
      const users = await this.model.sequelize.query(
        'SELECT id FROM users WHERE id = :userId AND is_deleted IS NOT TRUE FOR UPDATE',
        {
          replacements: { userId },
          type: QueryTypes.SELECT,
          transaction,
        },
      );
      if (!users.length) throw new UnauthorizedException();
      const rows = await this.model.sequelize.query<Announcement>(
        `
        SELECT a.* FROM announcements a
        WHERE a."parentId" IS NULL AND a.active AND a."expiresAt" > NOW()
          AND NOT EXISTS (SELECT 1 FROM announcements r WHERE r."parentId" = a.id AND r."userId" = :userId AND r.kind = 'receipt')
        ORDER BY a.id LIMIT 1 FOR SHARE OF a
      `,
        { replacements: { userId }, type: QueryTypes.SELECT, transaction },
      );
      const row = rows[0];
      if (!row) return null;
      await this.model.create(
        {
          kind: 'receipt',
          parentId: row.id,
          userId,
          payload: { answers: {} },
          status: 'viewed',
        },
        { transaction },
      );
      return {
        id: row.id,
        kind: row.kind,
        payload: row.payload,
        expiresAt: row.expiresAt,
      };
    });
  }

  async respond(id: number, userId: number, dto: AnnouncementResponseDto) {
    return this.model.sequelize.transaction(async (transaction) => {
      const campaign = await this.model.findOne({
        where: { id, parentId: null },
        transaction,
        lock: transaction.LOCK.SHARE,
      });
      if (!campaign?.active || campaign.expiresAt.getTime() <= Date.now())
        throw new GoneException('ANNOUNCEMENT_EXPIRED');
      const receipt = await this.model.findOne({
        where: { parentId: id, userId, kind: 'receipt' },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!receipt) throw new NotFoundException('ANNOUNCEMENT_NOT_RECEIVED');
      const answers: Record<string, AnnouncementAnswer> = {};
      const fields = (campaign.payload as AnnouncementPayloadDto).fields;
      if (dto.status === 'submitted') {
        if (
          !fields.length ||
          !dto.answers ||
          Object.keys(dto.answers).some(
            (key) => !fields.some((field) => field.id === key),
          )
        )
          throw fail();
        for (const field of fields) {
          const value = dto.answers[field.id];
          if (value === undefined || value === null || value === '') {
            if (field.required) throw fail();
            answers[field.id] = null;
          } else if (field.type === 'number') {
            if (
              typeof value !== 'number' ||
              !Number.isFinite(value) ||
              Math.abs(value) > 1e12
            )
              throw fail();
            answers[field.id] = value;
          } else {
            if (
              typeof value !== 'string' ||
              value.length > 2000 ||
              (field.required && !value.trim())
            )
              throw fail();
            const text = value.trim();
            if (field.type === 'email' && text && !isEmail(text)) throw fail();
            if (
              (field.type === 'radio' || field.type === 'select') &&
              !field.options.some((option) => option.value === text)
            )
              throw fail();
            answers[field.id] = text || null;
          }
        }
      } else if (dto.answers && Object.keys(dto.answers).length) throw fail();
      if (receipt.status !== 'viewed') {
        if (
          receipt.status !== dto.status ||
          !isDeepStrictEqual(receipt.payload, { answers })
        )
          throw new ConflictException('ANNOUNCEMENT_ALREADY_ANSWERED');
        return { status: receipt.status };
      }
      await receipt.update(
        { status: dto.status, payload: { answers } },
        { transaction },
      );
      return { status: dto.status };
    });
  }
}

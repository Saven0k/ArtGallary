import { inspect } from 'node:util';
import {
  Injectable,
  HttpException,
  HttpStatus,
  NotFoundException,
  ConflictException,
  Inject,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { isEmail } from 'class-validator';
import { InjectModel, InjectConnection } from '@nestjs/sequelize';
import { UniqueConstraintError } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Moderator } from './moderator.model';
import { User } from '../users/users.model';
import { CreateModeratorDto } from './dto/create-moderator.dto';
import { UpdateModeratorDto } from './dto/update-moderator.dto';
import { WINSTON_MODULE_PROVIDER, WinstonLogger } from 'nest-winston';
import { PasswordService } from '../password/password.service';

@Injectable()
export class ModeratorsService implements OnApplicationBootstrap {
  private readonly USER_ATTRS = [
    'id',
    'email',
    'name',
    'surname',
    'second_name',
    'role',
    'gender',
    'date_birthday',
    'is_deleted',
    'country_id',
    'city_id',
    'createdAt',
    'updatedAt',
  ];

  constructor(
    @InjectModel(Moderator) private moderatorRepository: typeof Moderator,
    @InjectModel(User) private userRepository: typeof User,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: WinstonLogger,
    @InjectConnection() private readonly sequelize: Sequelize,
    private readonly passwordService: PasswordService,
  ) {}

  async onApplicationBootstrap() {
    const accounts = [1, 2].flatMap((number) => {
      const email = process.env[`MODERATOR_${number}_EMAIL`]?.trim().toLowerCase();
      const password = process.env[`MODERATOR_${number}_PASSWORD`];
      if (!email && !password) return [];
      if (
        !email ||
        !isEmail(email) ||
        !password ||
        password.length < 16 ||
        Buffer.byteLength(password) > 72
      ) {
        throw new Error(
          `Invalid MODERATOR_${number}_EMAIL or MODERATOR_${number}_PASSWORD`,
        );
      }
      return [{ number, email, password }];
    });
    if (!accounts.length) return;
    if (new Set(accounts.map(({ email }) => email)).size !== accounts.length) {
      throw new Error('Configured moderator emails must be different');
    }

    const admin = await this.userRepository.findOne({
      where: { email: process.env.ADMIN_EMAIL || 'admin@mail.ru', role: 'admin' },
    });

    for (const { number, email, password } of accounts) {
      if (await this.userRepository.findOne({ where: { email } })) continue;
      try {
        await this.createModerator(
          {
            email,
            password,
            name: 'Модератор',
            surname: `№${number}`,
            gender: 'M',
            date_birthday: '1990-01-01',
          },
          admin?.id ?? null,
        );
      } catch (error) {
        if (!(error instanceof ConflictException)) throw error;
      }
    }
  }

  private get userInclude() {
    return {
      model: User,
      as: 'user',
      attributes: this.USER_ATTRS,
    };
  }

  async createModerator(dto: CreateModeratorDto, adminId: number) {
    this.log('createModerator', { email: dto.email, adminId });

    const transaction = await this.sequelize.transaction();
    try {
      const existing = await this.userRepository.findOne({
        where: { email: dto.email },
        transaction,
      });
      if (existing)
        throw new ConflictException(
          'Пользователь с таким email уже существует',
        );

      const user = await this.userRepository.create(
        {
          email: dto.email,
          password: await this.passwordService.hashPassword(dto.password),
          name: dto.name,
          surname: dto.surname,
          second_name: dto.second_name || '',
          gender: dto.gender,
          date_birthday: new Date(dto.date_birthday),
          role: 'moderator',
        },
        { transaction },
      );

      const moderator = await this.moderatorRepository.create(
        {
          user_id: user.id,
          assigned_by: adminId ?? null,
        },
        { transaction },
      );

      await transaction.commit();
      this.log('createModerator:done', {
        moderatorId: moderator.id,
        userId: user.id,
      });

      return this.getModeratorById(moderator.id);
    } catch (e) {
      await transaction.rollback();
      if (e instanceof UniqueConstraintError) {
        throw new ConflictException('Пользователь с таким email уже существует');
      }
      this.handleError('createModerator', e);
    }
  }

  async getModeratorById(id: number) {
    const moderator = await this.moderatorRepository.findByPk(id, {
      include: [this.userInclude],
    });

    if (!moderator) throw new NotFoundException('Модератор не найден');

    return moderator;
  }

  async getModeratorByUserId(userId: number) {
    const user = await this.userRepository.findByPk(userId, {
      attributes: this.USER_ATTRS,
    });

    if (!user) throw new NotFoundException('Модератор не найден');

    return user.toJSON();
  }

  async getUserOrModerator(id: number) {
    const user = await this.userRepository.findByPk(id, {
      attributes: this.USER_ATTRS,
    });
    if (!user) throw new NotFoundException('Пользователь не найден');
    return user.toJSON();
  }

  async getModerators(page: number = 1, limit: number = 10) {
    this.log('getModerators', { page, limit });

    const offset = (page - 1) * limit;
    const { count, rows } = await this.moderatorRepository.findAndCountAll({
      include: [this.userInclude],
      limit,
      offset,
      order: [['createdAt', 'DESC']],
      distinct: true,
    });

    return {
      data: rows.map((r) => r.toJSON()),
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit),
        hasNextPage: page < Math.ceil(count / limit),
        hasPreviousPage: page > 1,
      },
    };
  }

  async updateModerator(id: number, dto: UpdateModeratorDto) {
    this.log('updateModerator', { moderatorId: id });

    const moderator = await this.moderatorRepository.findOne({ where: { id } });
    if (!moderator) throw new NotFoundException('Модератор не найден');

    const transaction = await this.sequelize.transaction();
    try {
      const userUpdate: Partial<User> = {};
      if (dto.email !== undefined) userUpdate.email = dto.email;
      if (dto.name !== undefined) userUpdate.name = dto.name;
      if (dto.surname !== undefined) userUpdate.surname = dto.surname;
      if (dto.second_name !== undefined)
        userUpdate.second_name = dto.second_name;
      if (dto.gender !== undefined) userUpdate.gender = dto.gender;
      if (dto.date_birthday !== undefined)
        userUpdate.date_birthday = new Date(dto.date_birthday);
      if (dto.password) {
        userUpdate.password = await this.passwordService.hashPassword(
          dto.password,
        );
      }

      if (Object.keys(userUpdate).length > 0) {
        await this.userRepository.update(userUpdate, {
          where: { id: moderator.user_id },
          transaction,
        });
      }

      if (dto.assigned_by !== undefined) {
        await this.moderatorRepository.update(
          { assigned_by: dto.assigned_by },
          { where: { id }, transaction },
        );
      }

      await transaction.commit();
      this.log('updateModerator:done', { moderatorId: id });

      return this.getModeratorById(id);
    } catch (e) {
      await transaction.rollback();
      this.handleError('updateModerator', e);
    }
  }

  async deleteModerator(id: number) {
    this.log('deleteModerator', { moderatorId: id });

    const transaction = await this.sequelize.transaction();
    try {
      const moderator = await this.moderatorRepository.findOne({
        where: { id },
        transaction,
      });
      if (!moderator) throw new NotFoundException('Модератор не найден');

      await this.userRepository.update(
        { role: 'user' },
        { where: { id: moderator.user_id }, transaction },
      );

      await this.moderatorRepository.destroy({ where: { id }, transaction });

      await transaction.commit();
      this.log('deleteModerator:done', {
        moderatorId: id,
        userId: moderator.user_id,
      });

      return { success: true, message: 'Модератор понижен до пользователя' };
    } catch (e) {
      await transaction.rollback();
      this.handleError('deleteModerator', e);
    }
  }

  async hardDeleteModerator(id: number) {
    this.log('hardDeleteModerator', { moderatorId: id });

    const transaction = await this.sequelize.transaction();
    try {
      const moderator = await this.moderatorRepository.findOne({
        where: { id },
        transaction,
      });
      if (!moderator) throw new NotFoundException('Модератор не найден');

      await this.moderatorRepository.destroy({ where: { id }, transaction });
      await this.userRepository.destroy({
        where: { id: moderator.user_id },
        transaction,
      });

      await transaction.commit();
      this.log('hardDeleteModerator:done', { moderatorId: id });

      return { success: true, message: 'Модератор и пользователь удалены' };
    } catch (e) {
      await transaction.rollback();
      this.handleError('hardDeleteModerator', e);
    }
  }

  private log(method: string, data?: Record<string, unknown>) {
    this.logger.log(
      'info',
      JSON.stringify({
        message: `📋 ModeratorsService.${method}`,
        context: 'ModeratorsService',
        ...data,
      }),
    );
  }

  private handleError(method: string, error: unknown): never {
    this.logger.log(
      'error',
      JSON.stringify({
        message: `❌ ModeratorsService.${method}`,
        context: 'ModeratorsService',
        error: error instanceof Error ? error.message : inspect(error),
      }),
    );

    if (
      error instanceof HttpException ||
      error instanceof ConflictException ||
      error instanceof NotFoundException
    ) {
      throw error;
    }

    throw new HttpException(
      `Ошибка в ${method}: ${error instanceof Error ? error.message : inspect(error)}`,
      HttpStatus.BAD_REQUEST,
    );
  }
}

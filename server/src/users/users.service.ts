import { col, fn, where, type Transaction, type WhereOptions } from 'sequelize';
import { isEmail } from 'class-validator';

import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { User, type UserCreationAttrs } from './users.model';
import { CreateUserDto } from './dto/create-user.dto';
import { WINSTON_MODULE_PROVIDER, WinstonLogger } from 'nest-winston';
import { Inject } from '@nestjs/common';
import { PasswordService } from '../password/password.service';
import { LocationService } from '../location/location.service';
import { Country } from '../location/models/country.model';
import { City } from '../location/models/city.model';
import { UpdateuserDto } from './dto/update-user.dto';
import { Profession } from 'src/professions/profession.model';
import { AuthorProfile } from 'src/authors/author.model';
import { RefreshToken } from '../auth/models/refresh-token.model';
import { PasswordResetCode } from '../auth/models/password-reset-code.model';
import { Art } from '../arts/arts.model';
import { FilesService } from '../files/files.service';
import { canRestoreAccount, deleteAccountData } from './account-deletion';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User) private userRepository: typeof User,
    @InjectModel(AuthorProfile)
    private authorProfileModel: typeof AuthorProfile,
    @InjectModel(RefreshToken) private tokenRepository: typeof RefreshToken,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: WinstonLogger,
    private passwordService: PasswordService,
    private locationService: LocationService,
    private filesService: FilesService,
    @InjectModel(PasswordResetCode)
    private resetCodeRepository: typeof PasswordResetCode,
  ) {}

  async onModuleInit() {
    await this.createAdminIfNotExists();
    await this.createSecondAdminIfConfigured();
  }

  async createUser(dto: CreateUserDto) {
    if (await this.getUserByEmail(dto.email)) {
      throw new HttpException(
        'Пользователь с такой почтой уже существует',
        400,
      );
    }

    if (dto.country_id) {
      const country = await this.locationService.getCountryById(dto.country_id);
      if (!country)
        throw new HttpException('Страна не найдена', HttpStatus.BAD_REQUEST);
    }
    if (dto.city_id) {
      const city = await this.locationService.getCityById(dto.city_id);
      if (!city)
        throw new HttpException('Город не найден', HttpStatus.BAD_REQUEST);
    }

    const user = await this.userRepository.create({
      email: dto.email,
      password: await this.passwordService.hashPassword(dto.password),
      name: dto.name,
      surname: dto.surname,
      second_name: dto.second_name || '',
      gender: dto.gender as 'M' | 'F',
      role: 'user',
      date_birthday: dto.date_birthday,
      city_id: dto.city_id ?? null,
      country_id: dto.country_id ?? null,
    });

    this.logger.log(
      'info',
      JSON.stringify({
        message: '✅ Пользователь создан',
        context: 'UsersService.createUser',
        userId: user.id,
      }),
    );
    return this.getUserById(user.id);
  }

  async updateUser(id: number, dto: UpdateuserDto) {
    const user = await this.userRepository.findByPk(id);
    if (!user) throw new HttpException('Пользователь не найден', 404);

    if (dto.country_id) {
      const country = await this.locationService.getCountryById(dto.country_id);
      if (!country)
        throw new HttpException('Страна не найдена', HttpStatus.BAD_REQUEST);
    }
    if (dto.city_id) {
      const city = await this.locationService.getCityById(dto.city_id);
      if (!city)
        throw new HttpException('Город не найден', HttpStatus.BAD_REQUEST);
    }

    const updateData: Partial<User> = {};
    if (dto.email !== undefined) updateData.email = dto.email;
    if (dto.password)
      updateData.password = await this.passwordService.hashPassword(
        dto.password,
      );
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.surname !== undefined) updateData.surname = dto.surname;
    if (dto.second_name !== undefined) updateData.second_name = dto.second_name;
    if (dto.date_birthday) updateData.date_birthday = dto.date_birthday;
    if (dto.city_id !== undefined) updateData.city_id = dto.city_id ?? null;
    if (dto.country_id !== undefined)
      updateData.country_id = dto.country_id ?? null;

    await this.userRepository.update(updateData, { where: { id } });
    if (dto.password || dto.email !== undefined)
      await this.tokenRepository.destroy({ where: { userId: id } });
    return this.getUserById(id);
  }

  async getAllUsers() {
    return this.userRepository.findAll({
      where: { is_deleted: false },
      attributes: { exclude: ['password'] },
      include: [
        {
          model: Country,
          as: 'country',
          attributes: ['id', 'iso2', 'name_ru', 'name_en'],
          required: false,
        },
        {
          model: City,
          as: 'city',
          attributes: ['id', 'name_ru', 'name_en', 'country_code'],
          required: false,
        },
      ],
    });
  }

  async getUserById(id: number, includeDeleted: boolean = false) {
    const where: WhereOptions<User> = { id };
    if (!includeDeleted) where.is_deleted = false;

    return this.userRepository.findOne({
      where,
      attributes: { exclude: ['password'] },
      include: [
        {
          model: AuthorProfile,
          as: 'authorProfile',
          attributes: [
            'user_id',
            'biography',
            'moderate',
            'profession_id',
            'is_deleted',
            'deleted_at',
          ],
          include: [
            {
              model: Profession,
              attributes: ['id', 'name', 'description'],
              required: false,
            },
          ],
        },
        {
          model: Country,
          as: 'country',
          attributes: ['id', 'iso2', 'name_ru', 'name_en'],
          required: false,
        },
        {
          model: City,
          as: 'city',
          attributes: ['id', 'name_ru', 'name_en', 'country_code'],
          required: false,
        },
      ],
    });
  }

  async getProfileData(id: number) {
    return this.userRepository.findByPk(id, {
      attributes: { exclude: ['password'] },
      include: [
        {
          model: Country,
          as: 'country',
          attributes: ['id', 'iso2', 'name_ru', 'name_en'],
          required: false,
        },
        {
          model: City,
          as: 'city',
          attributes: ['id', 'name_ru', 'name_en', 'country_code'],
          required: false,
        },
      ],
    });
  }

  async deleteUserById(id: number): Promise<boolean> {
    return this.userRepository.sequelize.transaction(async (transaction) => {
      const user = await this.userRepository.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!user) return false;
      if (user.is_deleted)
        throw new HttpException('Пользователь уже удалён', 400);

      const deletion = { is_deleted: true, deleted_at: new Date() };
      await user.update(deletion, { transaction });
      await this.tokenRepository.destroy({ where: { userId: id }, transaction });
      await this.resetCodeRepository.destroy({ where: { user_id: id }, transaction });
      await this.authorProfileModel.update(deletion, {
        where: { user_id: id },
        transaction,
      });
      return true;
    });
  }

  async restoreUser(id: number): Promise<User | null> {
    await this.userRepository.sequelize.transaction(async (transaction) => {
      const user = await this.userRepository.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!user) throw new HttpException('Пользователь не найден', 404);
      if (!user.is_deleted)
        throw new HttpException('Пользователь не был удалён', 400);
      await this.restoreAccount(user, transaction);
    });
    return this.getUserById(id);
  }

  async restoreAccount(user: User, transaction: Transaction) {
    if (!canRestoreAccount(user.deleted_at))
      throw new HttpException('Срок восстановления аккаунта истёк', 410);
    await user.update({ is_deleted: false, deleted_at: null }, { transaction });
    await this.authorProfileModel.update(
      { is_deleted: false, deleted_at: null },
      { where: { user_id: user.id }, transaction },
    );
  }

  async permanentDeleteUser(id: number): Promise<boolean> {
    const sequelize = this.userRepository.sequelize;
    const files = await sequelize.transaction(async (transaction) => {
      const user = await this.userRepository.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!user) return null;
      if (!user.is_deleted)
        throw new HttpException('Сначала удалите активный аккаунт', 409);

      const author = await this.authorProfileModel.findByPk(id, { transaction });
      const works = await Art.findAll({
        attributes: ['image_path'],
        where: { author_id: id },
        transaction,
      });
      await deleteAccountData(sequelize, id, transaction);
      await user.destroy({ transaction });
      return new Set([author?.avatar_path, ...works.map((work) => work.image_path)]);
    });
    if (!files) return false;
    for (const file of files) {
      if (!file?.match(/\/static\/[a-f0-9-]{36}\.[a-z0-9]+$/i)) continue;
      await this.filesService.removeFile(file).catch(() => {
        this.logger.log('warn', `Не удалось удалить локальный файл пользователя ${id}`);
      });
    }
    return true;
  }

  async getDeletedUsers() {
    return this.userRepository.findAll({
      where: { is_deleted: true },
      attributes: { exclude: ['password'] },
    });
  }

  async getUserByEmail(email: string) {
    try {
      return await this.userRepository.findOne({ where: { email } });
    } catch (e: unknown) {
      this.logger.log(
        'error',
        JSON.stringify({
          message: '❌ getUserByEmail',
          error:
            e instanceof Error
              ? e.message
              : typeof e === 'string'
                ? e
                : 'Unknown error',
        }),
      );
      return null;
    }
  }

  private async createAdminIfNotExists() {
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@mail.ru';
    if (!process.env.ADMIN_PASSWORD) {
      throw new Error('ADMIN_PASSWORD must be set in production');
    }
    const adminPassword = process.env.ADMIN_PASSWORD;

    try {
      const exists = await this.userRepository.findOne({
        where: { email: adminEmail },
      });
      if (!exists) {
        await this.saveNewAdmin({
          email: adminEmail,
          password: adminPassword,
          name: process.env.ADMIN_NAME || 'Администратор',
          surname: process.env.ADMIN_SURNAME || 'Системный',
          second_name: process.env.ADMIN_SECOND_NAME || 'Системович',
          role: 'admin',
          gender: 'M',
          date_birthday: new Date('1990-01-01'),
        });
      }
    } catch (error: unknown) {
      this.logger.log(
        'error',
        `❌ createAdminIfNotExists: ${error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown error'}`,
      );
    }
  }

  private async createSecondAdminIfConfigured() {
    const email = process.env.ADMIN_2_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_2_PASSWORD;
    if (!email && !password) return;
    if (
      !email ||
      !isEmail(email) ||
      !password ||
      password.length < 16 ||
      Buffer.byteLength(password) > 72
    ) {
      this.logger.log('warn', 'Проверьте ADMIN_2_EMAIL и ADMIN_2_PASSWORD');
      return;
    }

    const primaryEmail = (process.env.ADMIN_EMAIL || 'admin@mail.ru')
      .trim()
      .toLowerCase();
    if (email === primaryEmail) {
      this.logger.log('warn', 'Для второго администратора нужен отдельный email');
      return;
    }

    const existing = await this.userRepository.findOne({
      where: where(fn('lower', col('email')), email),
    });
    if (existing) {
      if (existing.role !== 'admin' || existing.is_deleted) {
        this.logger.log('warn', 'ADMIN_2_EMAIL уже занят существующим пользователем');
      }
      return;
    }

    await this.saveNewAdmin({
      email,
      password,
      name: process.env.ADMIN_2_NAME?.trim() || 'Администратор',
      surname: process.env.ADMIN_2_SURNAME?.trim() || 'Системный',
      second_name: '',
      role: 'admin',
      gender: 'M',
      date_birthday: new Date('1990-01-01'),
    });
  }

  private async saveNewAdmin(details: UserCreationAttrs) {
    const [, created] = await this.userRepository.findOrCreate({
      where: { email: details.email },
      defaults: {
        ...details,
        password: await this.passwordService.hashPassword(details.password),
      },
    });
    if (created) this.logger.log('info', `✅ Администратор создан: ${details.email}`);
  }
}

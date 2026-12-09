import { inspect } from 'node:util';
import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Profession } from './profession.model';
import { CreateProfessionDto } from './dto/create-profession.dto';
import { UpdateProfessionDto } from './dto/update-profession.dto';
import { publicationCatalog } from '../arts/publication-details';

const professionsByArtType: Record<string, CreateProfessionDto> = {
  painting: {
    name: 'Живописец',
    description: 'Создаёт живописные произведения.',
  },
  'graphic-art': {
    name: 'Художник-график',
    description: 'Создаёт графические произведения.',
  },
  'mosaic-and-stained-glass': {
    name: 'Художник по мозаике и витражу',
    description: 'Создаёт мозаики и витражи.',
  },
  sculpture: {
    name: 'Скульптор',
    description: 'Создаёт объёмные произведения искусства.',
  },
};

@Injectable()
export class ProfessionsService {
  constructor(
    @InjectModel(Profession) private professionRepository: typeof Profession,
  ) {}

  async create(dto: CreateProfessionDto): Promise<Profession> {
    const existing = await this.professionRepository.findOne({
      where: { name: dto.name },
    });
    if (existing)
      throw new HttpException(
        'Профессия с таким названием уже существует',
        HttpStatus.CONFLICT,
      );
    return this.professionRepository.create(dto);
  }

  async update(id: number, dto: UpdateProfessionDto): Promise<Profession> {
    const profession = await this.professionRepository.findByPk(id);
    if (!profession)
      throw new HttpException('Профессия не найдена', HttpStatus.NOT_FOUND);
    await this.professionRepository.update(dto, { where: { id } });
    const updated = await this.professionRepository.findByPk(id);
    return updated;
  }

  async delete(id: number): Promise<{ success: boolean; message: string }> {
    const deletedCount = await this.professionRepository.destroy({
      where: { id },
    });
    if (deletedCount === 0)
      throw new HttpException('Профессия не найдена', HttpStatus.NOT_FOUND);
    return { success: true, message: 'Профессия успешно удалена' };
  }

  async getAll(): Promise<Profession[]> {
    return this.professionRepository.findAll({ order: [['name', 'ASC']] });
  }

  async getById(id: number): Promise<Profession> {
    const profession = await this.professionRepository.findByPk(id);
    if (!profession)
      throw new HttpException('Профессия не найдена', HttpStatus.NOT_FOUND);
    return profession;
  }

  async seedProfessions(): Promise<{
    success: boolean;
    message: string;
    created: number;
  }> {
    const defaultProfessions = publicationCatalog.artTypes.map(({ id }) => {
      const profession = professionsByArtType[id];
      if (!profession) throw new Error(`Missing profession for art type ${id}`);
      return profession;
    });

    let createdCount = 0;

    for (const professionDto of defaultProfessions) {
      try {
        const [, created] = await this.professionRepository.findOrCreate({
          where: { name: professionDto.name },
          defaults: professionDto,
        });

        if (created) createdCount++;
      } catch (error: unknown) {
        console.error(
          `Ошибка при создании профессии "${professionDto.name}":`,
          error instanceof Error ? error.message : inspect(error),
        );
        throw error;
      }
    }

    return {
      success: true,
      message: `Успешно добавлено ${createdCount} профессий из ${defaultProfessions.length}`,
      created: createdCount,
    };
  }
}

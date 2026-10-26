import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { type Response } from 'express';
import { Op } from 'sequelize';
import { Art } from '../arts/arts.model';
import {
  CurrentUser,
  type CurrentUserData,
} from '../auth/decorators/current-user.decorator';
import { OptionalJwtAccessGuard } from '../auth/guards/jwt.guard';
import { isAdultBirthDate } from '../shared/helpers/age.helper';
import { STATIC_DIR } from '../shared/helpers/static-dir.helper';

@Controller('static')
export class FilesController {
  constructor(@InjectModel(Art) private readonly arts: typeof Art) {}

  @Get(':fileName')
  @UseGuards(OptionalJwtAccessGuard)
  async getFile(
    @Param('fileName') fileName: string,
    @Query('age_confirmed') confirmed: string | undefined,
    @CurrentUser() user: CurrentUserData | null,
    @Res() res: Response,
  ) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,254}$/.test(fileName))
      throw new NotFoundException();
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Vary', 'Cookie');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    const adult = await this.arts.findOne({
      where: {
        is_adult: true,
        image_path: {
          [Op.regexp]: `(^|/)${fileName.replace(/[.]/g, '\\.')}($|[?])`,
        },
      },
      attributes: ['id'],
    });
    if (
      adult &&
      (user ? !isAdultBirthDate(user.date_birthday) : confirmed !== '1')
    )
      throw new ForbiddenException('AGE_RESTRICTED');
    await new Promise<void>((resolve, reject) => {
      res.sendFile(
        fileName,
        {
          root: STATIC_DIR,
          dotfiles: 'deny',
          cacheControl: false,
          lastModified: false,
        },
        (error: (Error & { statusCode?: number }) | undefined) =>
          error
            ? reject(error.statusCode === 404 ? new NotFoundException() : error)
            : resolve(),
      );
    });
  }
}

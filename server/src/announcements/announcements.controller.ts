import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '../auth/enums/role.enum';
import { JwtAccessGuard } from '../auth/guards/jwt.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { type UploadedImage } from '../files/files.service';
import { ValidationPipe } from '../pipes/validation.pipe';
import {
  AnnouncementPageDto,
  AnnouncementResponseDto,
  AnnouncementStatusDto,
  CreateAnnouncementDto,
} from './announcement.dto';
import { AnnouncementsService } from './announcements.service';

@ApiTags('announcements')
@ApiBearerAuth()
@Controller('announcements')
@UseGuards(JwtAccessGuard, RolesGuard)
@Roles(Role.Admin)
@UsePipes(ValidationPipe)
export class AnnouncementsController {
  constructor(private readonly service: AnnouncementsService) {}

  @Post('next')
  @Roles(Role.User, Role.Author, Role.Moderator, Role.Admin)
  next(@CurrentUser() user: { id: number }) {
    return this.service.next(user.id);
  }

  @Post(':id/respond')
  @Roles(Role.User, Role.Author, Role.Moderator, Role.Admin)
  respond(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: { id: number },
    @Body() dto: AnnouncementResponseDto,
  ) {
    return this.service.respond(id, user.id, dto);
  }

  @Get()
  list(@Query() query: AnnouncementPageDto) {
    return this.service.list(query);
  }

  @Post()
  @ApiConsumes('multipart/form-data', 'application/json')
  @UseInterceptors(
    FileInterceptor('image', { limits: { fileSize: 1024 * 1024, files: 1 } }),
  )
  create(
    @Body() dto: CreateAnnouncementDto,
    @UploadedFile() image?: UploadedImage,
  ) {
    return this.service.create(dto, image);
  }

  @Get(':id/responses')
  responses(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: AnnouncementPageDto,
  ) {
    return this.service.responses(id, query);
  }

  @Get(':id')
  details(@Param('id', ParseIntPipe) id: number) {
    return this.service.details(id);
  }

  @Patch(':id')
  setActive(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AnnouncementStatusDto,
  ) {
    return this.service.setActive(id, dto.active);
  }
}

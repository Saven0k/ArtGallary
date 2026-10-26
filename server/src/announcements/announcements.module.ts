import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Announcement } from './announcement.model';
import { AnnouncementsController } from './announcements.controller';
import { AnnouncementsService } from './announcements.service';

@Module({
  imports: [SequelizeModule.forFeature([Announcement])],
  controllers: [AnnouncementsController],
  providers: [AnnouncementsService],
})
export class AnnouncementsModule {}

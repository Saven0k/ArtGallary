import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const ANNOUNCEMENT_KINDS = ['notice', 'banner', 'poll', 'form'] as const;
export const FIELD_TYPES = [
  'text',
  'textarea',
  'email',
  'number',
  'select',
  'radio',
] as const;
export type AnnouncementKind = (typeof ANNOUNCEMENT_KINDS)[number];
export type FieldType = (typeof FIELD_TYPES)[number];

export class AnnouncementTextDto {
  @IsString() @MaxLength(4000) ru: string;
  @IsString() @MaxLength(4000) en: string;
  @IsString() @MaxLength(4000) zh: string;
}

export class AnnouncementOptionDto {
  @Matches(/^option_[a-z0-9]{1,24}$/) value: string;
  @IsDefined()
  @ValidateNested()
  @Type(() => AnnouncementTextDto)
  label: AnnouncementTextDto;
}

export class AnnouncementFieldDto {
  @Matches(/^field_[a-z0-9]{1,24}$/) id: string;
  @IsIn(FIELD_TYPES) type: FieldType;
  @IsBoolean() required: boolean;
  @IsDefined()
  @ValidateNested()
  @Type(() => AnnouncementTextDto)
  label: AnnouncementTextDto;
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => AnnouncementOptionDto)
  options: AnnouncementOptionDto[];
}

export class AnnouncementPayloadDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => AnnouncementTextDto)
  title: AnnouncementTextDto;
  @IsDefined()
  @ValidateNested()
  @Type(() => AnnouncementTextDto)
  body: AnnouncementTextDto;
  @IsDefined()
  @ValidateNested()
  @Type(() => AnnouncementTextDto)
  buttonLabel: AnnouncementTextDto;
  @IsString() @MaxLength(2000) imageUrl: string;
  @IsString() @MaxLength(2000) actionUrl: string;
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => AnnouncementFieldDto)
  fields: AnnouncementFieldDto[];
}

export class CreateAnnouncementDto {
  @IsIn(ANNOUNCEMENT_KINDS) kind: AnnouncementKind;
  @Type(() => Number) @IsInt() @Min(1) @Max(8760) ttlHours: number;
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return null;
    }
  })
  @IsObject()
  payload: AnnouncementPayloadDto;
}

export class AnnouncementResponseDto {
  @IsIn(['submitted', 'dismissed']) status: 'submitted' | 'dismissed';
  @IsOptional() @IsObject() answers?: Record<string, unknown>;
}

export class AnnouncementStatusDto {
  @IsBoolean() active: boolean;
}

export class AnnouncementPageDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}

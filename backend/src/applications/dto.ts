import { Transform } from 'class-transformer';
import { Equals, IsBoolean, IsIn, IsString, IsUrl, Length, MaxLength, ValidateIf } from 'class-validator';
import { trim } from '../common/transforms';

const httpUrl = { protocols: ['http', 'https'], require_protocol: true, require_tld: false };
const URL_MESSAGE = { message: 'Informe uma URL começando com http:// ou https://.' };

export class ApplicationDto {
  @Transform(trim) @IsString() @Length(2, 100)
  name: string;

  @Transform(trim) @IsString() @MaxLength(1000)
  description: string;

  @Transform(trim) @ValidateIf((o) => o.url !== '') @IsUrl(httpUrl, URL_MESSAGE) @MaxLength(500)
  url: string;

  @Transform(trim) @IsString() @MaxLength(200)
  stack: string;

  @IsIn(['development', 'staging', 'production'])
  environment: string;

  @IsIn(['public', 'internal', 'restricted'])
  exposure: string;

  @IsIn(['low', 'medium', 'high'])
  dataSensitivity: string;
}

export class ComponentDto {
  @IsIn(['endpoint', 'service'])
  type: string;

  @Transform(trim) @IsString() @Length(1, 100)
  name: string;

  @Transform(trim) @IsString() @Length(1, 200)
  address: string;

  @IsBoolean() internetExposed: boolean;
  @IsBoolean() requiresAuth: boolean;
  @IsBoolean() sensitive: boolean;
}

export class AnswerDto {
  @IsIn(['implemented', 'partial', 'missing', 'na'])
  status: 'implemented' | 'partial' | 'missing' | 'na';

  @Transform(trim) @IsString() @MaxLength(1000)
  note: string;
}

export class FindingDto {
  @Transform(trim) @IsString() @Length(3, 150)
  title: string;

  @Transform(trim) @IsString() @MaxLength(2000)
  description: string;

  @Transform(trim) @IsString() @Length(2, 60)
  category: string;

  @IsIn(['critical', 'high', 'medium', 'low'])
  severity: string;

  @Transform(trim) @IsString() @Length(3, 2000)
  recommendation: string;
}

export class FindingStatusDto {
  @IsIn(['open', 'in_progress', 'resolved', 'accepted'])
  status: 'open' | 'in_progress' | 'resolved' | 'accepted';

  @Transform(trim) @IsString() @MaxLength(1000)
  note: string;
}

export class ScanDto {
  @Transform(trim) @IsUrl(httpUrl, URL_MESSAGE) @MaxLength(500)
  url: string;

  @Equals(true, { message: 'Confirme que você tem autorização para analisar o alvo.' })
  authorized: boolean;
}

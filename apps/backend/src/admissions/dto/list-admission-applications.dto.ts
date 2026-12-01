import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

const toInteger = ({ value }: { value: unknown }) => value === undefined ? undefined : Number(value);

export class ListAdmissionApplicationsDto {
  @IsOptional() @IsIn(['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'CORRECTION_REQUIRED', 'APPROVED', 'REJECTED', 'WAITLISTED', 'WITHDRAWN', 'CONVERTED'])
  status?: string;

  @IsOptional() @IsIn(['ONLINE', 'OFFLINE'])
  applicationMode?: string;

  @IsOptional() @IsUUID()
  applyingForClassId?: string;

  @IsOptional() @IsString() @MaxLength(120)
  search?: string;

  @IsOptional() @Transform(toInteger) @IsInt() @Min(1)
  page = 1;

  @IsOptional() @Transform(toInteger) @IsInt() @Min(1) @Max(100)
  pageSize = 20;
}

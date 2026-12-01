import { IsDateString, IsEmail, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateAdmissionApplicationDto {
  @IsString() @MinLength(1) @MaxLength(80)
  studentFirstName!: string;

  @IsString() @MinLength(1) @MaxLength(80)
  studentLastName!: string;

  @IsDateString({ strict: true })
  dateOfBirth!: string;

  @IsIn(['male', 'female', 'other'])
  gender!: string;

  @IsUUID()
  applyingForClassId!: string;

  @IsString() @MinLength(1) @MaxLength(160)
  guardianName!: string;

  @IsIn(['father', 'mother', 'guardian'])
  guardianRelation!: string;

  @IsString() @Matches(/^(?=(?:\D*\d){10,15}\D*$)\+?[0-9 ()-]{7,32}$/)
  guardianPhone!: string;

  @IsOptional() @IsEmail() @MaxLength(320)
  guardianEmail?: string;

  @IsString() @MinLength(5) @MaxLength(2000)
  address!: string;
}

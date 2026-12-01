import { IsString, MaxLength, MinLength } from 'class-validator';

export class AdmissionDecisionDto {
  @IsString() @MinLength(3) @MaxLength(1000)
  reason!: string;
}

export class AdmissionCorrectionDto {
  @IsString() @MinLength(3) @MaxLength(2000)
  note!: string;
}

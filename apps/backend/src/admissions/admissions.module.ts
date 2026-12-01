import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AdmissionsController } from './admissions.controller';
import { AdmissionsService } from './admissions.service';
import { AdmissionRateLimitService } from './admission-rate-limit.service';

@Module({
  imports: [AuditModule],
  controllers: [AdmissionsController],
  providers: [AdmissionsService, AdmissionRateLimitService],
})
export class AdmissionsModule {}

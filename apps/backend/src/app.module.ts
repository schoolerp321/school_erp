import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { MeModule } from './me/me.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuditModule } from './audit/audit.module';
import { AdmissionsModule } from './admissions/admissions.module';

@Module({
  imports: [PrismaModule, AuthModule, HealthModule, MeModule, AuditModule, AdmissionsModule],
})
export class AppModule {}

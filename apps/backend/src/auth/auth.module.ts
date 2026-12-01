import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { FirebaseAuthGuard } from './firebase-auth.guard';
import { FirebaseAdminService } from './firebase-admin.service';
import { PermissionGuard } from './permission.guard';

@Module({
  providers: [
    FirebaseAdminService,
    FirebaseAuthGuard,
    PermissionGuard,
    {
      provide: APP_GUARD,
      useExisting: FirebaseAuthGuard,
    },
    {
      provide: APP_GUARD,
      useExisting: PermissionGuard,
    },
  ],
  exports: [FirebaseAuthGuard, PermissionGuard],
})
export class AuthModule {}

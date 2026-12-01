import {
  CanActivate,
  ExecutionContext,
  ServiceUnavailableException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserAccountStatus } from '../generated/prisma/client';
import type { Request } from 'express';
import { IS_PUBLIC_ROUTE } from '../common/public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { FirebaseAdminService } from './firebase-admin.service';

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly firebase: FirebaseAdminService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_ROUTE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const authorization = request.header('authorization');
    const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
    if (!match) throw new UnauthorizedException('A Firebase ID token is required.');

    let claims: Awaited<ReturnType<FirebaseAdminService['verifyIdToken']>>;
    try {
      claims = await this.firebase.verifyIdToken(match[1]);
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('The Firebase ID token is invalid or expired.');
    }

    const user = await this.prisma.user
      .findUnique({
        where: { firebaseUid: claims.uid },
        select: {
          id: true,
          firebaseUid: true,
          accountStatus: true,
          roles: {
            select: {
              role: {
                select: {
                  permissions: {
                    select: { permission: { select: { code: true } } },
                  },
                },
              },
            },
          },
        },
      })
      .catch(() => {
        throw new ServiceUnavailableException('Service is not ready.');
      });

    if (!user || user.accountStatus !== UserAccountStatus.ACTIVE) {
      throw new UnauthorizedException('The ERP account is not active.');
    }

    request.actor = {
      userId: user.id,
      firebaseUid: user.firebaseUid,
      permissions: [
        ...new Set(
          user.roles.flatMap(({ role }) =>
            role.permissions.map(({ permission }) => permission.code),
          ),
        ),
      ].sort(),
    };
    return true;
  }
}

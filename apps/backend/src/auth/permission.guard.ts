import {
  CanActivate,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  ALLOW_AUTHENTICATED_ONLY,
  REQUIRED_PERMISSIONS,
} from '../common/authorization.decorator';
import { IS_PUBLIC_ROUTE } from '../common/public.decorator';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: Parameters<CanActivate['canActivate']>[0]): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_ROUTE, targets)) {
      return true;
    }
    if (
      this.reflector.getAllAndOverride<boolean>(
        ALLOW_AUTHENTICATED_ONLY,
        targets,
      )
    ) {
      return true;
    }

    const required = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_PERMISSIONS,
      targets,
    );
    if (!required?.length) {
      throw new ForbiddenException('This route has no authorization policy.');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const permissions = new Set(request.actor?.permissions ?? []);
    if (!required.every((permission) => permissions.has(permission))) {
      throw new ForbiddenException('You do not have permission to perform this action.');
    }
    return true;
  }
}

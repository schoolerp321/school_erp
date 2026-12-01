import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MeService {
  constructor(private readonly prisma: PrismaService) {}

  async getCurrentUser(userId: string) {
    const user = await this.prisma.user
      .findUnique({
        where: { id: userId },
        select: {
          id: true,
          displayName: true,
          email: true,
          phone: true,
          roles: {
            select: {
              role: {
                select: {
                  code: true,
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

    if (!user) throw new NotFoundException('User profile was not found.');

    const roles = user.roles.map(({ role }) => role.code).sort();
    const permissions = [
      ...new Set(
        user.roles.flatMap(({ role }) =>
          role.permissions.map(({ permission }) => permission.code),
        ),
      ),
    ].sort();

    return {
      userId: user.id,
      displayName: user.displayName,
      email: user.email,
      phone: user.phone,
      roles,
      permissions,
    };
  }
}

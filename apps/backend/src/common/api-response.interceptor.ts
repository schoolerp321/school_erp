import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import type { Request } from 'express';

@Injectable()
export class ApiResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    return next.handle().pipe(
      map((result: unknown) => {
        const paginationResult = result as
          | { data?: unknown; pagination?: unknown }
          | null;
        const isPaginated =
          paginationResult !== null &&
          typeof paginationResult === 'object' &&
          Array.isArray(paginationResult.data) &&
          typeof paginationResult.pagination === 'object';
        return {
          data: isPaginated ? paginationResult.data : result,
          meta: {
            requestId: request.requestId,
            timestamp: new Date().toISOString(),
            ...(isPaginated ? { pagination: paginationResult.pagination } : {}),
          },
        };
      }),
    );
  }
}

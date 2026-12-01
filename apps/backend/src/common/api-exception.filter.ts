import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const isHttpException = exception instanceof HttpException;
    const status = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = isHttpException ? exception.getResponse() : undefined;
    const message = this.messageFor(status, body);

    if (status >= 500) {
      this.logger.error(
        `Unhandled error for ${request.method} ${request.path} requestId=${request.requestId}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(status).json({
      error: {
        code: this.codeFor(status),
        message,
        details: this.detailsFor(body),
        requestId: request.requestId,
      },
    });
  }

  private messageFor(status: number, body: unknown): string {
    if (status >= 500) return 'An unexpected error occurred.';
    if (typeof body === 'string') return body;
    if (typeof body === 'object' && body !== null && 'message' in body) {
      const message = (body as { message?: unknown }).message;
      if (typeof message === 'string') return message;
      if (Array.isArray(message)) return 'One or more fields are invalid.';
    }
    return 'The request could not be completed.';
  }

  private detailsFor(body: unknown): Array<{ field: string; issue: string }> {
    if (typeof body !== 'object' || body === null || !('message' in body)) {
      return [];
    }
    const messages = (body as { message?: unknown }).message;
    if (!Array.isArray(messages)) return [];
    return messages.map((message: unknown) => ({
      field: 'request',
      issue: typeof message === 'string' ? message : 'is invalid',
    }));
  }

  private codeFor(status: number): string {
    const codes: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHENTICATED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      422: 'VALIDATION_ERROR',
      429: 'RATE_LIMITED',
      503: 'SERVICE_UNAVAILABLE',
    };
    return codes[status] ?? (status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');
  }
}

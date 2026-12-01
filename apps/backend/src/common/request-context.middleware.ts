import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

declare module 'express-serve-static-core' {
  interface Request {
    requestId: string;
    actor?: {
      userId: string;
      firebaseUid: string;
      permissions: string[];
    };
  }
}

export class RequestContextMiddleware {
  use = (request: Request, response: Response, next: NextFunction): void => {
    const suppliedId = request.header('x-request-id')?.trim();
    const requestId =
      suppliedId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        suppliedId,
      )
        ? suppliedId
        : randomUUID();

    request.requestId = requestId;
    response.setHeader('X-Request-Id', requestId);
    next();
  };
}

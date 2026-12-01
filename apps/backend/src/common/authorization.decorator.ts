import { SetMetadata } from '@nestjs/common';

export const REQUIRED_PERMISSIONS = 'requiredPermissions';
export const ALLOW_AUTHENTICATED_ONLY = 'allowAuthenticatedOnly';

/** Every permission listed here is required for the route. */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(REQUIRED_PERMISSIONS, permissions);

/** Marks an authenticated route that intentionally has no action permission. */
export const AllowAuthenticated = () =>
  SetMetadata(ALLOW_AUTHENTICATED_ONLY, true);

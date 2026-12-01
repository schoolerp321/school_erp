# School ERP Platform

## This is the school management application.

## Backend foundation (local demo)

The backend is a NestJS API under `apps/backend`. It uses PostgreSQL through Prisma and Firebase Admin SDK for ID-token verification.

### Prerequisites

- Node.js 20 or newer.
- A local PostgreSQL database.
- Firebase project credentials for the demo project. Use Application Default Credentials or a local service account file; never commit credentials.

Use the [Local Backend Setup guide](docs/LOCAL_SETUP_CHECKLIST.md) to onboard each collaborator and track the shared setup items that still need a maintainer.

### Start the API

1. Follow the [Local Backend Setup guide](docs/LOCAL_SETUP_CHECKLIST.md) to configure your private `.env`, local database, and Firebase credentials.
2. From `apps/backend`, install dependencies with `npm ci` and generate Prisma Client with `npm run prisma:generate`.
3. Apply committed migrations with `npm run prisma:migrate:dev`.
4. To seed demo grants and Admissions choices on local PostgreSQL, set `DEMO_SEED_ENABLED=true` in your private `.env` and run `npm run prisma:seed`. Optional Super Admin, Admission Staff, or Teacher linking requires a Firebase user with a verified matching email and enrolled MFA; configure the corresponding UID/email pairs in `.env`.
5. Start the API with `npm run start:dev`.

The versioned API is served under `/api/v1`. Liveness and readiness are at `/health/live` and `/health/ready`. OpenAPI contracts are in `docs/openapi/foundation.v1.yaml` and `docs/openapi/admissions.v1.yaml`. The initial Prisma migration covers identity/RBAC, audit logs, academic-year/class choices, and the first Admissions slice. Document storage, payments, capacity, student conversion, and other DDD tables are later slices.

The frontends remain in mock mode by default. For the first Admissions integration, keep `VITE_USE_MOCK=true`, set `VITE_ADMISSIONS_USE_MOCK=false`, and provide the admin Firebase config; this keeps other admin modules mocked. Both clients resolve roles/permissions through `/api/v1/me`. For mobile auth-only verification, set `EXPO_PUBLIC_AUTH_MODE=firebase` while leaving `EXPO_PUBLIC_API_MODE=mock`; teacher business routes still need their own contracts. Use the host appropriate to the mobile device or emulator.

For local Firebase credentials, use a dedicated demo project and synthetic data. `GET /api/v1/me` rejects Firebase identities that do not map to an active ERP user row. Role and permission results come from the database joins; they are empty until role and permission records are assigned to the user.

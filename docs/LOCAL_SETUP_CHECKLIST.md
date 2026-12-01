# Local Backend Setup

This guide is for each collaborator setting up a private local copy. Keep this shared guide unchanged; put machine-specific values in ignored `.env` files, never in Git. Use synthetic data and a dedicated Firebase demo project.

## Requirements

- Node.js 20 or newer and npm.
- PostgreSQL for the local demo database.
- Access to the dedicated Firebase demo project.
- Firebase Admin credentials configured locally through Application Default Credentials or a service-account file path.

## Per-collaborator setup

1. Clone the repository and install backend dependencies from `apps/backend` with `npm ci`.
2. Copy the root `.env.example` values into `apps/backend/.env`. Set `DATABASE_URL` to your own local demo database and set `FIREBASE_PROJECT_ID`.
3. Configure local Firebase Admin credentials. Never commit `.env`, service-account JSON, private keys, or tokens.
4. Generate Prisma Client from `apps/backend`: `npm run prisma:generate`.
5. Apply the migration files committed in the repository with `npm run prisma:migrate:dev`.
6. Start the API with `npm run start:dev`.
7. Confirm `GET /health/live` and `GET /health/ready` respond successfully.

Do not generate a new migration for an existing schema change as an individual collaborator. A maintainer creates and reviews migrations against a local development database, commits the migration files, and the other collaborators apply those committed migrations.

## Shared project setup still to complete

- [x] Generate the initial foundation + Admissions SQL migration from the Prisma schema.
- [ ] Review and commit the migration with the matching schema change.
- [x] Add a gated local demo seed for role/permission grants, academic-year/class options, and optional verified/MFA-enrolled Super Admin, Admission Staff, or Teacher linking.
- [ ] After applying the migration, run `npm run prisma:seed` locally with `DEMO_SEED_ENABLED=true` and verify `/api/v1/me` returns the expected demo grants.
- [ ] Give collaborators access to the demo Firebase project and document its test phone numbers/accounts without committing credentials.
- [x] Add per-slice switches so Admissions can use Firebase/API while other admin modules stay mocked; mobile Firebase auth and `/me` can be checked while teacher business routes remain mocked.
- [ ] Provision project Firebase accounts, apply the migration, run the seed, and smoke-check Admissions locally when PostgreSQL and demo Firebase access are available.
- [ ] Keep all unimplemented admin/mobile business adapters in mock mode until their gaps in `API_FRONTEND_MAPPING.md` are resolved. Configure `/api/v1` and device-specific mobile hosts locally.


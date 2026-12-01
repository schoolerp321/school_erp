# School ERP Teacher App

The Expo app uses the existing `src/app` route tree. Teacher features live under `src/features/teacher` and the school-managed sign-in lives under `src/features/authentication`.

## Run locally

From `apps/mobile-app`, run `npm ci` followed by `npm start`. Press `a` for an Android emulator or `w` for web. Use Expo Go compatible with SDK 58 or a development build on a native device.

Mock mode is enabled by default. Sign in with **teacher** and **Teacher123!**. The same demo account accepts **teacher@example.test** and **9000000000**. The mock school uses fictional records and saves register submissions, homework and marks locally on the current device or browser. Sign in again after a full reload. Demo attachments retain their local filenames and picker URI, which may expire with the picker cache or a page reload.

- Attendance supports once-per-day register submission, correction requests within the demo school’s 24-hour window and audit history.
- Homework supports drafts, publishing, file selection and permitted edits or deletion.
- Examinations includes a new assessment, a restricted assessment and an approved practice assessment for trying the correction flow. The demo records review requests. Approval is performed by school staff in the future backend.
- Timetable, school updates, school events and teacher profile use read-only views.

Run `npx tsc --noEmit`, `npm run lint`, and `npx expo export --platform android --platform web` to check the app.

## NestJS integration

Copy `.env.example` to `.env.local`, add the Firebase web app config and device-appropriate API base URL, then restart Expo. Set `EXPO_PUBLIC_AUTH_MODE=firebase` to exercise Firebase sign-in and `/me` while keeping `EXPO_PUBLIC_API_MODE=mock` for teacher business routes. Keep the API mode mocked until those business routes are aligned. Values prefixed with `EXPO_PUBLIC_` are bundled into the app.

- `src/types/teacher.ts` defines proposed teacher request/response contracts. `src/services/api/teacher.ts` still maps dashboard, roster, attendance, homework, attachment and marks to undocumented teacher paths. `src/hooks/useTeacherData.ts` owns caching and mutation invalidation.
- `src/services/auth/session.ts` signs in and recovers accounts through Firebase Authentication, then resolves the active ERP profile and grants through `GET /api/v1/me`. Native Firebase persistence uses AsyncStorage; API requests obtain a refreshed Firebase ID token from the current Firebase user. Configure the `EXPO_PUBLIC_FIREBASE_*` values in the private Expo environment.
- NestJS verifies Firebase identity and enforces role, assignment and action permissions. The current teacher business service still uses `/teacher/*` paths that are not part of the shared API contract; keep `EXPO_PUBLIC_API_MODE=mock` until those routes and DTOs are mapped to shared endpoints.
- The dashboard adapter currently carries teacher-scoped summaries and lists. If the server paginates homework, attendance history or notices, extend their data hooks with cursors. Register and marks rosters already use virtualized lists.

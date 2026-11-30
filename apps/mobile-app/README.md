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

Copy `.env.example` to `.env.local`, set `EXPO_PUBLIC_API_MODE=real`, provide an HTTPS API base URL, and restart Expo. Values prefixed with `EXPO_PUBLIC_` are bundled into the app. The real adapter defines proposed endpoints and has no live backend dependency in mock mode.

- `src/types/teacher.ts` defines the domain and request/response contracts. `src/services/api/teacher.ts` maps the dashboard, roster, attendance, homework, attachment and marks contracts to HTTP requests. `src/hooks/useTeacherData.ts` owns caching and mutation invalidation.
- `src/services/auth/session.ts` is the sign-in, recovery and session adapter. Replace its proposed sign-in and recovery calls with the approved Firebase identity flow. Attach Firebase identity tokens to NestJS requests and integrate provider refresh and revocation. Native token storage uses SecureStore. Web sessions are kept in memory.
- NestJS verifies identity and enforces role, assignment and action permissions. It owns school time, academic-year scoping, register uniqueness, correction limits, marks approval, audit revisions and private attachment storage. Return actionable errors and make write retries safe at the server. Client checks guide teachers through the workflow.
- The dashboard adapter currently carries teacher-scoped summaries and lists. If the server paginates homework, attendance history or notices, extend their data hooks with cursors. Register and marks rosters already use virtualized lists.

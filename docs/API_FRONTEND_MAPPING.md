# Frontend to API Contract Mapping

**Status:** Demo integration baseline; implementation gaps remain  
**Purpose:** Compare API calls made by the frontend's real-service adapters with the V1 routes in `API_DESIGN.md`.  
**Change scope:** This document records client integration gaps. Demo policy choices are resolved in `API_DESIGN.md` v1.4. Shared clients now unwrap the standard success envelope and normalize its error message; route, screen pagination, auth and payload alignment remain tracked below.

## 1. How to read this document

The API route column uses the `/api/v1` prefix from `API_DESIGN.md`. Frontend services currently pass paths relative to the configured base URL.

| Status | Meaning |
| --- | --- |
| Match | A documented route exists with the same method and compatible purpose. Request and response schemas still need comparison. |
| Partial | A similar capability exists, but route, method, workflow, or expected data differs. |
| Missing | No equivalent route is currently documented. |

The frontend has mock adapters. This mapping covers the real-service branches, not mock-only behavior. “Match” does not confirm that payload and response schemas are compatible.

## 2. Shared integration mismatches

| Area | Frontend currently does | API document defines | Finding |
| --- | --- | --- | --- |
| Base URL | Admin and mobile examples use `/api/v1`; mobile example remains blank while mock mode is enabled. Service paths omit `/api/v1`. | Base URL includes `/api/v1`. | **Configured.** Set a device-appropriate mobile host before enabling an implemented real slice. |
| Success response | Services type Axios `data` as the domain object or array. | Success responses are `{ data, meta }`; collections are paginated as `{ data, meta.pagination }`. | **Partially aligned.** Both shared clients unwrap `data` and preserve `meta` on `response.apiMeta`; list screens/services still need to consume pagination where totals or page navigation are required. |
| Error response | Mobile reads a top-level `message`; admin generally relies on Axios errors. | Errors use `{ error: { code, message, details, requestId } }`. | **Partially aligned.** Both shared clients now surface the documented `error.message`; typed handling for error codes/details and user-facing recovery remains per screen. |
| Authentication | Admin adds the current Firebase ID token. Mobile now signs in and recovers via Firebase Auth, sends refreshed Firebase ID tokens, and resolves its teacher profile through `/me`. | All client sign-in/recovery uses Firebase Auth; protected API routes receive a Firebase ID token; `GET /me` returns roles and permissions. | **Auth flow aligned.** The mobile teacher business service still calls undocumented `/teacher/*` routes and must remain mock-only until those route/DTO mappings are completed. |
| Pagination | Frontend list services generally expect plain arrays. | V1 uses offset pagination with `page` and `pageSize`; default 20, maximum 100. | **Frontend mismatch.** Update list services/screens to consume pages and totals; API pagination mode is defined. |
| IDs | Mock data includes IDs such as `stu-12`, `cls-3`, and business IDs such as `APP-2026-0036`. | UUIDs are the default path/response identifier; business identifiers such as `applicationNumber` are separate display fields. | **Resolved for demo.** Use UUIDs for API paths and relationships; show business identifiers only as read-only labels. Replace mock IDs in integration fixtures. |

## 3. Admin web service mapping

### Academic structure and settings

| Frontend call(s) | Documented V1 route(s) | Status and notes |
| --- | --- | --- |
| `GET/POST /academic-years` | `GET/POST /academic-years` | **Match** |
| `PUT /academic-years/{id}` | `PATCH /academic-years/{id}` | **Partial:** method differs. |
| `POST /academic-years/{id}/activate` | `PATCH /academic-years/{id}` (dates/status) | **Partial:** status may cover activation, but the action semantics and response are not explicit. |
| `DELETE /academic-years/{id}` | No deletion route listed | **Out of demo scope.** Keep delete disabled; academic-year status/lock rules govern the documented mutations. |
| `GET/POST /classes` | `GET/POST /classes` | **Match** for list/create. |
| `PUT/DELETE /classes/{id}` | No update/delete route listed | **Missing.** |
| `GET/POST /sections` | `GET/POST /class-sections` | **Partial:** the API models a section within an academic year and class; frontend expects a separate generic section resource. |
| `DELETE /sections/{id}` | No delete route listed | **Missing.** |
| `GET/POST /subjects` | `GET/POST /subjects` | **Match** for list/create. |
| `PUT/DELETE /subjects/{id}` | No update/delete route listed | **Missing.** |
| `GET/PUT /settings/school` | No school-settings route listed | **Out of demo scope.** Keep real-service calls disabled; use seeded school configuration for the demo. |

### Staff and audit

| Frontend call(s) | Documented V1 route(s) | Status and notes |
| --- | --- | --- |
| `GET/POST /staff` | `GET/POST /staff` | **Match** for list/create. |
| `PUT /staff/{id}` | No staff-update route listed | **Missing.** |
| `PATCH /staff/{id}/status` | `PATCH /users/{userId}/status` | **Partial:** account activation targets a user ID; staff lifecycle/status is a separate domain record. Do not treat the IDs as interchangeable. |
| `POST /staff/import` | No equivalent route listed | **Missing.** Could be specified as an import job if staff import is in V1. |
| `GET/POST /audit` | No client audit route; audit records are server-generated | **Out of demo scope.** Do not submit audit events from clients; use server audit records and keep audit reads restricted to a future specified route. |

### Admissions

| Frontend call(s) | Documented V1 route(s) | Status and notes |
| --- | --- | --- |
| `GET /admissions`; `GET /admissions/{id}` | `GET /admission-applications`; `GET /admission-applications/{id}` | **Aligned in the admin Admissions adapter:** UUID paths, status mapping, filters and paging are implemented. |
| `POST /public/admissions` | `POST /public/admission-applications` | **Aligned in the admin Admissions adapter:** sends allow-listed form fields and receives only confirmation/application number. |
| `GET /public/admissions/{id}/status?phone=...` | No equivalent public status route; anonymous lookup is disabled for the demo | **Out of demo scope.** Keep this real-service call disabled; parents can view linked applications after authenticated account linking. |
| `POST /admissions/{id}/review` | No separate `review` action; API defines explicit application states and decision/correction actions | **Flow mismatch.** Map “mark under review” to the documented state transition in the request DTO; do not add a client-controlled generic status update. |
| `POST /admissions/{id}/approve` | `POST /admission-applications/{id}/approve` | **Partial:** resource prefix differs. |
| `POST /admissions/{id}/reject` | `POST /admission-applications/{id}/reject` | **Partial:** resource prefix differs. |
| `POST /admissions/{id}/waitlist` | `POST /admission-applications/{id}/waitlist` | **Partial:** resource prefix differs. |
| `POST /admissions/{id}/request-corrections` | `POST /admission-applications/{id}/request-correction` | **Partial:** both prefix and singular/plural action differ. |
| `PATCH /admissions/{appId}/documents/{docId}` | `POST /admission-applications/{id}/documents` plus `/files/*` upload-session routes | **Partial:** API describes secure upload sessions, but no document-review/verification action is listed. |
| Real service does not implement admission payment/conversion calls; mock flow simulates fee payment and enrollment | `POST /admission-applications/{id}/payment-intent`; `POST /admission-applications/{id}/convert` | **Not integrated.** The mock-only payment and conversion flow must not be treated as the eventual real payment contract. |

### Students, guardians, and documents

| Frontend call(s) | Documented V1 route(s) | Status and notes |
| --- | --- | --- |
| `GET/POST /students`; `GET/PATCH /students/{id}` | Same routes | **Match** by path/method. The API restricts direct student creation to approved conversion/import workflows; the frontend exposes a general create call, so authorization and workflow need alignment. |
| `POST /students/import` | No equivalent route listed | **Missing.** The API has generic `POST /imports`, but no student-specific import contract or file/row schema. |
| `GET /students/{id}/enrollment`; `PUT /students/{id}/enrollment` | `GET /students/{id}/enrollments`; `POST /students/{id}/enrollments` | **Partial:** singular versus plural resource and `PUT` versus `POST` differ; API models annual enrollment history and placement actions. |
| `GET/POST /students/{id}/guardians` | Same routes | **Match** by path/method. |
| `PUT /guardians/{guardianId}` | `PATCH /students/{id}/guardians/{guardianId}` | **Partial:** method and nesting differ; API requires student context. |
| `DELETE /guardians/{guardianId}` | No delete route listed | **Out of demo scope.** Keep unlink/delete disabled; relationship history must be preserved if a future workflow is added. |
| `GET/POST /students/{id}/documents`; `DELETE /documents/{documentId}` | `POST /files/upload-sessions`, `/files/{id}/complete`, `GET /files/{id}/download-url`, `GET /files/{id}` | **Partial:** file infrastructure exists, but student-document linking and deletion are not defined as API operations. |

### Attendance and staff leave

| Frontend call(s) | Documented V1 route(s) | Status and notes |
| --- | --- | --- |
| `GET /attendance/students?classId&sectionId&date` | `GET /class-sections/{id}/attendance` | **Partial:** documented route uses a class-section ID and calls out date/session; frontend passes class and section IDs separately. |
| `POST /attendance/students` | `POST /class-sections/{id}/attendance/bulk` | **Partial:** path differs; confirm request body and idempotency behavior. |
| `GET /attendance/students/{studentId}` | `GET /students/{id}/attendance` | **Partial:** resource path differs. |
| `GET /attendance/staff`; `POST /attendance/staff` | `GET /staff-attendance`; `POST /staff-attendance/bulk` | **Partial:** route names differ; frontend writes one staff record per call, API is bulk. |
| `GET/POST /attendance/leave` | `GET/POST /staff-leave-requests` | **Partial:** route differs; API submission is for the authenticated staff member. |
| `PATCH /attendance/leave/{id}` with `{ decision }` | `POST /staff-leave-requests/{id}/approve` or `/reject` | **Partial:** API requires explicit actions and a rejection reason, unlike generic decision patch. |

### Fees, payments, and refunds

| Frontend call(s) | Documented V1 route(s) | Status and notes |
| --- | --- | --- |
| `GET/POST/DELETE /fees/heads` | `GET/POST /fee-structures`; `POST /fee-structures/{id}/components` | **Partial:** fee heads/components and versioned fee structures need a defined mapping; delete is not documented. |
| `GET/PUT/DELETE /fees/structure` | `GET/POST /fee-structures` and component/installment routes | **Partial:** shape and mutation model differ; no matching bulk `PUT` or delete route is listed. |
| `GET /fees/invoices` | `GET /students/{id}/fees`; `GET /student-fees/{id}` | **Partial:** frontend expects invoice collections; API models student-fee assignments and installment summaries. |
| `POST /fees/payments` | `POST /payments/intents` | **Partial:** documented flow creates provider payment intents, not confirmed payments. |
| `GET /fees/payments` | `GET /payments/{id}` | **Partial:** API defines detail lookup, not the same collection route. |
| `POST /fees/payments/{id}/sync` | Webhook and reconciliation routes | **Missing/flow mismatch.** Payment status must be based on verified provider events or reconciliation, not an unspecified client-triggered sync. |
| `GET /fees/refunds`; `POST /fees/refunds` | `POST /payments/{id}/refund-requests` | **Partial:** the API has per-payment refund requests but no refund list route. |
| `PATCH /fees/refunds/{id}` | `POST /payments/{id}/refunds/approve` | **Partial:** generic status update differs from explicit approval workflow; no reject action is listed. |

### Examinations, timetable, notifications, and calendar

| Frontend call(s) | Documented V1 route(s) | Status and notes |
| --- | --- | --- |
| `GET/POST /exams` | `GET/POST /exams` | **Match** for list/create. |
| `PATCH /exams/{id}` with `{ status }` | `POST /exams/{id}/publish`; `POST /exam-subjects/{id}/submit` | **Partial:** document uses explicit state-transition actions; frontend status patch is underspecified. |
| `GET/POST /exams/{examId}/marks` | `GET /exam-subjects/{id}/results`; `PUT /exam-subjects/{id}/results/bulk` | **Partial:** API keys marks by exam-subject, frontend by exam plus query/body subject. |
| `GET /students/{id}/report-card` | `GET /students/{id}/report-cards`; `GET /report-cards/{id}` | **Partial:** collection and versioned report-card routes differ from singular route. |
| `GET/PUT /timetable` | `GET /timetables`; `PUT /timetables/{id}/assignments`; `GET /class-sections/{id}/timetable`; `POST /timetables/{id}/publish` | **Partial:** frontend uses one timetable resource and status field; API separates draft versions, assignments, validation, and publish. |
| `GET/POST /notifications/announcements` | `GET/POST /announcements` | **Partial:** route prefix differs; API also requires explicit publish action. |
| `GET /notifications/rules`; `PATCH /notifications/rules/{event}` | No notification-rules route listed | **Out of demo scope.** Use the fixed demo channel/template behavior in API v1.4; keep rule editing disabled. |
| `GET/POST /calendar/events` | Same routes | **Match** for list/create. |
| `DELETE /calendar/events/{id}` | No delete route listed; API defines `PATCH /calendar/events/{id}` | **Missing.** Define cancellation/deletion semantics. |

## 4. Teacher mobile service mapping

| Frontend call(s) | Documented V1 route(s) | Status and notes |
| --- | --- | --- |
| Firebase email/password sign-in; Firebase password recovery | Firebase Authentication client SDK; protected API uses Firebase ID tokens | **Aligned.** Do not add teacher-specific auth endpoints. |
| Mobile session bootstrap | `GET /me` | **Aligned for identity and effective grants.** Teacher profile uses the shared ERP identity; assignment-specific profile details remain a domain contract gap. |
| `GET /teacher/dashboard` | `GET /dashboard/summary`; `GET /dashboard/trends` | **Partial:** API routes exist, but the teacher-specific dashboard data shape is not defined. |
| `GET /teacher/assignments/{id}/students` | `GET /teaching-assignments`; `GET /class-sections/{id}/attendance` | **Partial:** no direct assigned-roster route is listed. Define roster retrieval and teacher-scope checks. |
| `GET /teacher/exams/{id}/marks`; `PUT /teacher/exams/{id}/marks` | `GET /exam-subjects/{id}/results`; `PUT /exam-subjects/{id}/results/bulk` | **Partial:** API uses exam-subject IDs and explicit submission workflow. |
| `PUT /teacher/attendance` | `POST /class-sections/{id}/attendance/bulk` | **Partial:** method and path differ; align with documented bulk submission. |
| `POST/PUT/DELETE /teacher/homework[/{id}]` | `POST /homework`; `PATCH /homework/{id}`; `POST /homework/{id}/publish` | **Partial:** API has no delete route, uses PATCH for editing, and separates publish. |
| `POST /teacher/homework/attachments` as multipart upload | `POST /homework/{id}/attachments` plus shared `/files/upload-sessions` workflow | **Partial:** API describes upload sessions and private files, not direct multipart to the business endpoint. |

## 5. Recommended mapping decisions

The API v1.4 demo policy decisions are resolved. The items below are client integration actions or route/schema gaps, not pending product-policy choices.

**Integration readiness:** Both mock modes remain the default. Set `VITE_ADMISSIONS_USE_MOCK=false` to exercise Admin Admissions with Firebase/API while other admin modules stay mocked. Set mobile `EXPO_PUBLIC_AUTH_MODE=firebase` to exercise Firebase and `/me` while teacher business services stay mocked. Other admin routes and mobile teacher business endpoints remain mock-only until their DTO and route mappings are completed. Use only the synthetic-data demo project.

1. Use the API document's `/api/v1` base path consistently through each app's configured base URL.
2. Shared clients now unwrap success envelopes and normalize error messages. Keep using the API's offset pagination; update list services/screens to pass page parameters and consume `response.apiMeta.pagination` where totals or navigation are needed. Add typed error-code/details handling as screens are integrated.
3. Firebase Auth and `/me` are implemented in both clients; keep the backend's union of active-role grants as the authorization source. The admin maps those codes to UI visibility flags, while backend route checks remain authoritative.
4. Prefer the API document's explicit workflow actions for admissions, payment, marks, timetable publication, and leave decisions; map each existing UI action to one of those actions or document a required route.
5. Keep demo-only missing capabilities disabled or mock-only until their routes are specified: public status lookup/draft resume, school settings, notification rules, audit reads, direct resource deletion, and unmodeled imports. Use the documented secure file-review/linking workflow and capacity/roster routes where available; add a route only when a vertical slice requires it.
6. Complete request/response DTOs, nullable fields, field visibility, and route query/body schemas in OpenAPI per vertical slice. Section 7 records cross-cutting mismatches; it is not a complete DTO specification.

## Source files reviewed

- `docs/API_DESIGN.md`
- `apps/admin-web/src/shared/api/client.ts`
- `apps/admin-web/src/modules/*/api.ts`
- `apps/admin-web/src/shared/audit/auditLog.ts`
- `apps/admin-web/.env.example`
- `apps/mobile-app/src/services/api/client.ts`
- `apps/mobile-app/src/services/api/teacher.ts`
- `apps/mobile-app/src/services/auth/session.ts`
- `apps/mobile-app/.env.example`

## 7. Payload and response contract findings

This pass compares frontend TypeScript types and service expectations with the common API conventions and example payloads. The v1.4 demo choices are normative; remaining findings are implementation/schema gaps, not unresolved demo-policy questions. Complete DTOs in OpenAPI per vertical slice before integrating that slice.

| Contract area | Frontend shape | API design shape | Finding / implementation action |
| --- | --- | --- | --- |
| Success responses | Admin and mobile service methods generally return `response.data` typed directly as a domain object, array, or `void`. | Every success body is `{ data, meta }`; collection responses add `meta.pagination`. | **Partially aligned.** Shared interceptors unwrap `data` and expose `meta` as `response.apiMeta`; list services/screens still need to use page parameters and metadata when they display totals or page navigation. |
| Errors | Mobile and admin display service error messages. | `{ error: { code, message, details, requestId } }`. | **Partially aligned.** Shared interceptors now surface `error.message`; typed error-code/details handling and user-facing recovery remain for integration work. |
| Application status | Frontend uses lowercase values such as `under_review`, `correction_requested`, `payment_pending`, and `enrolled`. | API uses canonical DDD status codes, including `UNDER_REVIEW`, `CORRECTION_REQUIRED`, and `CONVERTED`; approval/payment are separate workflow states. | **Schema/mapping task.** Complete the enum in OpenAPI from DDD constraints and map display labels at the client boundary; `enrolled` maps to the converted enrollment result, not an application status. |
| Application create DTO | Frontend keeps `source: online|offline`; its adapter sends only student/guardian fields and selects the public-online or protected-offline route. | `admissions.v1.yaml` specifies allow-listed fields; the server assigns current academic year, mode, status and application number. | **Aligned for the first Admissions slice.** Class eligibility is checked against active seeded classes. |
| Admission conversion | Mock flow creates a student, guardian, and enrollment with separate frontend calls; IDs include class and section separately. | API conversion accepts `academicYearId` and `classSectionId`, verifies approved state/payment, and creates student/enrollment atomically. | **Workflow mismatch.** Real adapter calls conversion once and uses its result; resolve the existing class/section selection to the selected `classSectionId` before submission. |
| Student profile DTO | Frontend `Student` includes health notes, emergency contacts, status, and address fields in the same interface; `StudentInput` omits only `id` and `photoUrl`. | API requires data minimization, field-level authorization, write allow-lists, and restricts direct student creation to conversion/import workflows. | **Security/schema gap.** Split list/detail/write DTOs by role and workflow. Explicitly exclude server-controlled status and protected fields from general create/update inputs. |
| Enrollment DTO | Frontend represents one current enrollment with `classId`, `sectionId`, and `rollNumber`; service uses singular `/enrollment` and `PUT`. | API models annual enrollment history under plural `/enrollments`, with class-section identity and separate placement history. | **Shape and lifecycle mismatch.** Define list/history vs current enrollment views, use `classSectionId` consistently, and preserve transfer history rather than overwriting one row. |
| Money | Frontend fee/payment/refund types use generic JavaScript `number` fields rendered as rupees. | API requires integer `amountPaise` and currency; payment examples send paise. | **Units mismatch.** Use transport `MoneyPaise` types and convert only for display. The server calculates authoritative amounts. |
| Fee/payment domain | Frontend centers on fee heads, structures, invoices, payment records, and manual `gatewayStatus`; API centers on fee structures/components, student-fee installments, payment intents, verified provider events, allocations, and refund requests. | Server computes eligible amounts; verified webhook/reconciliation is payment authority. | **Domain mismatch.** Finalize transport DTOs and remove client authority over payer/amount/status/receivedBy. Map invoices and receipts to student-fee/payment resources. |
| Attendance | Admin uses lowercase `present|absent|late`, student IDs, and separate date/class/section; mobile uses title-case statuses, `assignmentId`, and a status map. | API example uses uppercase status, `attendanceDate`, `session`, and `studentEnrollmentId` records under a `classSectionId`. | **Three shapes/enums.** Choose one canonical transport schema and normalize both clients at the service boundary. Define whether admin/mobile share bulk format and how `assignmentId` resolves to class-section scope. |
| Marks/exams | Admin expects an exam containing class/subject ID arrays and `maxMarks`; mobile models teacher assignment/exam IDs, a `maximum`, score maps, and review state. | API scopes results by `exam-subject`, uses bulk result DTOs, and has explicit submit/publish operations. | **Shape and lifecycle mismatch.** Specify exam → exam-class → exam-subject IDs and roster/result DTOs; distinguish draft entry, submission, review, correction, and publication. |
| Timetable/homework | Admin stores a complete timetable with section/year/status/slots; mobile homework is a full object with title/body/state and direct attachment metadata. | API uses versioned timetable drafts/assignments/actions and upload sessions/private file metadata. | **Shape mismatch.** Define view DTOs separately from mutation DTOs. Never accept `status` as a general update for protected workflows; represent attachments by authorized file IDs, not permanent URLs. |
| Identifiers | Mocks use short IDs (`stu-1`, `cls-2`, `sec-2-0`) and human-facing admission/receipt values. | UUIDs are the default API identifiers; business identifiers may be explicitly exposed. | **Contract gap.** Mark internal UUIDs and read-only display identifiers separately in DTOs. Replace mock IDs in integration fixtures; never use a display ID as authorization proof. |
| Dates and timestamps | Frontend uses date-only strings and ISO timestamps in several modules, with a local-date helper. | API defines `DateOnly` as `YYYY-MM-DD` and `Timestamp` as RFC 3339 UTC; school-local dates use the configured timezone. | **Frontend implementation gap.** Preserve date-only values for school dates and convert instants consistently; nullable values must follow each DTO. |
| List query/results | Admin Admissions now sends status/source/class/search filters and page parameters, displays a paginated table, and uses a separate aggregate status summary. Other services still expect complete arrays. | API sets offset pagination, default `pageSize=20`, max 100, and paginated envelopes. | **Partially aligned.** Admissions is aligned; other real-service list adapters still need page controls or progressive loading. |
| Authentication profile | Admin and mobile resolve user roles and permissions from `GET /me`; each keeps a primary display role for existing UI labels. | API `GET /me` returns a profile, role list, and effective permission summary; permissions are the union from active roles. | **Aligned for identity and effective grants.** Admin permission checks translate backend permission codes to broader UI capability flags; backend route authorization remains authoritative. |

## 8. Contract finalization work remaining

The API Design document is the narrative demo contract. Machine-readable contracts are checked in at `docs/openapi/foundation.v1.yaml` (health and `/me`) and `docs/openapi/admissions.v1.yaml` (the first Admissions slice). Additional route/DTO catalogues are still needed for each later vertical slice.

For each implementation vertical slice, complete the following in the reviewed OpenAPI spec before integrating its client:

1. Enumerate exact status values for each resource and complete DTO schemas, including nullability and role-filtered fields.
2. Define request/response DTOs for every route, including list query parameters and page response types.
3. Align mobile authentication and both client profile types with the Firebase `/me` contract. The API document defines permission aggregation as a union across active roles.
4. Keep frontend features with no documented endpoint mock-only/disabled in the demo, or add a route only when its vertical slice is approved for implementation.

The Admissions adapter is aligned to `docs/openapi/admissions.v1.yaml`. Extend the OpenAPI document and align each additional client slice before enabling it. This mapping tracks the remaining admin modules and mobile teacher business routes.

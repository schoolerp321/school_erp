SCHOOL MANAGEMENT ERP

# API Design Document
Version 1.4  |  Demo baseline aligned to SDD v1.3 and DDD v1.3

| Document item | Value |
| --- | --- |
| Product | School Management ERP – single school, single campus |
| Clients | Admin web (React + Vite), Parent app (React Native + Expo), Teacher app (React Native + Expo) |
| Backend | NestJS modular monolith; REST API |
| Base path | /api/v1 |
| Identity | Firebase Authentication; backend validates Firebase ID tokens |
| Database | PostgreSQL / Cloud SQL via Prisma |
| File storage | Private Google Cloud Storage; short-lived signed URLs |
| Payments | Razorpay; verified webhooks are payment authority |
| Environments | DEV, UAT/DEMO, PROD |
| Status | Demo API baseline for synthetic data; production policies require review before real data or live services |

Document purpose and precedence
This document defines the HTTP API contract consumed by the Admin web application, Parent mobile application and Teacher mobile application. It is intended to be used with the System Design Document (SDD) v1.3 and Database Design Document (DDD) v1.3.
- SDD defines system architecture, module ownership and end-to-end system workflows.
- DDD defines persistent tables, relationships, constraints and transaction boundaries.
- This document defines routes, request/response contracts, authorization, validation, status codes and integration behavior.
- If an API contract appears to conflict with the DDD, do not silently change the schema. Raise and approve a DDD change first.
Revision history

| Version | Change |
| --- | --- |
| 1.0 | Initial API contract covering common conventions and all V1 business modules. |
| 1.1 | Added profile-change, staff-leave, lifecycle, admission-capacity, dashboard, report and export contracts; aligned traceability to DDD v1.2. |
| 1.2 | Added shared scalar/naming conventions, Firebase-only client sign-in flow, `GET /me` authorization summary, and consistent paise/currency/status examples. |
| 1.3 | Reconciled API open decisions against the PRD, SDD and DDD; closed source-backed choices and retained school/provider/legal decisions as open. |
| 1.4 | Set concrete single-school demo defaults for role grants, public intake, notifications, payments, files, attendance, reports, rate limits and retention. |

## 1. Scope and API principles
- REST over HTTPS; JSON request and response bodies except binary upload/download through signed URLs.
- All application routes are versioned under /api/v1. Breaking changes require a new version or an explicitly coordinated migration.
- The backend is the authorization and business-rule enforcement boundary. Hiding a button in a client is not authorization.
- Use resource-oriented routes, predictable status codes, DTO validation and explicit state transitions.
- Use UUID identifiers in path parameters and response bodies unless a business-facing identifier (e.g. studentId, applicationNumber) is explicitly exposed.
- Use UTC ISO-8601 timestamps in API payloads. School-local date-only fields use YYYY-MM-DD and must not be converted through browser timezone arithmetic.
- Persist money in the database as paise (BIGINT); API money values are integer paise with currency code INR. Do not use floating-point amounts.
- Never expose internal database IDs, provider secrets, raw webhook payloads or private GCS object keys unless a documented operational endpoint requires them.

## 2. Base URL, headers and authentication

| Item | Contract |
| --- | --- |
| Base URL | https://{api-host}/api/v1 (host differs by environment) |
| Content-Type | application/json; charset=utf-8 |
| Accept | application/json |
| Authorization | Bearer <Firebase ID token> for all protected routes |
| X-Request-Id | Optional UUID client correlation ID; server generates one if absent or invalid and echoes it. |
| Idempotency-Key | Required for payment intent creation and other documented retry-sensitive POST operations. |
| If-Match | Optional ETag/version precondition for mutable resources where optimistic concurrency is enabled. |

### 2.1. Authentication lifecycle
- Client signs in using Firebase Authentication and obtains a Firebase ID token.
- Client sends the token in Authorization header. Backend verifies signature, issuer, audience, expiry and revocation policy using Firebase Admin SDK.
- Backend resolves firebase_uid to users.firebase_uid, loads active account state, roles and permissions, then evaluates route and record-level scope.
- Unknown Firebase identity is not automatically granted an application role. Account provisioning/invitation must be performed through an authorized workflow.
- On disabled or revoked user, reject protected API calls even if the client still holds a token.
- Client sign-in, password recovery and OTP flows are handled by Firebase Authentication. The ERP API does not accept passwords or issue a separate teacher-only login token.

### 2.2. Role model

| Role | Typical API scope (always subject to record-level checks) |
| --- | --- |
| Super Admin | School-wide configuration, user/role administration, all modules. |
| Admission Staff | Admission applications, document review, admission decisions and conversion permissions. |
| Accountant | Fee structures, student fee assignment, payments, refunds, reconciliation and receipts. |
| Academic Coordinator | Academic years, class/section setup, exams, grading, report publication, timetable and calendar. |
| Teacher | Assigned classes/subjects, attendance, marks entry, timetable view, homework and announcements within scope. |
| Principal | School-wide read/review and explicitly approved publication/approval actions. |
| Guardian / Parent | Only linked students; view fees, payments, attendance, homework, timetable, announcements and published report cards. |
| Other Staff | Self-service leave and staff attendance only by default; additional module access requires explicit permission assignment. |

The guardian role is derived through the authenticated user → guardians → student_guardians relationship. A user must never supply an arbitrary student ID and gain access merely because the ID exists.

For the V1 demo seed assignments, use the role-permission matrix in [API_AUTHORIZATION_MATRIX.md](API_AUTHORIZATION_MATRIX.md). The matrix is part of this API contract. Effective route permissions are the union of active role grants; record and field scopes remain mandatory.

## 3. Common request and response conventions

### 3.1. Success envelope
{
  "data": { },
  "meta": {
    "requestId": "uuid",
    "timestamp": "2026-12-01T12:00:00Z"
  }
}

### 3.2. Paginated collection
{
  "data": [ ],
  "meta": {
    "requestId": "uuid",
    "timestamp": "2026-12-01T12:00:00Z",
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "totalItems": 125,
      "totalPages": 7
    }
  }
}
Default pageSize is 20; maximum is 100. V1 uses offset pagination with page and pageSize query parameters. Sort fields must be allow-listed per endpoint. Filters must be explicit; never accept arbitrary SQL field names or Prisma query fragments from clients. Reconsider cursor pagination only if measured feed volume or query performance warrants a contract change.

### 3.3. Error envelope
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "One or more fields are invalid.",
    "details": [
      { "field": "dueDate", "issue": "must be a valid date" }
    ],
    "requestId": "uuid"
  }
}

| HTTP status | Use |
| --- | --- |
| 400 | Malformed JSON, invalid query syntax or invalid request shape. |
| 401 | Missing, invalid, expired or revoked authentication token. |
| 403 | Authenticated but lacks permission or record-level access. |
| 404 | Resource absent or intentionally concealed due to access policy. |
| 409 | State conflict, duplicate business key, optimistic concurrency conflict or idempotency conflict. |
| 422 | Well-formed request violates business validation or a permitted state transition. |
| 429 | Rate limit exceeded; include Retry-After where possible. |
| 500 | Unexpected internal error; return requestId, never stack traces. |
| 502/503 | External provider or dependent service unavailable. |

### 3.4. Validation rules
- Reject unknown fields on write DTOs unless the DTO explicitly allows extension metadata.
- Trim and normalize user-entered strings; apply length, format and enum validation on the server.
- Validate UUIDs, date ranges, amount boundaries, file size/type and cross-resource ownership.
- Use decimal-safe calculations; API amounts are integer paise.
- Use explicit PATCH semantics: omitted means unchanged; null means clear only for nullable fields.
- Do not accept client-supplied status changes for protected state machines. Use action endpoints such as /approve, /publish, /convert, /refund.

### 3.5. Scalar, naming and enum conventions
- JSON property names use `camelCase`; database naming remains the DDD's `snake_case` convention.
- Path parameters and resource `id` fields use UUID strings unless a route explicitly names a business identifier. Business identifiers (for example, `applicationNumber`, `studentNumber` or `paymentNumber`) are separate read-only fields and are never authorization credentials.
- `DateOnly` values use `YYYY-MM-DD` and represent a school-calendar date without a timezone. `Timestamp` values use RFC 3339 UTC timestamps ending in `Z`. School-local interpretation uses the configured school timezone; the server stores instants in UTC.
- Monetary request/response fields use integer minor units: `amountPaise`, `discountPaise`, `allocatedAmountPaise`, and similar fields. Currency uses a three-letter ISO 4217 `currencyCode` (INR by default). Never send or calculate authoritative money as a floating-point rupee value.
- Status/state values use the exact canonical persisted DDD code (the DDD status examples use uppercase `SCREAMING_SNAKE_CASE`); clients may map them to localized labels or display casing. Do not create a second API-only status vocabulary. Role and permission codes retain their lowercase code format. List the allowed values for each resource in its schema and align them with DDD constraints.
- A response field is nullable only when its schema says so. In PATCH requests, omitted fields are unchanged; explicit `null` clears a field only when that field is nullable and clearable.

## 4. Endpoint catalogue
The catalogue below is the proposed V1 route surface. “Permission” refers to a named backend permission checked in addition to role and record scope. Permission codes should be seeded in the roles/permissions tables and mapped through role_permissions.

### 4.1. Session, profile and access

| Method + path | Purpose | Permission / scope |
| --- | --- | --- |
| GET /me | Current profile, assigned roles and effective permission summary | Authenticated |
| GET /me/children | Guardian linked students | Guardian; own links only |
| GET /users | List users with filters | users.read |
| POST /users/invitations | Invite/provision a staff or guardian account | users.manage |
| GET /users/{userId} | User detail | users.read |
| PATCH /users/{userId}/status | Enable/disable account | users.manage |
| GET /roles | List roles | roles.read |
| GET /permissions | List permission catalogue | roles.read |
| PUT /roles/{roleId}/permissions | Replace role permission mapping | roles.manage |

### 4.2. Academic structure and staff

| Method + path | Purpose | Permission / scope |
| --- | --- | --- |
| GET /academic-years | List academic years | academic.read |
| POST /academic-years | Create academic year | academic.manage |
| PATCH /academic-years/{id} | Update dates/status subject to lock rules | academic.manage |
| GET /classes | List classes | academic.read |
| POST /classes | Create class | academic.manage |
| GET /sections | List sections | academic.read |
| POST /sections | Create section | academic.manage |
| GET /class-sections | List year/class/section combinations | academic.read |
| POST /class-sections | Create class-section for an academic year | academic.manage |
| GET /subjects | List subjects | academic.read |
| POST /subjects | Create subject | academic.manage |
| POST /class-subjects | Map subject to class and year | academic.manage |
| GET /staff | List staff | staff.read |
| POST /staff | Create staff record | staff.manage |
| GET /teaching-assignments | List assignments | teaching.read |
| POST /teaching-assignments | Assign staff to class/subject | teaching.manage |
| GET /staff-leave-requests | List own or authorized staff leave requests | staff-leave.read |
| POST /staff-leave-requests | Submit a leave request for the authenticated staff member | staff-leave.request |
| GET /staff-leave-requests/{id} | Read leave request and decision history | staff-leave.read; requester or authorized staff |
| POST /staff-leave-requests/{id}/approve | Approve leave and reflect it in attendance | staff-leave.approve |
| POST /staff-leave-requests/{id}/reject | Reject leave with reason | staff-leave.approve |

Leave entitlement/balance calculation is excluded from V1. The demo uses `CASUAL`, `SICK`, `EARNED` and `UNPAID` leave types, full-day requests, and Principal approval (Super Admin may override). Approved weekdays in the configured school calendar are recorded as staff attendance `LEAVE`; partial-day leave and balances are not supported.

### 4.3. Admissions

| Method + path | Purpose | Permission / scope |
| --- | --- | --- |
| GET /public/admission-options | Current academic year and eligible class choices | Public read-only configuration |
| POST /public/admission-applications | Submit an online application | Public; five submissions per IP per hour in the demo |
| POST /admission-applications | Create an offline application for a walk-in applicant | admissions.create |
| GET /admission-applications | Search/filter applications | admissions.read |
| GET /admission-applications/summary | Count applications grouped by status without applicant fields | admissions.read |
| GET /admission-applications/{id} | Application detail and status | admissions.read |
| POST /admission-applications/{id}/review | Start staff review | admissions.review |
| POST /admission-applications/{id}/request-correction | Request correction | admissions.review |
| POST /admission-applications/{id}/approve | Approve application | admissions.approve |
| POST /admission-applications/{id}/reject | Reject application with reason | admissions.decide |
| POST /admission-applications/{id}/waitlist | Move to waitlist | admissions.decide |
| GET /admission-capacity | Read capacity, occupied seats and availability by academic year/class/section | admissions.capacity.read |

The first implemented slice is specified in [`openapi/admissions.v1.yaml`](openapi/admissions.v1.yaml). It includes intake, search/detail, status summary, and review decisions only. Public online submission is limited to five attempts per IP per hour by a single-process limiter for local/demo use. Draft resume, public status lookup, document upload/review, payment, capacity, and conversion are not implemented by that slice and must not be enabled in the real-service UI until their contracts and dependencies are completed. Production needs a shared rate-limit store and the approved public verification/abuse policy.

Capacity is an advisory count derived from configured `class_sections.capacity` and active annual enrollments. The demo does not reserve seats for approved-but-not-enrolled applications and does not automatically approve, reject or waitlist an application; Admission Staff use the manual waitlist action.

Offline admissions use the same application resource and lifecycle. Admission Staff create the record on behalf of the applicant and set `application_mode` to `OFFLINE`; online applications use `ONLINE`. Do not create a second admission business process.

Demo public intake is limited to application submission. The public client receives an application number and confirmation only; public status lookup and draft resume are disabled until an authenticated applicant-ownership flow is implemented. Apply the Section 10 per-IP submission limit. Use synthetic applicant data only.

### 4.4. Students, guardians and enrollment

| Method + path | Purpose | Permission / scope |
| --- | --- | --- |
| GET /students | Search students | students.read |
| POST /students | Create student only through approved conversion/import workflows; direct route restricted | students.create |
| GET /students/{id} | Student profile | students.read; guardian linked-student scope |
| PATCH /students/{id} | Update permitted profile fields | students.update |
| GET /students/{id}/guardians | List linked guardians | guardians.read |
| POST /students/{id}/guardians | Link guardian | guardians.manage |
| PATCH /students/{id}/guardians/{guardianId} | Update relationship/primary flags | guardians.manage |
| GET /students/{id}/enrollments | Enrollment history | enrollments.read |
| POST /students/{id}/enrollments | Create annual enrollment | enrollments.manage |
| POST /enrollments/{id}/placements | Transfer/change section placement | enrollments.transfer |
| GET /enrollments/{id}/placements | Placement history | enrollments.read |
| POST /students/{id}/profile-change-requests | Submit a parent-requested profile change | Guardian linked-student scope; profile-changes.request |
| GET /students/{id}/profile-change-requests | Read request/decision history | profile-changes.read; guardian own requests or authorized staff |
| POST /profile-change-requests/{id}/approve | Approve and apply allow-listed changes | profile-changes.review |
| POST /profile-change-requests/{id}/reject | Reject with reason; leave profile unchanged | profile-changes.review |
| GET /students/{id}/lifecycle-events | Read promotion, retention, withdrawal and transfer-out history | students.read; guardian/staff record scope |
| POST /students/{id}/progressions | Promote or retain one student into a new academic-year enrollment | enrollments.manage; idempotent by source enrollment |
| POST /student-progressions/bulk | Promote/retain selected students with per-student outcomes | enrollments.manage; retry-safe per source enrollment |
| POST /students/{id}/withdrawals | Record withdrawal/transfer-out effective date and reason | students.withdraw |

Guardians cannot update protected student fields through `PATCH /students/{id}`. They submit a request; authorized staff approve or reject it. Promotion/retention creates a new annual enrollment and lifecycle event. A repeated request for the same source enrollment returns its existing outcome or a conflict if its payload differs. Withdrawal preserves prior academic and financial records. A section transfer remains a placement-history operation.

Enforce one student_enrollments row per student and academic year. A section transfer creates a new student_enrollment_placements row; it does not create another enrollment.

### 4.5. Fees, payments and refunds

| Method + path | Purpose | Permission / scope |
| --- | --- | --- |
| GET /fee-structures | List fee structures | fees.read |
| POST /fee-structures | Create fee structure version | fees.manage |
| GET /fee-structures/{id} | Fee structure details | fees.read |
| POST /fee-structures/{id}/components | Add fee component | fees.manage |
| POST /fee-structures/{id}/installment-plans | Configure installment plan | fees.manage |
| POST /student-fees/assignments | Assign fee snapshot to selected enrollments | fees.assign |
| GET /students/{id}/fees | Student fee and installment summary | fees.read; guardian linked-student scope |
| GET /student-fees/{id} | Fee details | fees.read; record scope |
| POST /payments/intents | Create student fee payment intent | payments.create; payer/guardian scope |
| GET /payments/{id} | Payment status and allocations | payments.read; payer/guardian scope |
| GET /payments/{id}/receipt | Get receipt metadata/download | payments.read; record scope |
| POST /payments/{id}/refund-requests | Request refund | refunds.request |
| POST /payments/{id}/refunds/approve | Approve refund | refunds.approve |
| GET /reconciliations | List reconciliation batches | payments.reconcile |
| POST /reconciliations | Create reconciliation batch | payments.reconcile |
| GET /reconciliations/{id} | Reconciliation detail and exceptions | payments.reconcile |

### 4.6. Payment provider webhook

| Method + path | Purpose | Security |
| --- | --- | --- |
| POST /webhooks/razorpay | Receive payment provider event | No Firebase token; verify Razorpay signature against raw request body; persist unique provider event ID; rate-limit and acknowledge safely. |

Webhook processing must be asynchronous or otherwise bounded. A valid duplicate event is acknowledged without repeating side effects. Browser redirect/checkout success is not proof of payment. Payment capture is confirmed only through a verified webhook or provider reconciliation.

### 4.7. Attendance

| Method + path | Purpose | Permission / scope |
| --- | --- | --- |
| GET /class-sections/{id}/attendance | Roster attendance for date/session | attendance.read; assigned teacher or admin |
| POST /class-sections/{id}/attendance/bulk | Submit attendance for roster | attendance.mark; assigned teacher |
| GET /students/{id}/attendance | Student attendance history | attendance.read; linked guardian or staff scope |
| POST /student-attendance/{id}/corrections | Request attendance correction | attendance.correct.request |
| POST /attendance-corrections/{id}/approve | Approve correction | attendance.correct.approve |
| POST /attendance-corrections/{id}/reject | Reject correction with reason | attendance.correct.approve |
| GET /staff-attendance | Staff attendance | staff-attendance.read |
| POST /staff-attendance/bulk | Record staff attendance | staff-attendance.manage |
| POST /staff-attendance/{id}/corrections | Request staff attendance correction | staff-attendance.correct |

### 4.8. Examinations and report cards

| Method + path | Purpose | Permission / scope |
| --- | --- | --- |
| GET /exams | List exams | exams.read |
| POST /exams | Create exam | exams.manage |
| POST /exams/{id}/classes | Map classes and grading scales | exams.manage |
| POST /exam-classes/{id}/subjects | Map subjects | exams.manage |
| GET /exam-subjects/{id}/results | Get marks roster | marks.read; assigned teacher/coordinator |
| PUT /exam-subjects/{id}/results/bulk | Save marks for students | marks.write; assigned teacher |
| POST /exam-subjects/{id}/submit | Submit marks for review | marks.submit |
| POST /exams/{id}/publish | Publish exam/report cards | reports.publish |
| GET /students/{id}/report-cards | List published report card versions | reports.read; guardian linked-student scope |
| GET /report-cards/{id} | Published report card | reports.read; record scope |
| GET /report-cards/{id}/snapshots/{version} | Read immutable snapshot | reports.read; record scope |

### 4.9. Timetable and homework

| Method + path | Purpose | Permission / scope |
| --- | --- | --- |
| GET /timetables | List timetable versions | timetable.read |
| POST /timetables | Create draft version | timetable.manage |
| PUT /timetables/{id}/assignments | Replace/update draft assignments | timetable.manage |
| POST /timetables/{id}/validate | Run conflict validation | timetable.manage |
| POST /timetables/{id}/publish | Publish validated version | timetable.publish |
| POST /timetable-assignments/{id}/substitutions | Record dated substitution | timetable.substitute |
| GET /class-sections/{id}/timetable | Published timetable for class section | timetable.read; guardian/teacher scope |
| GET /me/timetable | Current teacher timetable | Authenticated teacher |
| GET /homework | List homework for authorized class/student | homework.read |
| POST /homework | Create homework | homework.create; assigned teacher |
| GET /homework/{id} | Homework details | homework.read; class/student scope |
| PATCH /homework/{id} | Edit draft homework | homework.update; creator or coordinator |
| POST /homework/{id}/attachments | Create attachment upload session | homework.create |
| POST /homework/{id}/publish | Publish homework | homework.publish |
| GET /students/{id}/homework | Parent view of child homework | Guardian linked-student scope |

V1 intentionally excludes homework submission endpoints. Parent and student clients can view published homework and authorized attachments only.

### 4.10. Announcements, notifications and calendar

| Method + path | Purpose | Permission / scope |
| --- | --- | --- |
| GET /announcements | List announcements visible to caller | announcements.read |
| POST /announcements | Create announcement and audience | announcements.create |
| GET /announcements/{id} | Announcement detail | announcements.read |
| POST /announcements/{id}/publish | Publish and trigger recipient resolution | announcements.publish |
| GET /notifications | List current user notifications | Authenticated; own notifications only |
| POST /notifications/{id}/read | Mark notification read | Authenticated; own notification only |
| POST /device-tokens | Register/update push token | Authenticated; own user only |
| DELETE /device-tokens/{id} | Deactivate push token | Authenticated; own user only |
| GET /calendar/events | List authorized calendar events | calendar.read |
| POST /calendar/events | Create calendar event | calendar.manage |
| PATCH /calendar/events/{id} | Update event | calendar.manage |

### 4.11. Files and imports

| Method + path | Purpose | Permission / scope |
| --- | --- | --- |
| POST /files/upload-sessions | Create file metadata and signed upload URL | files.upload; parent-resource authorization |
| POST /files/{id}/complete | Verify uploaded object and scan result | files.upload; uploader or service worker |
| GET /files/{id}/download-url | Authorize and issue short-lived signed URL | files.read; parent-resource authorization |
| GET /files/{id} | Read metadata/status | files.read; parent-resource authorization |
| POST /imports | Create import job from uploaded file | imports.create |
| GET /imports/{id} | Import status and summary | imports.read |
| GET /imports/{id}/rows | Row-level outcomes/errors | imports.read |
| POST /imports/{id}/retry | Retry eligible failed rows | imports.retry |

### 4.12. Dashboard, reports and exports

| Method + path | Purpose | Permission / scope |
| --- | --- | --- |
| GET /dashboard/summary | Role-scoped summary cards and dashboard totals | dashboard.read; financial fields additionally require finance scope |
| GET /dashboard/trends | Monthly fee collection, class strength, attendance and admission-status series | dashboard.read; financial series additionally require finance scope |
| GET /reports/fees/collection | Fee collections by date/class/section/year | reports.fees.read |
| GET /reports/fees/outstanding | Outstanding dues by date/class/section/year | reports.fees.read |
| GET /reports/students | Student list by class/section/year | reports.students.read |
| GET /reports/attendance | Student attendance report by date/class/section/year | reports.attendance.read |
| GET /reports/admissions | Admission and enrollment report | reports.admissions.read |
| GET /reports/examination-results | Published results/report-card report | reports.exams.read |
| GET /reports/staff-attendance | Staff attendance report (P1) | reports.staff-attendance.read |
| GET /reports/student-progressions | Promotion/retention report (P1) | reports.students.read |
| GET /reports/staff-directory | Staff directory report (P1) | reports.staff.read |
| POST /exports | Create a PDF or Excel export for an authorized report | exports.create; report-specific scope |
| GET /exports | List export jobs created by caller or visible to authorized administrators | exports.read |
| GET /exports/{id} | Read export status and summary | exports.read; requester or authorized administrator |
| GET /exports/{id}/download-url | Issue short-lived download URL for completed export | exports.read; requester or authorized administrator |

The dashboard summary covers total students, teachers/staff, new admission enquiries, monthly fee collection, pending fees and today's attendance percentage, subject to role-based visibility. “Today” and month boundaries use `Asia/Kolkata`; the active academic year is the default school-year filter. Trend series cover the trailing 12 completed calendar months. Report filters are explicit and allow-listed per report. Exports are asynchronous, stored as private files, and audited when they contain sensitive data. V1 formats are PDF and Excel (`.xlsx`) using the standard demo layout (school name/logo, report title and date range, filters, totals, tabular results, generated timestamp).

## 5. Request/response contract examples

### 5.1. Create student fee payment intent
```http
POST /api/v1/payments/intents
Authorization: Bearer <Firebase ID token>
Idempotency-Key: 8d2...unique-client-key

{
  "studentFeeInstallmentIds": ["uuid-installment-1", "uuid-installment-2"],
  "amountPaise": 250000,
  "currencyCode": "INR"
}
```

**201 Created**

```json
{
  "data": {
    "paymentId": "uuid-payment",
    "status": "CREATED",
    "amountPaise": 250000,
    "currencyCode": "INR",
    "provider": "razorpay",
    "providerOrderId": "order_xxx",
    "checkout": { "keyId": "public_key", "orderId": "order_xxx" }
  },
  "meta": { "requestId": "uuid", "timestamp": "2026-12-01T12:00:00Z" }
}
```

The server must derive payer identity from the token, verify each installment belongs to a student linked to the guardian (or caller has an authorized finance role), recompute payable/outstanding amount, and reject client amount tampering. The example amount is illustrative; it is not authority for the server calculation.

### 5.2. Bulk attendance submission
```http
POST /api/v1/class-sections/{classSectionId}/attendance/bulk

{
  "attendanceDate": "2026-12-01",
  "session": "FULL_DAY",
  "records": [
    { "studentEnrollmentId": "uuid-1", "status": "PRESENT" },
    { "studentEnrollmentId": "uuid-2", "status": "ABSENT", "remarks": "Not present" }
  ]
}
```

**200 OK**

```json
{
  "data": {
    "created": 2,
    "updated": 0,
    "rejected": []
  },
  "meta": { "requestId": "uuid", "timestamp": "2026-12-01T12:00:00Z" }
}
```

Bulk writes should be atomic by default for a single class/date/session. If partial acceptance is desired, define it explicitly and return a per-row outcome; do not silently drop invalid rows.

### 5.3. Admission conversion
```http
POST /api/v1/admission-applications/{applicationId}/convert

{
  "academicYearId": "uuid",
  "classSectionId": "uuid"
}
```

**200 OK** — first conversion or idempotent replay

```json
{
  "data": {
    "applicationId": "uuid",
    "studentId": "uuid",
    "studentNumber": "STU-2026-00123",
    "enrollmentId": "uuid",
    "conversionStatus": "COMPLETED"
  },
  "meta": { "requestId": "uuid", "timestamp": "2026-12-01T12:00:00Z" }
}
```

The conversion operation locks the application row and is idempotent. Repeated calls return the existing converted student rather than creating another student/enrollment.

### 5.4. File upload session
```http
POST /api/v1/files/upload-sessions

{
  "fileName": "birth-certificate.pdf",
  "contentType": "application/pdf",
  "sizeBytes": 482001,
  "purpose": "ADMISSION_DOCUMENT",
  "parentResource": { "type": "ADMISSION_APPLICATION", "id": "uuid" }
}
```

**201 Created**

```json
{
  "data": {
    "fileId": "uuid",
    "uploadUrl": "https://storage-signed-url...",
    "expiresAt": "2026-12-01T12:10:00Z",
    "requiredHeaders": { "Content-Type": "application/pdf" }
  },
  "meta": { "requestId": "uuid", "timestamp": "2026-12-01T12:00:00Z" }
}
```

The signed URL is a temporary bearer capability. Do not log it. After upload, client calls /files/{id}/complete; the backend verifies object existence, size, type and scan state before making the file available.

### 5.5. Standard error example

**409 Conflict**

```json
{
  "error": {
    "code": "APPLICATION_ALREADY_CONVERTED",
    "message": "This application has already been converted.",
    "details": [{ "field": "applicationId", "issue": "conversion already completed" }],
    "requestId": "uuid"
  }
}
```

### 5.6. Current user and authorization summary

```http
GET /api/v1/me
Authorization: Bearer <Firebase ID token>
```

**200 OK**

```json
{
  "data": {
    "userId": "uuid-user",
    "displayName": "Asha Rao",
    "email": "asha.rao@example.test",
    "phone": null,
    "roles": ["teacher"],
    "permissions": ["attendance.read", "attendance.mark", "homework.read"]
  },
  "meta": { "requestId": "uuid", "timestamp": "2026-12-01T12:00:00Z" }
}
```

The backend derives this response from the verified Firebase UID and active ERP account. Do not include the Firebase UID or ID token in the response. `permissions` is the union of the route permissions assigned through the caller's active roles; it does not replace record- or field-level checks. Multiple assigned roles may appear in `roles`. Record and field scopes are evaluated independently for every request, and access is denied when no assigned role grants the required permission.

## 6. State transitions and action APIs

| Resource | Allowed transitions (illustrative baseline) | API action |
| --- | --- | --- |
| Admission application | DRAFT → SUBMITTED → UNDER_REVIEW → CORRECTION_REQUIRED; UNDER_REVIEW → APPROVED / REJECTED / WAITLISTED; later payment/conversion work may transition APPROVED → CONVERTED after required payment verification | /review, /request-correction, /approve, /reject, /waitlist |
| Payment | CREATED → PENDING → CAPTURED / FAILED; CAPTURED → PARTIALLY_REFUNDED / REFUNDED subject to amount | Provider webhook and refund actions; clients cannot set status |
| Attendance correction | REQUESTED → APPROVED / REJECTED | /approve, /reject |
| Timetable | DRAFT → VALIDATED → PUBLISHED; published version is not edited in place | /validate, /publish; create a new version for changes |
| Homework | DRAFT → PUBLISHED → ARCHIVED (if lifecycle is adopted) | /publish; parent is read-only |
| Report card | DRAFT/IN_REVIEW → PUBLISHED; published snapshot immutable; correction creates new version | /publish; create new snapshot version |
| Profile change request | PENDING → APPROVED / REJECTED | /approve or /reject; approval applies allow-listed fields atomically |
| Staff leave request | PENDING → APPROVED / REJECTED / CANCELLED | /approve or /reject; approved leave is reflected in attendance |
| Student lifecycle | Enrollment transition recorded as PROMOTED, RETAINED, WITHDRAWN or TRANSFERRED_OUT | Progression/withdrawal action endpoints; clients cannot patch lifecycle state |

Final enum values must match the DDD status catalogue. This table expresses transition intent; do not add states in code without aligning SDD and DDD.

## 7. Payment integration contract
- Create payment intent on the server. Server calculates eligible amount and creates Razorpay order.
- Demo environment uses Razorpay Test Mode only. The admission fee is a configurable demo value of INR 25,000 (`2500000` paise); it is not a production fee decision and no live charge is permitted.
- Student-fee payments may be partial, but the server rejects an amount above the selected installments' outstanding balance. No excess-credit balance is created in the demo. Allocate captured student-fee payments FIFO against oldest outstanding installments.
- Refund requests may be submitted by the payer or Accountant. Principal approval is required for every refund; Super Admin may approve as an audited override. Refund total cannot exceed eligible captured funds. Gateway charges are not passed to parents in the demo.
- Return only the public checkout key and order identifier required by the client. Never return provider secret credentials.
- Webhook endpoint verifies signature using the exact raw request body and configured secret from Secret Manager.
- Persist provider event identity in payment_webhook_events under a unique provider/event key before applying effects.
- Update payment_transactions and payments in a database transaction; use idempotent processing and safe retries.
- Allocate captured student-fee payments FIFO against oldest outstanding student_fee_installments under row locks.
- Admission application payments are not allocated to student fee installments.
- Refunds require authorized approval and must not exceed eligible captured amount after prior refunds.
- Provide reconciliation endpoints and operational exception handling for delayed, missing or mismatched provider events.

## 8. File service contract and security
- GCS bucket is private; no public object ACLs.
- Persist file_metadata and storage_object_key. Do not persist a permanent signed URL.
- Demo allow-list is PDF, JPEG and PNG, maximum 10 MiB per file; validate extension, detected MIME type and actual object metadata.
- Use signed upload URLs expiring after 10 minutes and download URLs expiring after 5 minutes. Re-authorize every download request against the parent record.
- Quarantine files and scan with ClamAV before making them available. Fail closed: if scanning is unavailable or returns an unknown result, keep the file quarantined. Allowed file states are `PENDING`, `AVAILABLE`, `QUARANTINED` and `REJECTED`.
- Demo files and exports are synthetic only. Delete unassociated uploads after 24 hours, completed exports after 7 days, and clear the demo environment's files/data within 30 days after the demo ends.
- Do not include signed URLs, tokens or sensitive document contents in application logs.

## 9. Notifications and background processing
- Announcement publish resolves recipients server-side from announcement_class_sections and announcement_users.
- Create in-app notifications for intended recipients; create notification_deliveries per channel attempt.
- Push delivery references device_tokens. SMS/email delivery does not require a device token.
- Demo push uses Expo Push with test devices only. SMS and email use a mock delivery adapter that records a `SIMULATED` outcome without contacting a recipient. WhatsApp is disabled.
- Store the rendered title/body on each notification. Use `notification_templates` by template code/channel/version during rendering; the demo does not add a `notifications.template_id` foreign key.
- Provider calls run in background workers with bounded retries, exponential backoff and terminal failure status.
- API publish response should return accepted/queued status, not claim that all devices received the notification.
- Use a transactional outbox or equivalent reliable handoff for database state changes that trigger external side effects.

## 10. Rate limiting, abuse prevention and observability
- Demo API is restricted to invited testers and synthetic data. Apply an in-process NestJS throttler (no Redis) with the demo deployment capped at one API instance: 120 requests/minute per authenticated user, 5 public application submissions/hour per IP, 10 upload sessions/hour per user, and 5 export jobs/hour per user. Firebase Auth applies its own OTP/login limits.
- Limit provider webhook ingress to 60 requests/minute per source IP; verify the signature before processing. Retries and duplicates are handled idempotently.
- Enforce request body size and upload size limits; reject unsupported content types.
- Log requestId, actor user ID, route, status, latency and module; redact authorization headers, signed URLs, payment secrets and sensitive student fields.
- Propagate requestId through background jobs and provider calls where possible.
- Expose health endpoints: GET /health/live (process liveness) and GET /health/ready (DB and critical dependencies readiness); do not expose secrets or detailed infrastructure state publicly.
- Monitor 4xx/5xx rates, latency percentiles, webhook lag, payment reconciliation exceptions, queue retries, file scan failures and database pool saturation.

## 11. Concurrency, idempotency and consistency

| Operation | Required protection |
| --- | --- |
| Payment intent create | Idempotency-Key scoped to payer and operation; duplicate key with same payload returns prior result; different payload returns 409. |
| Razorpay webhook | Unique provider event ID; verify signature; transactionally record event and processing state; safe duplicate acknowledgement. |
| Admission conversion | Lock admission application row; unique converted_student_id/admission_application_id constraints; return existing conversion on replay. |
| Attendance bulk upsert | Unique enrollment/date/session key; transaction for class/date/session; prevent writes outside teacher assignment scope. |
| FIFO allocation | Row-lock eligible installments ordered by due date; enforce allocation totals and installment outstanding balance. |
| Report-card publication | Immutable report_card_snapshots; version increments; optimistic concurrency for publication if multiple reviewers. |
| Timetable publication | Publish validated version; create new version for subsequent changes; prevent overlapping active assignments. |
| Import processing | Idempotent import job/row processing; preserve row outcomes and prevent duplicate business records. |

## 12. API security and privacy requirements
- Use TLS for all environments except isolated local development.
- Verify Firebase ID tokens server-side; do not trust role claims supplied by client unless signed and explicitly maintained.
- Enforce least privilege and record-level authorization for every student, guardian, staff and class-section resource.
- Use DTO allow-lists to prevent mass assignment of status, IDs, ownership, fee amounts and approval fields.
- Apply audit logging for admission decisions, fee changes, payment/refund actions, attendance corrections, marks, report publication, role changes and student data exports.
- Minimize student personal data in responses; avoid returning unnecessary guardian contacts or document metadata.
- Do not return raw database errors, SQL, stack traces, provider payloads or secrets.

## 13. Testing and acceptance criteria

| Test category | Minimum acceptance tests |
| --- | --- |
| Contract tests | Every endpoint validates required/optional fields, status codes and response envelope. |
| Authorization | Each role allowed/denied for route and record scope; parent cannot access unrelated student IDs. |
| Admission | Offline and online share lifecycle; correction/rejection/waitlist paths; conversion idempotency; payment gate. |
| Payments | Tampered amount rejected; invalid signature rejected; duplicate webhook no duplicate allocation; concurrent FIFO allocations do not over-allocate; refunds capped. |
| Enrollment | One enrollment per student/year; section transfer writes placement history, not new enrollment; promotion creates a lifecycle event. |
| Profile changes | Guardian cannot patch protected fields; approval applies the request atomically; rejection leaves profile unchanged. |
| Staff leave | Request/decision history preserved; authorized approval reflects leave in attendance. |
| Reports/exports | Role-scope and filters enforced; private export download reauthorized and sensitive exports audited. |
| Attendance | Teacher scope enforced; unique enrollment/date/session; correction approval/rejection history preserved. |
| Exams | Marks range validation; only assigned teacher edits; published snapshot immutable; correction creates new version. |
| Files | Unauthorized upload/download denied; expired signed URL fails; quarantined file not downloadable. |
| Notifications | Recipient resolution correct; per-channel status tracked; retries do not create duplicate notifications. |
| Performance | Pagination and indexes tested with realistic volumes; bulk attendance/marks endpoints tested under expected concurrency. |

## 14. Implementation sequence

| Phase | API implementation order | Exit gate |
| --- | --- | --- |
| Foundation | Health, request context, Firebase token guard, user/role/permission resolution, common error handling, audit interceptor | Authentication and authorization integration tests pass. |
| Academic + admissions | Academic structure, staff, applications, documents, review, payment intent, conversion, student and guardian linking | Admission end-to-end workflow passes including failure/replay. |
| Fees + payments | Fee setup, student fee snapshots, installments, payment intents, webhook, FIFO, receipts, refunds and reconciliation | Duplicate/concurrent webhook and FIFO tests pass. |
| Daily operations | Attendance/corrections, timetable/substitutions, homework, announcements/notifications, calendar | Role and record-level scope tests pass. |
| Exams + reporting | Exam setup, marks entry, publication, report-card snapshots, dashboards, reports and exports | Snapshot immutability, role-scoped reporting and export authorization pass. |
| Hardening | Imports, file scanning, rate limits, observability, load tests, backups/restore rehearsal | UAT sign-off and production readiness gates pass. |

## 15. Demo baseline decisions and production follow-up

The defaults below are approved for the single-school demonstration only. Use synthetic data and isolated DEV/UAT resources; these values do not represent school policy and must not be used for live student data or charges.

### 15.1. Demo defaults

| Area | Demo decision |
| --- | --- |
| Identity | Use a dedicated Firebase project. Parents authenticate with Firebase phone OTP using configured test numbers; staff use Firebase email/password; Super Admin requires MFA. The ERP API accepts only verified Firebase ID tokens. |
| Roles and permissions | Seed the roles and grants in `API_AUTHORIZATION_MATRIX.md`. Include `parent` and `staff`; `staff` has only own leave/attendance defaults. Multiple active roles grant the union of permissions, while record/field checks remain mandatory. Super Admin is the only role that manages role mappings; every role change is audited. |
| Demo data | Use synthetic names, addresses, records and documents only. Do not upload real student or guardian data. Clear demo records and files within 30 days after the demonstration ends. |
| Public admissions | Use the shared online/offline application lifecycle. Enable public submission only for invited demo testers, limit to 5 new submissions per IP per hour, and omit CAPTCHA in the private demo. Disable anonymous draft resume and status lookup; show only the application number and confirmation after submit. |
| Admission fee | Require an admission payment after approval for the online demo path; use configurable INR 25,000 (`2500000` paise) in Razorpay Test Mode. Offline applications use the same lifecycle and may be marked fee-exempt by Admission Staff with an audit reason. No live payment keys or charges. |
| Capacity | Do not reserve seats for approved-but-not-enrolled applications. Count active annual enrollments, show an advisory capacity warning, and use the manual waitlist action. Do not auto-approve, reject or waitlist. |
| Payment allocation/refunds | Permit partial student-fee payments up to outstanding balance; reject excess payment and do not create excess credit. Allocate captured funds FIFO. Accountant or payer may request refunds; Principal approves every refund, with audited Super Admin override. Refunds cannot exceed eligible captured funds; gateway fees are not passed to families. |
| Providers | Use Razorpay Test Mode, Expo Push test devices, and mock SMS/email delivery adapters that record `SIMULATED` outcomes without contacting recipients. WhatsApp is disabled. Firebase test phone numbers are used instead of sending real OTPs. |
| Notification templates | Render by `template_code`, `channel` and `version`; store the rendered title/body in each notification. Do not add `notifications.template_id`; keep `notification_templates` as a separate catalogue. |
| Attendance and leave | Use `FULL_DAY` by default. Student statuses: `PRESENT`, `ABSENT`, `LATE`; staff statuses: `PRESENT`, `ABSENT`, `HALF_DAY`, `LEAVE`. Support full-day `CASUAL`, `SICK`, `EARNED`, `UNPAID` leave only. Principal approves; approved working days become `LEAVE`; no leave balances or partial-day requests. |
| Exams and reports | Configure maximum marks per subject; demo default is 100. Use the sample percentage bands A1 (90–100), A2 (80–89.99), B1 (70–79.99), B2 (60–69.99), C1 (50–59.99), C2 (40–49.99), D (33–39.99), E (<33). Label these as sample demo grading, not official ICSE policy. Teachers submit; Academic Coordinator reviews, approves and publishes; no second approver. |
| Dashboard/report windows | Use `Asia/Kolkata`; default to the active academic year. “Today” and month boundaries use school local time. Trends show the trailing 12 completed calendar months. Use the standard PDF/XLSX demo layout defined in Section 4.12. |
| Files/exports | Allow PDF/JPEG/PNG up to 10 MiB; scan with ClamAV and fail closed. Upload URL expiry is 10 minutes; download URL expiry is 5 minutes. Delete unassociated uploads after 24 hours and exports after 7 days; delete all demo data/files within 30 days after the demo. |
| Rate limits | Restrict the demo API to invited testers. Use one Cloud Run API instance and in-process throttling: 120 authenticated requests/minute/user, 5 public application submissions/hour/IP, 10 upload sessions/hour/user, 5 export jobs/hour/user, and 60 webhook requests/minute/source IP. No Redis in demo. |
| Pagination/OpenAPI | Use offset pagination with `page` and `pageSize`. The Foundation OpenAPI 3.1 contract is `docs/openapi/foundation.v1.yaml`; extend it and generate client types per vertical slice before that slice is integrated. |
| Production readiness | Before live use, replace demo providers and limits, obtain school approval for policy values and retention, use distributed rate limiting, and complete security/legal review. |

### 15.2. Production follow-up

These items do not block the synthetic-data demo, but must be reviewed before real users, real records, or live payments:

- Select production SMS/email providers, consent language, sender identity, templates and delivery callbacks. WhatsApp remains out of V1/P2.
- Replace the demo admission fee, applicant-verification flow, public abuse controls and capacity policy with school-approved decisions. Keep public status lookup disabled until an authenticated or high-entropy applicant-ownership flow is specified.
- Obtain approval for the role-permission matrix and refund/approval separation; review the demo union rule and school-specific access requirements.
- Replace sample grading/report layouts with school-approved rules for each grade level, moderation, correction and publication.
- Confirm file allow-list/limits, scanning provider, expiry, legal retention and deletion rules; confirm application, audit, finance and minor-data retention.
- Confirm partial-payment, excess-credit, gateway-fee, refund threshold and settlement policies with the school/payment provider.
- Confirm leave types/approvers, attendance corrections/session policy, and whether approved admissions reserve capacity.
- Complete all request/response DTOs and exact resource enums in OpenAPI before implementing each endpoint; preserve API Design as the narrative source of truth.
- Evaluate Redis or another distributed limiter/cache for production traffic and document measured need, cost and failure behavior.

## 16. Traceability to SDD and DDD

| API domain | SDD workflow | DDD tables (principal) |
| --- | --- | --- |
| Identity and authorization | Authentication and authorization | users, guardians, student_guardians, roles, permissions, user_roles, role_permissions |
| Admissions | Unified admissions | admission_applications, application_documents, admission_application_payments, payments, payment_transactions, payment_webhook_events, students |
| Enrollment and lifecycle | Student enrollment, promotion, retention and withdrawal | students, student_enrollments, student_enrollment_placements, student_lifecycle_events, class_sections |
| Profile changes | Parent-submitted profile updates and staff decisions | student_profile_change_requests, students, audit_logs |
| Staff leave | Leave requests, decisions and attendance reflection | staff_leave_requests, staff_attendance, audit_logs |
| Fees/payments | Fee payment and reconciliation | fee_structures, fee_components, installment_plans, installment_plan_items, student_fees, student_fee_installments, payments, payment_transactions, payment_allocations, payment_refunds, payment_reconciliations, payment_reconciliation_items, payment_webhook_events |
| Attendance | Attendance | student_attendance, student_attendance_corrections, staff_attendance, staff_attendance_corrections |
| Exams/report cards | Examinations and report cards | exams, exam_classes, exam_subjects, student_exam_results, grading_scales, grading_scale_rules, report_cards, report_card_snapshots |
| Timetable/homework | Timetable, homework and announcements | timetables, timetable_periods, timetable_assignments, timetable_change_history, homework, homework_attachments |
| Announcements/notifications | Announcements and notification delivery | announcements, announcement_class_sections, announcement_users, notifications, notification_deliveries, device_tokens, notification_templates |
| Files/imports | Secure file lifecycle and migration | file_metadata, application_documents, student_documents, staff_documents, homework_attachments, report_card_snapshots, import_jobs, import_job_rows |
| Calendar | Calendar/event workflow | school_calendars, calendar_events, calendar_event_class_sections |
| Dashboard/reports/exports | Role-scoped reports and private export files | export_jobs, file_metadata, audit_logs and relevant domain tables |

## Appendix A — OpenAPI contract conventions
The endpoint catalogue is the normative route inventory for this version. `docs/openapi/foundation.v1.yaml` defines the first executable contract slice; extend the OpenAPI 3.1 document as vertical slices are prepared. Use these conventions:
- One operationId per method/path, stable and unique (e.g. createPaymentIntent, publishHomework).
- Reusable schemas for ErrorResponse, SuccessMeta, PaginationMeta, UUID, MoneyPaise, DateOnly and Timestamp.
- Reusable security scheme firebaseBearer for protected operations; webhook route explicitly has no Firebase bearer security and documents signature verification.
- Document every permission code, role scope, idempotency requirement, request DTO, response DTO, success status and error status.
- Mark sensitive fields as writeOnly or omit them from response schemas. Signed URLs should be response-only and short-lived.
- Generate TypeScript client types from the reviewed OpenAPI contract; do not maintain divergent hand-written client interfaces.

## Appendix B — Contract governance
- Any route, DTO, enum, status transition or authorization change must be reviewed against the SDD and DDD.
- Database schema changes require DDD revision and migration review before endpoint implementation.
- Breaking API changes require explicit versioning or a coordinated deprecation window.
- Keep example payloads synthetic; never use real student/guardian data in documentation, tests or screenshots.

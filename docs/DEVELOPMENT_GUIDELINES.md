# School Management ERP — Development Guidelines

- **Document version:** 1.0
- **Status:** Engineering working standard
- **Applies to:** Admin Web, Parent App, Teacher App, NestJS API, PostgreSQL database, integrations and deployment
**Architecture baseline:** SDD v1.3 · DDD v1.3 · API Design Document v1.4 · ER Diagrams v1.2

> **Purpose:** This document defines how the engineering team should plan, implement, review, test and release the School Management ERP. It is intended to be used by developers and AI coding assistants (including Codex) as a practical development rulebook.

---

## 1. Project context and non-negotiable architecture

### 1.1 Product scope

The initial product serves one ICSE school, one campus, Nursery through Class 10, with approximately 2,500 students. The first release contains three clients:

1. Admin web application.
2. Teacher mobile application.
3. Parent mobile application.

The initial implementation is single-school. Do not implement multi-tenant database isolation or tenant switching unless a separately approved architecture decision changes the scope. Keep school-specific configuration and branding separable where practical, but do not build speculative platform complexity.

### 1.2 Approved technology baseline

| Layer | Technology / decision |
|---|---|
| Admin web | React + Vite |
| Parent app | React Native + Expo |
| Teacher app | React Native + Expo |
| Backend | NestJS modular monolith |
| API | REST, versioned under `/api/v1` |
| Database | PostgreSQL on Google Cloud SQL |
| ORM | Prisma; parameterized SQL for justified complex queries |
| Authentication | Firebase Authentication |
| Authorization | Backend-enforced RBAC plus record- and field-level checks |
| Hosting | Firebase Hosting for admin web; Cloud Run for API |
| File storage | Private Google Cloud Storage |
| Payments | Razorpay online; approved offline payment workflow |
| Async processing | Cloud Tasks and Cloud Scheduler; use Cloud Run Jobs only when justified |
| CI/CD | GitHub Actions |
| Infrastructure | Terraform Community Edition |
| Observability | Cloud Logging, Cloud Monitoring and Sentry |
| Environments | DEV, UAT/DEMO, PROD |

Redis is excluded from the demo. A documented Redis evaluation for caching and API rate limiting is mandatory before production architecture is finalized.

### 1.3 Architecture principles

- Keep one NestJS deployment with clear business-module boundaries. Do not split modules into microservices without an approved architecture decision.
- PostgreSQL is the system of record.
- The backend is the trust boundary. Frontend checks improve UX but never replace backend authorization.
- Preserve financial, academic and attendance history. Prefer state transitions, correction records and versioned snapshots over destructive updates.
- Make retry-sensitive operations idempotent.
- Use transactions for multi-record business operations.
- Keep integrations behind module-owned adapters.
- Prefer simple, observable solutions over premature abstractions.

---

## 2. Source-of-truth documents and change control

The project has separate documents with separate responsibilities:

| Document | Authority |
|---|---|
| PRD / approved requirements | What the product must do and what is in scope |
| SDD v1.3 | System architecture, module boundaries, infrastructure, security principles, demo assumptions and end-to-end workflows |
| DDD v1.3 | Database entities, relationships, constraints, lifecycle and transaction rules |
| API Design v1.4 | HTTP routes, request/response contracts, validation and status codes |
| ER Diagrams v1.2 | Visual/logical relationship reference derived from the DDD |
| This document | Engineering practices for implementing and validating the above |

### 2.1 Precedence rules

1. Product behavior and scope come from the approved PRD and signed-off school decisions.
2. Architecture and cross-service behavior come from the SDD.
3. Persistent data structure and integrity come from the DDD.
4. API behavior comes from the API Design document.
5. ERD Markdown is a navigational aid; the DDD's detailed definitions take precedence.
6. This guideline does not silently override any of the above.

If two documents conflict, stop implementation of the affected behavior, record the conflict, propose a resolution, obtain approval, and update the relevant source document before coding.

### 2.2 Changes requiring explicit review

Raise a design change before implementing any of the following:

- New or changed database table, column, FK, unique constraint, index or delete behavior.
- New API route, changed payload, changed status code or breaking API behavior.
- New role, permission, record scope or field visibility rule.
- Changed payment, refund, admission conversion, attendance correction or report-card lifecycle.
- New external provider or change to authentication/payment/file-storage trust flow.
- New cloud service, deployment unit or environment.
- A change that alters parent/teacher/admin responsibilities or V1 scope.

Record significant decisions in an Architecture Decision Record (ADR) with: context, options, decision, consequences, owner and date.

---

## 3. Repository and code organization

Use a monorepo or clearly coordinated repositories, but keep the three frontend applications and API independently buildable and testable. If the current GitHub repository is already established, do not reorganize it casually; agree the structure first.

A recommended monorepo layout is:

```text
school-erp/
├── apps/
│   ├── admin-web/              # React + Vite
│   ├── parent-mobile/          # React Native + Expo
│   ├── teacher-mobile/         # React Native + Expo
│   └── api/                    # NestJS modular monolith
├── packages/
│   ├── api-contracts/          # Shared types/schemas generated from API contract
│   ├── design-tokens/          # Shared design tokens, if practical
│   └── shared-config/          # Shared lint/format/TypeScript configuration
├── infrastructure/
│   ├── terraform/
│   └── environments/
├── docs/
│   ├── PRD/
│   ├── SDD/
│   ├── DDD/
│   ├── API/
│   ├── ERD/
│   ├── ADR/
│   └── runbooks/
├── scripts/
├── .github/
│   └── workflows/
├── README.md
└── CONTRIBUTING.md
```

This is a target structure, not an instruction to move existing code immediately. Confirm the actual repository layout before adding directories.

### 3.1 Module boundaries

Backend modules should map to business domains, not individual database tables. Expected domains include:

- identity and access
- school structure and academics
- students and guardians
- admissions
- staff
- finance and payments
- attendance
- examinations and report cards
- timetable and homework
- communication and notifications
- files and imports
- calendar
- audit

Each module should own its business rules and persistence access. Cross-module interactions should use explicit service interfaces or well-defined application events rather than reaching into another module's repository.

### 3.2 Dependency direction

- Controllers depend on application services/use cases.
- Application services coordinate domain rules and repositories.
- Domain logic should not depend on HTTP, React, Firebase SDKs or cloud-provider SDKs.
- Infrastructure adapters implement repository/provider interfaces.
- Avoid circular module dependencies. If two modules need each other, identify the shared workflow owner or introduce a narrow interface/event.

---

## 4. Git workflow and pull requests

### 4.1 Branching

Use short-lived feature branches from the agreed integration branch. Branch names should describe the work:

```text
feature/admissions-application-list
feature/student-attendance-marking
fix/payment-webhook-idempotency
chore/api-eslint-config
docs/development-guidelines
```

Do not commit directly to protected integration or production branches unless the repository owner has explicitly approved an emergency procedure.

### 4.2 Commit messages

Use clear, scoped commit messages. Conventional Commits are recommended:

```text
feat(admissions): add application review workflow
fix(finance): prevent duplicate webhook processing
test(attendance): cover correction approval
docs(api): clarify pagination limits
chore(ci): add API typecheck job
```

A commit should represent one logical change. Avoid giant commits mixing UI, schema, infrastructure and unrelated formatting.

### 4.3 Pull request requirements

Every PR should include:

- What changed and why.
- Requirement/workflow being implemented.
- Screenshots or short recordings for UI changes.
- API contract changes, if any.
- Database migration details, if any.
- Authorization implications.
- Tests added and commands/results.
- Known limitations and follow-up work.
- Updated documentation where behavior or contracts changed.

PR checklist:

- [ ] Scope is focused and linked to a requirement or issue.
- [ ] No unrelated files or generated secrets are included.
- [ ] Lint, format, typecheck and relevant tests pass.
- [ ] API and database changes match their design documents.
- [ ] Authorization is enforced server-side.
- [ ] Loading, empty, error and success UI states are covered.
- [ ] Logs contain no sensitive personal or payment data.
- [ ] Migrations are safe and reviewed.
- [ ] No unresolved TODO that hides a required business rule.
- [ ] Reviewer approval obtained before merge.

---

## 5. General coding standards

### 5.1 Readability and maintainability

- Use TypeScript for frontend and backend application code.
- Enable strict TypeScript checks; avoid `any`. If unavoidable, isolate it and document why.
- Prefer small functions with explicit inputs and outputs.
- Use descriptive names. Avoid unexplained abbreviations.
- Keep business rules in domain/application services, not UI components or controllers.
- Avoid duplicated business logic across admin, parent and teacher clients.
- Do not create generic frameworks or abstractions for one-off use cases.
- Remove dead code and unused dependencies.
- Do not suppress compiler/linter errors without a documented reason.

### 5.2 Formatting and linting

- Use one repository-approved formatter and lint configuration.
- Run formatting and lint checks before pushing.
- Keep import ordering and naming conventions consistent.
- Avoid committing large formatting-only changes alongside functional changes.

### 5.3 Configuration

- Configuration must be environment-driven.
- Validate required environment variables at application startup.
- Never hard-code API URLs, secrets, provider keys, bucket names or environment-specific project IDs in source code.
- Provide a `.env.example` containing variable names and safe placeholders only.
- Do not commit `.env`, service-account JSON, Firebase private keys, payment secrets or production exports.

---

## 6. Frontend development guidelines

### 6.1 Shared principles across all clients

- Treat the API contract as the source for client-server types.
- Keep UI components focused on presentation and interaction.
- Keep API calls in a dedicated client/service layer, not scattered through components.
- Handle loading, empty, error, success and permission-denied states.
- Prevent duplicate submissions for payment, admission conversion and other sensitive actions.
- Display server validation errors next to the relevant fields where possible.
- Do not infer success from a button click; wait for the server response.
- Use accessible labels, readable contrast, keyboard support on web and suitable touch targets on mobile.
- Format dates in the school timezone (`Asia/Kolkata` initially); preserve date-only values without timezone shifting.
- Display money using integer-paise API values converted safely for presentation. Never calculate money using binary floating-point arithmetic where precision matters.

### 6.2 Admin web — React + Vite

- Build reusable layouts, navigation, forms, tables, filters, dialogs and status components.
- Use the agreed premium, light-first design system: Inter typography, restrained blue palette, neutral surfaces and consistent spacing.
- Use a collapsible sidebar and role-aware navigation.
- Design desktop-first, with usable tablet responsiveness.
- Tables should support appropriate search, filters, sorting and pagination. Keep advanced filters progressive rather than exposing every control by default.
- Use route guards for navigation UX, but enforce all access again in the API.
- Keep page-level permissions and field-level visibility aligned with backend permissions.
- Avoid loading entire student or transaction datasets into the browser; use server-side pagination and filtering.
- Use confirmation and clear consequences for irreversible or sensitive actions.

### 6.3 Parent mobile — React Native + Expo

- Optimize for simple, reassuring, child-centred use.
- Use bottom navigation with a small number of primary destinations.
- Make the linked-child selector obvious when a guardian has more than one child.
- A guardian may access only students linked through the authenticated guardian relationship.
- V1 homework is view-only; do not add homework submission screens or API calls unless scope is approved.
- Show clear payment amount, due date, payment state, receipt and transaction history.
- Support poor connectivity gracefully; clearly distinguish cached information from newly refreshed information.
- Do not store sensitive student or payment information in insecure local storage.

### 6.4 Teacher mobile — React Native + Expo

- Optimize for quick classroom actions and minimal taps.
- Use bottom navigation.
- Prioritize today's timetable, assigned classes, attendance, homework and relevant announcements.
- Attendance must work from a roster view with clear present/absent/late states and a review-before-submit step.
- Teachers may operate only on assigned classes, subjects and records permitted by their role and assignment scope.
- Prevent duplicate attendance submission and communicate whether a roster is draft, submitted or already finalized.
- Keep parent-only and admin-only features out of the teacher interface.

### 6.5 UI state and design quality

Every important screen must account for:

- Initial loading and refresh.
- No data / first-use state.
- Search with no results.
- Validation errors.
- Network/provider failure.
- Permission denied.
- Stale or conflicting data.
- Successful completion and next action.

Do not design only the happy path. Use realistic sample content, but never place real student information in design tools, screenshots, demos or test fixtures.

---

## 7. Backend development guidelines — NestJS

### 7.1 Module structure

A typical module may follow:

```text
src/modules/admissions/
├── admissions.module.ts
├── admissions.controller.ts
├── dto/
├── application/
│   ├── create-application.use-case.ts
│   ├── review-application.use-case.ts
│   └── convert-application.use-case.ts
├── domain/
│   ├── admission-policy.ts
│   └── admission.errors.ts
├── repositories/
│   ├── admissions.repository.ts
│   └── prisma-admissions.repository.ts
└── tests/
```

Adapt this structure to the repository's conventions; do not create empty folders for appearance.

### 7.2 Controllers and services

- Controllers handle HTTP concerns: parsing, DTO validation, guards, status codes and response mapping.
- Application services/use cases orchestrate workflows.
- Domain services/policies enforce business invariants.
- Repositories encapsulate persistence queries.
- Provider adapters encapsulate Razorpay, Firebase, GCS, SMS and push integrations.
- Do not return raw Prisma models directly from controllers. Map to explicit response DTOs.
- Do not let controllers call Prisma directly.
- Every protected business route must declare its required permissions with `@RequirePermissions(...)`. The global permission guard denies routes without an explicit policy. Use `@AllowAuthenticated()` only for authenticated identity/session routes such as `/me`; public health or intake routes must use the narrowly scoped `@Public()` decorator.
- Route permission checks do not replace record- or field-level authorization. Implement those checks in the owning use case/repository policy for every requested resource and returned field.

### 7.3 Validation and error handling

- Validate all input at the API boundary using DTO validation.
- Reject unknown write fields unless explicitly supported.
- Normalize and trim user-entered strings.
- Validate UUIDs, enum values, date ranges, ownership, file constraints and monetary bounds.
- Use a centralized exception filter and stable error codes.
- Never return stack traces, SQL, provider secrets or internal implementation details to clients.
- Include a request/correlation ID in logs and API error responses.

### 7.4 State transitions

Protected state changes must use explicit action endpoints/use cases, such as:

- approve / reject / request correction
- convert admission
- publish result / report card
- submit attendance / approve correction
- initiate refund
- publish announcement

Do not allow clients to PATCH arbitrary status fields. Validate both the current state and the requested transition on the server.

### 7.5 Transactions and idempotency

Use database transactions for multi-record operations that must succeed or fail together. Use idempotency for retries, duplicate requests and external callbacks.

Required examples include:

- Admission application conversion.
- Payment intent creation and callback processing.
- Payment allocation and refund.
- Attendance correction approval.
- Report-card publication/versioning.
- Import row application where retry is possible.

Do not assume that a frontend disabled button prevents duplicate requests. Enforce idempotency and uniqueness at the backend/database boundary.

---

## 8. API implementation rules

The API Design Document v1.4 defines the V1 demo contract.

### 8.1 HTTP conventions

- Use HTTPS.
- Prefix application routes with `/api/v1`.
- Use resource-oriented routes and predictable HTTP methods/status codes.
- Use UUIDs for internal resource identifiers unless a documented business identifier is intended.
- Use JSON request/response bodies except file transfer through authorized signed URLs.
- Use `X-Request-Id` for request correlation.
- Use `Idempotency-Key` for documented retry-sensitive POST operations.
- Use optimistic concurrency (`If-Match` or an equivalent version field) where concurrent edits could overwrite important data.

### 8.2 Response contracts

Success envelope:

```json
{
  "data": {},
  "meta": {
    "requestId": "request-uuid",
    "timestamp": "2026-12-01T12:00:00Z"
  }
}
```

Paginated response:

```json
{
  "data": [],
  "meta": {
    "requestId": "request-uuid",
    "timestamp": "2026-12-01T12:00:00Z",
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "totalItems": 125,
      "totalPages": 7
    }
  }
}
```

- Default page size: 20.
- Maximum page size: 100.
- Sort fields must be allow-listed by endpoint.
- Filters must be explicit; never accept arbitrary Prisma query fragments or SQL field names from clients.

### 8.3 Error status mapping

| HTTP status | Intended meaning |
|---|---|
| 400 | Malformed request or invalid request shape |
| 401 | Missing, invalid, expired or revoked authentication |
| 403 | Authenticated but lacks permission or record access |
| 404 | Missing resource or intentionally concealed resource |
| 409 | State, uniqueness, concurrency or idempotency conflict |
| 422 | Business validation or invalid state transition |
| 429 | Rate limit exceeded |
| 500 | Unexpected internal error |
| 502 / 503 | External provider or dependency unavailable |

### 8.4 Contract changes

- Update API documentation when route, DTO, response, authorization or error behavior changes.
- Keep generated/shared client types synchronized with the API contract.
- Add contract tests for critical endpoints.
- Never make a breaking change without a coordinated migration/versioning plan.

---

## 9. Database and Prisma guidelines

### 9.1 Naming and data types

Follow DDD v1.3:

- Tables and columns: lowercase `snake_case`, consistent pluralization.
- Primary keys: UUID.
- Money: `BIGINT` integer paise.
- Marks: `NUMERIC(7,2)`; percentages: `NUMERIC(5,2)` where applicable.
- School-local dates: `DATE`.
- Instants/timestamps: `TIMESTAMPTZ` stored in UTC.
- Initial school timezone: `Asia/Kolkata`, configurable.
- Use stable enums or constrained status strings based on the DDD decision.

### 9.2 Prisma usage

- Prisma is the default ORM and migration workflow.
- Use Prisma Client for ordinary CRUD and maintainable relational queries.
- Use parameterized SQL for complex reports or operations where it is demonstrably better; document the reason.
- Never build SQL by concatenating untrusted input.
- Keep repository methods focused and typed.
- Do not expose Prisma-specific types to frontend clients.
- Run Prisma format/validation and migration checks as part of CI.

### 9.3 Constraints belong in the database

Application validation is necessary but insufficient. Enforce critical rules with database constraints, unique indexes, foreign keys, check constraints and transactions.

Examples:

- Unique student business identifiers.
- One enrollment per student per academic year.
- One primary login guardian per student (partial unique index).
- One attendance record per enrollment/date/session.
- Unique payment provider event ID.
- Unique exam result per exam subject/enrollment.
- Unique report-card version per report card.
- Unique import row per job/row number.

Use deliberate `ON DELETE` behavior. Do not apply blanket cascading deletes to academic, finance or audit history. Prefer status-based deactivation where records must be retained.

### 9.4 Migration discipline

- Never edit an already-applied migration in a shared environment.
- Create a new migration for schema changes.
- Review generated SQL before merging.
- Test migration against an empty database and a representative seeded database.
- For risky changes, define backward-compatible expand/migrate/contract steps.
- Back up before production migrations and define a rollback/recovery plan.
- Do not use destructive resets against shared UAT/DEMO or PROD databases.
- Keep Prisma schema, migration history and DDD aligned.

### 9.5 Known schema cautions

- The DDD ERDs are logical, not generated from a live database. Validate exact FKs and nullability against Prisma migrations.
- The DDD/API demo baseline intentionally omits `notifications.template_id`; rendered notification content is stored on the notification. Reconsider a template FK only through an approved production schema change.
- The DDD lists `staff_roles` as a reference catalogue but does not define a staff-to-staff-role junction table. Do not invent one without approval.
- Validate nullable associations and partial unique indexes in actual PostgreSQL migrations.

---

## 10. Security, privacy and access control

### 10.1 Authentication

- Firebase Authentication establishes identity.
- The API verifies Firebase ID tokens using Firebase Admin SDK.
- Resolve the verified Firebase UID to an active ERP user.
- Unknown identities must not receive automatic application access or a default role.
- Disabled/revoked users must be rejected even if a client still holds a token.

### 10.2 Authorization

Apply all relevant layers:

1. Authentication: who is signed in?
2. Role/permission: may this user perform this action?
3. Record scope: may they access this particular student, class, application or transaction?
4. Field scope: which fields may they view or change?

Examples:

- Guardians can access only students linked through `guardians` and `student_guardians`.
- Teachers are limited to assigned classes, sections and subjects.
- Admission staff access admission workflows according to assigned permissions.
- Accountants access finance operations according to permissions.
- Principals receive only explicitly approved read/review/publication capabilities.
- Super Admin access is privileged and must be audited.

Never trust a student ID, class ID, role, permission or owner ID supplied by the client without verifying it against the authenticated user's authorization context.

### 10.3 Sensitive data

- Collect and expose only the information required for the task.
- Do not put student personal information, health details, guardian contact details, credentials, OTPs, payment secrets or full provider payloads in ordinary logs.
- Use synthetic data for development and design demonstrations.
- Restrict access to exports and bulk downloads.
- Define retention and deletion with school approval and applicable legal requirements.
- Keep audit records for sensitive actions without recording secrets.

### 10.4 Files

- Use private GCS buckets separated by environment.
- Store object keys and metadata, not permanent signed URLs.
- Backend authorizes every upload/download.
- Use short-lived signed URLs.
- Validate MIME type, file size and file extension; do not rely only on the client-supplied MIME type.
- Track scan status and prevent download/use until the file is accepted by the configured scanning process.
- Do not expose raw bucket paths or unrestricted object listings.

### 10.5 Secrets and infrastructure

- Store secrets in Secret Manager or the approved secure secret store.
- Use least-privilege service accounts and IAM.
- Never commit credentials or service-account keys.
- Separate Firebase, GCP, Razorpay and notification credentials by environment.
- Rotate credentials after suspected exposure.
- Review CORS, rate limiting, security headers and API abuse controls before production.

---

## 11. Critical business invariants

These rules must be implemented and tested centrally. A UI-only implementation is not acceptable.

### 11.1 Admissions and student conversion

- An application must follow the approved state lifecycle.
- Conversion requires an approved application and the required verified admission payment, where policy requires it.
- Conversion must be idempotent and transactional.
- Lock the application during conversion to prevent duplicate students.
- One application may convert to at most one student.
- Admission payment must not be allocated to student fee installments.
- Do not auto-merge duplicate students during import.

### 11.2 Annual enrollment and placement

- One student may have at most one enrollment per academic year.
- Section transfer is recorded as placement history.
- Validate that academic year, class and section are consistent.
- Preserve prior-year enrollment and placement history.

### 11.3 Fees and payments

- Snapshot assigned student fee obligations; changing a fee structure must not silently alter existing student fees.
- Store money as integer paise.
- Payment provider callbacks are not trusted until signature verification succeeds.
- Persist provider event IDs uniquely and process callbacks idempotently.
- Allocate captured funds to eligible installments only.
- FIFO allocation is the default unless a school-approved policy changes it.
- Use row locking/transactions to prevent concurrent over-allocation.
- Allocations cannot exceed captured amount or installment outstanding balance.
- Refund totals cannot exceed the eligible captured amount.
- Keep refunds and reconciliation records separately auditable.
- Never treat a browser redirect as proof that a payment succeeded.

### 11.4 Attendance

- Attendance is tied to annual enrollment and date/session.
- Prevent duplicate records for the same enrollment/date/session.
- Corrections require an explicit request and approval flow.
- Preserve prior value, requested value, reason, actor and decision.
- Apply approved correction and history in one transaction.

### 11.5 Examinations and report cards

- Validate marks against maximum marks and configured grading rules.
- Restrict marks entry to authorized assigned teachers/staff.
- Parent access begins only after publication.
- Published report-card snapshots are immutable.
- Corrections create a new version; do not overwrite a published snapshot.

### 11.6 Timetable and homework

- Validate class, subject, teacher, academic year and period consistency.
- Detect teacher and class timetable conflicts before publishing.
- Record substitutions and changes in history.
- Only published homework is visible to parents.
- Homework submission is out of V1 scope.

### 11.7 Notifications

- Resolve recipients from authorized audience rules.
- Track each channel delivery attempt independently.
- Push delivery may reference a device token; SMS/email delivery must not require one.
- Retry transient failures with bounded retry and observability.
- Avoid duplicate user-visible notifications when jobs are retried.

---

## 12. External integrations and asynchronous work

### 12.1 Provider adapters

Keep provider-specific code behind adapters/interfaces. Business modules should not depend directly on vendor SDK details.

Examples:

- Razorpay payment adapter.
- Firebase token verification adapter.
- GCS file-storage adapter.
- Push notification adapter.
- SMS/email provider adapter.

Use the synthetic-data demo providers and mock delivery adapters in API Design v1.4 for the demo. Keep production provider selection configurable and documented until approved; never invent provider credentials or use live credentials in demo environments.

### 12.2 Webhooks

- Verify provider signatures using the raw request body and provider-prescribed procedure.
- Reject invalid signatures.
- Persist a unique provider event before processing.
- Process idempotently.
- Handle duplicate, delayed and out-of-order events.
- Record processing outcome and retry/recovery state.
- Do not log secrets or unrestricted raw payloads.

### 12.3 Background jobs

Use Cloud Tasks for durable asynchronous work and Cloud Scheduler for scheduled triggers. Use Cloud Run Jobs only for justified batch workloads.

- Jobs must be retry-safe and idempotent.
- Define retry limits, backoff and dead-letter/manual recovery behavior.
- Store job state and outcome where business traceability is required.
- Do not rely on an in-memory timer or a request process remaining alive for critical work.
- Use a transactional outbox where database state and event dispatch must remain consistent.

---

## 13. Testing strategy

Testing is required at multiple levels. A feature is not complete because it works once in a developer's browser.

### 13.1 Required test layers

| Test type | Purpose | Examples |
|---|---|---|
| Unit | Isolated business rules | Fee calculation, state transitions, permission policy |
| Integration | Database/provider boundary behavior | Prisma repositories, transaction handling, webhook persistence |
| API/contract | HTTP behavior and DTO contracts | Status codes, validation, response shape |
| Component | UI behavior | Forms, tables, role-specific navigation |
| End-to-end | Complete user workflows | Admission, fee payment, attendance, report publication |
| Security | Authorization and abuse resistance | Cross-student access, privilege escalation, file access |
| Performance | Capacity and query behavior | Student list, attendance roster, fee reports |
| Recovery | Failure and restoration | Retry, duplicate callback, database restore |

### 13.2 Mandatory regression scenarios

- Unknown or disabled Firebase user cannot access protected APIs.
- Guardian cannot access an unrelated student's record by guessing an ID.
- Teacher cannot mark attendance for an unassigned class.
- Admission conversion cannot create duplicate students under concurrent requests.
- Duplicate Razorpay webhook does not duplicate payment state or allocation.
- Payment cannot be allocated beyond captured funds.
- Concurrent allocation cannot overpay an installment.
- Refund cannot exceed eligible captured amount.
- Attendance correction preserves history and requires approval.
- Published report-card snapshot cannot be modified.
- Teacher/class timetable conflicts are rejected.
- Parent cannot see draft homework, unpublished results or unauthorized files.
- SMS/email delivery works without a device token.
- Import retry does not duplicate already-applied rows.

### 13.3 Test data

- Use synthetic names, phone numbers, email addresses and student records.
- Create seed data that represents realistic classes, sections, staff assignments and guardians.
- Include edge cases: multiple children per guardian, missing optional fields, inactive users, partial payments, failed callbacks, duplicate imports and section transfers.
- Never copy production student data into DEV or UAT/DEMO without an approved, privacy-safe process.

### 13.4 Definition of Done

A story is complete only when:

- Acceptance criteria pass.
- Business rules and authorization are enforced server-side.
- Unit/integration/API/UI tests appropriate to the change pass.
- Error, empty, loading and success states are handled.
- API/DDD/SDD documentation is updated if contracts or architecture changed.
- Migrations are reviewed and tested if applicable.
- Logs and audit behavior are correct.
- Code is reviewed and merged.
- The feature is deployed to the intended environment and smoke-tested.

---

## 14. Environments, CI/CD and release management

### 14.1 Environment separation

| Environment | Purpose | Data |
|---|---|---|
| DEV | Daily development and integration | Synthetic/developer test data |
| UAT/DEMO | School review and acceptance | Synthetic or specifically approved demo data |
| PROD | Live school operations | Approved real school data |

Each environment must have separate:

- GCP resources/projects or equivalent isolation.
- Cloud SQL database.
- GCS bucket.
- Firebase configuration where required.
- Razorpay/provider credentials.
- Secret Manager entries.
- API base URL and client configuration.
- Logging/monitoring context.

Never point a local or DEV client at the production database.

### 14.2 CI checks

At minimum, pull-request CI should run:

- Dependency installation using lockfiles.
- Formatting check.
- Lint.
- Typecheck.
- Unit tests.
- Relevant integration/API tests.
- Prisma format/validate and migration checks where database files changed.
- Production build for affected applications.
- Secret scanning and dependency/security checks where configured.

### 14.3 Deployment

- Deploy DEV automatically after approved integration merges where configured.
- Promote to UAT/DEMO after smoke tests and team validation.
- Promote to PROD only after explicit go-live approval.
- Use reviewed infrastructure changes and Terraform plans.
- Use backward-compatible database migration sequencing.
- Keep a release record with commit SHA, migration version, environment and approver.
- Define rollback or forward-fix strategy before production release.

### 14.4 Production go-live gates

Do not go live until:

- P0 requirements and critical workflows pass.
- Security and authorization tests pass.
- School UAT sign-off is received.
- Migration data is reconciled and approved.
- Payment and notification integrations are tested.
- Backup restoration has been tested.
- Monitoring and alerting are enabled.
- Performance/load tests are completed.
- Staff training and operational ownership are ready.
- Support/escalation and incident processes are documented.
- Production infrastructure is separate from demo.
- Redis evaluation has been completed and its decision recorded.

---

## 15. Observability and operational quality

### 15.1 Logging

Use structured logs. Include:

- timestamp
- severity
- environment
- service/module
- request/correlation ID
- actor ID where appropriate and safe
- operation name
- outcome and duration

Do not log access tokens, passwords, OTPs, payment secrets, full bank/card details, private signed URLs or unnecessary student/guardian personal data.

### 15.2 Monitoring

Monitor:

- API availability, latency and error rates.
- Database connections, CPU, storage and slow queries.
- Cloud Tasks backlog, retries and failed jobs.
- Payment webhook failures and reconciliation differences.
- Notification delivery failures.
- File upload/scan failures.
- Mobile crash/error rates.
- Frontend error rates and critical journey failures.

Use Sentry for application error tracking and Cloud Logging/Monitoring for infrastructure and service health.

### 15.3 Reliability targets

The SDD baseline includes an initial availability target of 99.5%, RPO of 24 hours and RTO of 8 hours. These are planning targets, not evidence that the system currently meets them. Validate monitoring, backups, restore procedures and operational ownership before claiming compliance.

---

## 16. Performance and scalability

- Paginate large collections at the API/database layer.
- Select only required columns; avoid unbounded nested Prisma includes.
- Add indexes based on real query patterns and reviewed DDD requirements.
- Inspect query plans for slow/high-volume queries.
- Avoid N+1 query patterns.
- Use database transactions and locks only around the smallest necessary critical section.
- Use caching only where invalidation and correctness are understood.
- Do not introduce Redis into the demo; evaluate it before production as specified in the SDD.
- Load test realistic patterns: morning attendance, fee collection periods, report publication and parent notification bursts.
- Avoid premature horizontal decomposition; optimize the modular monolith first.

---

## 17. AI coding assistant guidelines (Codex and similar tools)

AI assistants may accelerate implementation, but they do not become the authority for product requirements, architecture or database correctness.

### 17.1 Before asking an AI assistant to code

Provide:

1. The relevant user story and acceptance criteria.
2. The relevant SDD workflow.
3. The relevant DDD entities and integrity rules.
4. The relevant API endpoint/DTO contract.
5. The existing repository structure and coding conventions.
6. The exact scope of the change and what must not change.

Ask the assistant to inspect the existing code before proposing edits. Do not ask it to invent missing business policies.

### 17.2 Recommended implementation loop

1. **Inspect:** Read relevant files and identify current patterns.
2. **Plan:** Ask for a concise implementation plan, affected files and risks.
3. **Validate design:** Compare the plan with SDD, DDD and API contracts.
4. **Implement narrowly:** Work on one module/use case at a time.
5. **Review diff:** Inspect every changed file; reject unrelated rewrites.
6. **Test:** Run lint, typecheck, unit/integration tests and relevant builds.
7. **Verify behavior:** Test the complete workflow and authorization boundaries.
8. **Document:** Update API/DDD/SDD/ADR only when required.
9. **Commit:** Make a focused commit and open a PR.

### 17.3 Rules for AI-generated changes

- Never accept a generated schema change without comparing it to the DDD.
- Never accept new endpoints without comparing them to the API Design document.
- Never let an AI assistant weaken authorization to make a test pass.
- Never accept secrets, real student records or provider credentials in generated files.
- Require tests for business invariants, especially payment, admission, attendance and report cards.
- Ask for an explanation of non-obvious queries, transactions, indexes and state transitions.
- Do not allow broad refactors while implementing a small feature unless separately approved.
- Treat generated code as untrusted until reviewed, tested and understood by a developer.

### 17.4 Useful task prompt template

```text
You are working on the School Management ERP.

Task:
[Describe one feature or defect.]

Required behavior:
[List acceptance criteria.]

Authoritative references:
- SDD: [workflow/module/section]
- DDD: [entities, relationships and integrity rules]
- API Design: [route, DTO and authorization contract]

Repository constraints:
- Inspect existing files and patterns before editing.
- Preserve the current architecture and naming conventions.
- Do not invent business rules or schema fields.
- Do not change unrelated files.
- Do not weaken authentication or authorization.
- Do not add dependencies without explaining why.

Expected work:
1. Summarize the current implementation.
2. Propose a short plan and list affected files.
3. Implement the smallest complete change.
4. Add/update relevant tests.
5. Run applicable lint, typecheck, tests and build.
6. Summarize changed files, test results, migration/API impact and remaining risks.

If the documents conflict or a required policy is undefined, stop and ask for a decision instead of guessing.
```

---

## 18. Recommended implementation sequence

Follow dependency order, not simply the order of screens in the design.

| Phase | Scope | Exit criteria |
|---|---|---|
| 0. Foundation | Repository, coding standards, CI, DEV infrastructure and secrets | Repeatable DEV build/deploy |
| 1. Core platform | Firebase verification, ERP user mapping, RBAC, audit, API conventions and app shells | Authenticated role-scoped API and client shells |
| 2. School foundation | Academic years, classes, sections, subjects, staff, student/guardian foundation | School structure and account lifecycle validated |
| 3. Admissions | Online/offline applications, documents, review, decisions, admission payment and conversion | End-to-end admission UAT |
| 4. Finance | Fee structures, student fee assignment, installments, online/offline payments, receipts, refunds and reconciliation | Payment integrity and finance UAT |
| 5. Academic operations | Attendance, timetable, homework, exams, marks and report cards | Critical teacher/parent/admin flows pass |
| 6. Communication/reporting | Announcements, push/SMS/email as approved, exports and reports | Delivery and reports validated |
| 7. Hardening | Security, load, recovery, monitoring, migration rehearsal and training | Formal school UAT and go-live approval |
| 8. Production | Separate production infrastructure, approved migration and controlled launch | School sign-off and operational handover |

Do not implement every module's frontend before its underlying API, authorization, data model and workflow are understood. Vertical slices—UI, API, persistence and tests for one complete workflow—are preferred.

---

## 19. Demo baseline and production decisions

Use the concrete synthetic-data defaults in API Design v1.4 and its authorization matrix for the demo. Do not reopen these decisions during implementation without updating the API contract and dependent documents. They are not approved school policy.

Before real users, student records, or live payments, assign an owner and due date for production review of:

- Admission form fields, document requirements, verification, decision policy, payment amount and refundability.
- Fee components, installments, discounts, concessions, late fees, excess-credit handling, offline payments, receipt numbering and reconciliation.
- Attendance sessions, cut-off times, late/half-day policy, correction approvers and leave rules.
- Exam types, grading scales, rounding, absent/exempt treatment, moderation and report-card layout.
- Timetable periods, breaks, substitutions and conflict resolution.
- Notification providers, consent, sender identity, templates, language and delivery/retry policy.
- Data retention, deletion, export, privacy/legal approval and production support ownership, service targets and incident escalation.
- Distributed rate limiting (including Redis evaluation) and production monitoring/recovery requirements.
- Multi-school tenancy, which remains out of the initial implementation scope unless formally approved.

---

## 20. Final engineering rule

**Build one complete, tested, authorized workflow at a time.**

For every feature, the implementation must agree across:

- User requirement and acceptance criteria.
- SDD workflow and architecture.
- DDD entities, constraints and transaction rules.
- API route, DTO, response and authorization.
- Frontend behavior and all relevant UI states.
- Automated tests and operational logging.

If one of these disagrees, do not hide the inconsistency in code. Resolve the design and update the relevant document first.

---

## Document maintenance

Update this guideline when the architecture, toolchain, branching model, security standard or delivery process changes. Business-domain behavior should continue to be maintained in the PRD, SDD, DDD and API Design documents rather than duplicated here.

SCHOOL MANAGEMENT ERP

# System Design Document
Implementation-ready architecture blueprint


Version 1.3  |  1 December 2026  |  Demo baseline aligned with API v1.4

Document Control

| Attribute | Value |
| --- | --- |
| Document | School Management ERP – System Design Document |
| Version / status | 1.3 – Consolidated architecture and synthetic-data demo baseline |
| Date | 1 December 2026 |
| Audience | Product owner, engineering, QA, cloud/DevOps and school technical stakeholders |
| Requirements baseline | Previously agreed PRD; PRD remains authoritative for product scope |
| Companion documents | DDD v1.3 and ER Diagrams v1.2; API Design v1.4 |
| Approval | Consolidated architecture approved before document generation |

Revision History

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 30 Nov 2026 | Initial SDD based on the discussed architecture decisions and approved consolidated architecture. |
| 1.2 | 1 Dec 2026 | Reconciled companion-document versions and added traceable workflow and lifecycle references. |
| 1.3 | 1 Dec 2026 | Aligned demo provider, payment, attendance/leave, grading, capacity, reporting and retention assumptions with API Design v1.4; retained production approvals as follow-up. |

Document Boundary
Important separation  This SDD defines architecture and component interactions. It does not finalize ERDs, table/column definitions, indexes, Prisma models, SQL migrations, endpoint inventories, request/response contracts or per-endpoint validation. Those belong in the separate Database Design and API Design documents.

Contents
- 1. Executive Summary
- 2. Goals, Scope and Assumptions
- 3. Architecture Principles and Quality Attributes
- 4. System Context and High-Level Architecture
- 5. Technology Stack
- 6. Frontend Architecture
- 7. Backend Architecture and Module Boundaries
- 8. Authentication, Authorization and Security
- 9. Data, Files and External Integrations
- 10. Critical Business Workflows
- 11. Background Processing and Reliability
- 12. Deployment and Environment Architecture
- 13. CI/CD and Infrastructure as Code
- 14. Observability and Operations
- 15. Backup, Disaster Recovery and Availability
- 16. Testing Strategy
- 17. Migration and Go-Live
- 18. Implementation Roadmap
- 19. Architecture Decision Register
- 20. Risks and Open Items
- Appendices

## 1. Executive Summary
The School Management ERP is designed as a cloud-hosted, single-school application for the initial demo and validation phase. The initial target is an ICSE school covering Nursery through Class 10, with an indicative population of approximately 2,500 students. The architecture is intentionally a modular monolith: one NestJS backend deployment, one PostgreSQL database and three independent frontend applications.
The system comprises an Admin Web Portal, Parent App and Teacher App. All clients use a shared REST API. Firebase Authentication establishes identity; the NestJS backend maps authenticated identities to ERP users and enforces role-, record- and field-level authorization. PostgreSQL is the system of record. Google Cloud Storage holds private documents. Cloud Tasks and Cloud Scheduler support durable asynchronous and scheduled work.
The demo will run on Google Cloud using trial credits where eligible. Production is a separate environment and will only be provisioned after project confirmation and formal go-live gates. Redis is excluded from the demo and is a mandatory evaluation before production.
Architecture summary  Three independent clients → one secure NestJS modular monolith → PostgreSQL and private object storage, with managed cloud services for identity, payments, notifications, asynchronous processing, deployment and operations.

### 1.1. Architecture at a Glance

| Area | Decision |
| --- | --- |
| Product tenancy | Single-school demo; no multi-tenant implementation initially. |
| Frontend | Admin Web: React + Vite; Parent and Teacher: React Native + Expo. |
| Backend | NestJS modular monolith; REST API; /api/v1. |
| Database | PostgreSQL on Cloud SQL; Prisma plus optimized SQL. |
| Identity | Firebase Authentication for parents, teachers and administrators. |
| Authorization | RBAC plus record-level restrictions and field-level controls. |
| Cloud | GCP: Cloud Run, Cloud SQL, Cloud Storage, Firebase Hosting. |
| Payments | Razorpay initial online gateway; offline payments supported. |
| Async work | Cloud Tasks, Cloud Scheduler; Cloud Run Jobs only when justified. |
| Reliability | Transactions, idempotency, Transactional Outbox and recovery workflows. |
| Redis | Excluded from demo; mandatory post-demo/pre-production evaluation. |
| Delivery | GitHub Actions, Terraform Community Edition, separate environments. |
| Monitoring | Cloud Logging, Cloud Monitoring and Sentry. |

## 2. Goals, Scope and Assumptions

### 2.1. Goals
- Deliver a secure, credible ERP demo and validation platform for the first school.
- Support agreed P0 workflows across admissions, students, staff, fees, attendance, examinations, timetable, homework, announcements, reports and administration.
- Keep the architecture simple for the demo while preserving a practical path to production.
- Protect student, guardian, staff and financial data through server-side authorization, encryption, auditability and controlled file access.
- Make important workflows recoverable through transactions, idempotency, durable tasks, backups and monitoring.

### 2.2. Product Capabilities Covered

| Capability | Architectural coverage |
| --- | --- |
| Admissions | Unified online/offline application, review, corrections, approval, waitlist, payment and enrollment. |
| Parent App | Primary guardian login per student in V1; one guardian account may link to multiple children. |
| Teacher App | Assigned classes/subjects, attendance, homework creation, timetable view, marks entry and announcements. |
| Admin Web | Administration modules, RBAC, audit, configuration, reporting and migration. |
| Fees and payments | Configurable fee structures, online/offline payments, receipts, refunds, reconciliation and reminders. |
| Academic workflows | Attendance, examinations, report cards, timetable and homework. |
| Notifications | Push and SMS initially; email P1; WhatsApp future/P2. |
| Migration | Template-based Excel import with validation, preview, approval and reconciliation. |

### 2.3. Out of Scope for Initial Demo
- Multi-school tenancy, school self-registration, tenant administration and subscription billing.
- Direct Edisapp integration; migration is through exports and standardized Excel templates.
- Public school website; admission applications use a shareable standalone link.
- Student login; parent-teacher chat; grievances; homework submission/evaluation; bus tracking; AI insights.
- AI document verification, lead scoring and marketing automation.
- Microservices and Redis dependency in the demo.

### 2.4. Assumptions and Constraints
- The PRD remains the requirements baseline; this SDD does not silently alter product scope.
- Initial indicative scale is about 2,500 students; actual concurrency and data volume must be measured.
- Exact admission forms, school admission-number conventions, grading rules, fee policy and historical exports are pending school inputs.
- The school owns its data; reusable platform IP belongs to the team subject to a written agreement covering scope, pricing, UAT, IP, confidentiality and decline-to-launch outcomes.
- The school validates and approves migration data before import.
- Google Cloud trial credits are temporary; demo cost monitoring is required and is not a production cost model.

## 3. Architecture Principles and Quality Attributes

| Principle | Design response |
| --- | --- |
| Simplicity first | Single-school modular monolith; no microservices or multi-tenancy until justified. |
| Separation of concerns | Independent clients, NestJS modules, module-owned repositories and integration adapters. |
| Secure by default | Deny by default; backend authorization; least privilege; private storage; no frontend-to-database access. |
| Data integrity | PostgreSQL transactions, database constraints (defined later), idempotency and immutable financial history. |
| Resilience | Durable tasks, retry-safe handlers, outbox, backups/PITR and recovery procedures. |
| Maintainability | TypeScript strict mode, domain modules, tests, documentation and ADRs. |
| Performance | Pagination, indexing, connection pooling, query tuning and measured load tests. |
| Observability | Structured logs, metrics, alerting, error tracking and operational runbooks. |
| Evolution | Redis may be introduced after measurement; API versioning and module boundaries support change. |

### 3.1. Quality Targets

| Attribute | Target / rule | Notes |
| --- | --- | --- |
| Availability | 99.5% monthly target | About 3h 36m downtime in a 30-day month. |
| Common view response | 2–3 seconds | Dashboards, attendance and fee views under normal network conditions. |
| RPO | 24 hours | PITR may improve recovery point; validate actual configuration. |
| RTO | 8 hours | Recovery procedure and restore test required. |
| Backup | Daily + PITR | 30-day retention is a target, subject to configuration and budget. |
| Initial scale | ~2,500 students | Load test concurrent usage, not just stored record count. |

## 4. System Context and High-Level Architecture

### 4.1. System Context
The ERP is the system used by school administrators, teachers and parents. External systems provide identity, payment processing, mobile push delivery, SMS and cloud infrastructure. The NestJS backend is the trust boundary: business operations and authorization checks occur server-side.

### 4.2. High-Level Architecture

Figure 1. Logical architecture. NestJS business modules are logical boundaries inside one application and are not independent deployments.

### 4.3. Request and Trust Flow
    1. User signs in through Firebase Authentication using the configured method for their user type.
    2. Frontend obtains a Firebase ID token and sends it as a bearer token to NestJS over HTTPS.
    3. NestJS verifies the token using Firebase Admin SDK, resolves Firebase UID to an active ERP user and loads authorization context.
    4. NestJS applies role-, record- and field-level authorization before business logic runs.
    5. Business modules access PostgreSQL through their own repositories using Prisma and parameterized SQL.
    6. File access is authorized by the backend and mediated through short-lived signed URLs.
    7. Payment webhooks and notification callbacks are verified and processed through idempotent backend workflows.

### 4.4. Deployment Units

| Unit | Responsibility |
| --- | --- |
| Admin Web | React + Vite build hosted on Firebase Hosting. |
| Parent App | Separate React Native + Expo application; EAS builds and testing distribution. |
| Teacher App | Separate React Native + Expo application; EAS builds and testing distribution. |
| NestJS API | One Cloud Run service hosting all business modules and REST endpoints. |
| Cloud SQL | Primary PostgreSQL system of record. |
| Cloud Storage | Private documents and attachments; buckets separated by environment. |
| Cloud Tasks / Scheduler | Durable asynchronous dispatch and scheduled triggers. |
| External services | Firebase Auth, Razorpay, Expo Push, SMS provider and Sentry. |

## 5. Technology Stack

| Layer | Technology | Purpose / notes |
| --- | --- | --- |
| Admin Web | React + Vite + TypeScript | School administration portal. |
| Mobile | React Native + Expo + TypeScript | Separate Parent and Teacher apps. |
| Frontend state | TanStack Query; Zustand | Server state/cache and local UI state. |
| Forms | React Hook Form + Zod | Form state and client validation; backend validates independently. |
| Backend | NestJS + TypeScript | Modular monolith and REST API. |
| Database | PostgreSQL on Cloud SQL | System of record. |
| DB toolkit | Prisma + optimized SQL | CRUD, type-safe access and migrations; SQL for complex reports/bulk work. |
| Identity | Firebase Authentication | Parent phone OTP; staff email/password; Super Admin MFA. |
| Web hosting | Firebase Hosting | Admin Web. |
| Compute | Cloud Run | NestJS API. |
| Object storage | Google Cloud Storage | Private documents and attachments. |
| Secrets | Google Secret Manager | Provider keys, credentials and secrets. |
| Async | Cloud Tasks | Durable asynchronous work and retries. |
| Scheduling | Cloud Scheduler | Scheduled reminders and recurring triggers. |
| Batch | Cloud Run Jobs | Only for justified larger batch processing. |
| Payment | Razorpay | Initial online gateway and signed webhooks. |
| Push | Expo Push Service | Mobile push delivery through FCM/APNs. |
| CI/CD | GitHub Actions | Build, test, deploy and infrastructure workflows. |
| IaC | Terraform Community Edition | Declarative GCP infrastructure provisioning. |
| Monitoring | Cloud Logging, Monitoring, Sentry | Logs, metrics, alerts and application errors. |

## 6. Frontend Architecture

### 6.1. Three Independent Applications

| Application | Users | Primary responsibilities |
| --- | --- | --- |
| Admin Web | Super Admin, Admission Staff, Accountant, Academic Coordinator, Principal and authorized staff | All admin modules, configuration, approvals, reporting and audit. |
| Parent App | Primary guardian | Linked children, attendance, homework, timetable, fees, receipts, examination information and announcements. |
| Teacher App | Teachers | Assigned classes/subjects, attendance, homework, timetable, marks entry and announcements. |

### 6.2. Frontend Monorepo
The three frontend applications share a repository for reusable client libraries while retaining independent app identities, configuration, navigation, builds and releases.
school-erp-frontend/
  apps/
    admin-web/       # React + Vite
    parent-app/      # React Native + Expo
    teacher-app/     # React Native + Expo
  packages/
    api-client/
    types/
    validation/
    auth-utils/
    shared-utils/

### 6.3. Client Architecture Conventions

| Concern | Approach |
| --- | --- |
| Server state | TanStack Query for fetching, caching, invalidation and synchronization. |
| Local UI state | Zustand for transient UI state and preferences. |
| Forms | React Hook Form with Zod; server-side validation remains authoritative. |
| Authentication | Firebase SDK for sign-in and token acquisition. |
| Shared code | Typed API client, types, validation schemas and non-UI utilities. |
| UI/navigation | App-specific; do not force web/native UI into one abstraction. |

### 6.4. Frontend Security Rules
- Never embed privileged secrets or database credentials in client builds.
- Client-side route guards and hidden buttons are usability features, not authorization.
- Do not persist long-lived signed URLs; request short-lived URLs when needed.
- Handle token expiry, deactivated accounts and authorization failures safely.
- Keep parent and teacher data views scoped to backend-authorized records.
- Use environment-specific Firebase and API configuration.

### 6.5. Mobile Distribution
Expo EAS Build produces platform builds for the separate Parent and Teacher applications. Demo builds may use internal/testing channels. Public app-store release is a separate release activity and is not required for an initial demonstration.

## 7. Backend Architecture and Module Boundaries

### 7.1. Modular Monolith
The backend is one NestJS application, one codebase and one Cloud Run deployment. Modules are separated by business domain; they are not independent services or databases.

### 7.2. Proposed Backend Structure
school-erp-backend/
  src/
    modules/
      auth/                 users/
      roles-permissions/    admissions/
      students/             parents/
      staff/                academic-structure/
      fees/                 payments/
      attendance/           examinations/
      timetable/            homework/
      announcements/        notifications/
      reports/              audit/
      migration/
    common/
    config/
    main.ts
  prisma/

### 7.3. Module Responsibilities

| Module | Responsibilities |
| --- | --- |
| Auth & Users | Firebase token verification integration, ERP user mapping, active status and user lifecycle. |
| Roles & Permissions | Roles, module/action permissions, record scope policies and permission administration. |
| Admissions | Online/offline application lifecycle, review, corrections, capacity warnings and waitlist. |
| Students & Parents | Student profile lifecycle, guardian records/links, IDs and historical student transitions. |
| Staff | Staff profiles, admin-created account linkage, staff attendance and basic leave approval. |
| Academic Structure | Academic years, classes, sections, subjects and school structure configuration. |
| Fees | Fee categories, schedules, installments, dues, late fees, concessions and reminders. |
| Payments | Razorpay orders/webhooks, offline payments, receipts, refunds and reconciliation. |
| Attendance | Daily attendance, cutoff/locking, correction requests and parent absence events. |
| Examinations | Exam setup, marks entry, approval, publication and report-card workflow. |
| Timetable | Timetable creation, conflict checking, publishing, history and substitutions. |
| Homework | Teacher-created homework, attachments and parent read-only access. |
| Announcements | Audience-scoped announcements and school calendar. |
| Notifications | Recipient/channel selection, provider adapters, delivery status and retries. |
| Reports | Authorized reports, Excel exports and printable PDFs. |
| Audit | Protected audit trail for important business and security actions. |
| Migration | Template import, validation, preview, approvals, import and reconciliation. |

### 7.4. Module Communication Rules
- Each module owns its controller, DTOs, service, repository and tests.
- Modules expose application services/interfaces through NestJS module exports.
- A module must not directly import another module's repository.
- Controllers remain thin; orchestration and business rules belong in services.
- Shared technical helpers belong in common infrastructure; domain logic remains with its owning module.
- Use explicit transaction boundaries for multi-entity atomic operations; avoid long-running transactions across network calls.
- Use outbox/task contracts for reliable cross-module asynchronous work.

### 7.5. Transaction Ownership
A use case has a clearly identified owning service coordinating the work. For atomic multi-entity operations, transaction boundaries must be explicit. External systems cannot participate in a PostgreSQL transaction; their interactions require durable workflow state, idempotency and recovery.

## 8. Authentication, Authorization and Security

### 8.1. Authentication and Account Provisioning

| User category | Sign-in | Provisioning / rule |
| --- | --- | --- |
| Parent / primary guardian | Firebase phone OTP | Guardian relationship and registered phone are school-controlled; one primary guardian login per student in V1. |
| Teacher | Firebase email/password | Staff account created by authorized admin. |
| Admin staff | Firebase email/password | Admin-created account with assigned role. |
| Super Admin | Firebase email/password + mandatory MFA | Privileged account with tightly controlled provisioning. |

Firebase verifies identity. NestJS verifies ID tokens, maps Firebase UID to an ERP user, checks active status and enforces authorization. Exact Firebase project configuration, staff invitation flow, email verification and MFA enforcement are implementation details to finalize.

### 8.2. Authorization Model
Authorization combines RBAC, record-level restrictions and field-level controls for sensitive data. NestJS enforces authorization on every protected operation. Access is denied by default unless explicitly granted.

| User | Expected scope |
| --- | --- |
| Parent | Only linked children; one guardian account may access multiple linked children. |
| Teacher | Assigned classes, subjects and associated students; no unrestricted school-wide student access. |
| Admission Staff | Admission applications and documents required for admission work. |
| Accountant | Fees, payments and finance functions; no automatic access to examination marks. |
| Academic Coordinator | Academic setup, timetable/examination workflows and authorized academic records. |
| Principal | Broader school oversight subject to explicit permissions. |
| Super Admin | Administrative configuration and permission management; privileged actions audit logged. |

### 8.3. Sensitive Student Information
- Medical conditions, allergies, emergency details and confidential notes receive additional field-level authorization.
- Teachers see only information necessary for safety/care and their responsibilities.
- Admission Staff and accountants do not automatically receive sensitive medical access.
- Viewing and modifying sensitive information is audit logged.
- Emergency access is limited, justified and traceable.

### 8.4. Account Lifecycle and Revocation
- Authorized administrators create staff accounts and assign roles, permissions, classes and subjects.
- When staff leave, the ERP account is deactivated. Backend checks active status so a still-valid Firebase token cannot access ERP functions.
- Parent phone changes require school verification.
- Reactivation requires authorized administrator action.
- Historical academic, attendance, payment and audit records remain preserved after deactivation.
- Account lifecycle and guardian phone changes are audit logged.

### 8.5. Login Abuse Protection
- Rate-limit repeated failed login attempts and OTP requests/verification attempts.
- Apply temporary cooldowns and log suspicious authentication activity.
- Use IP/device signals as supporting risk indicators, not as identity proof.
- Demo uses a lightweight approach without Redis; production Redis evaluation is mandatory.

### 8.6. Encryption, Secrets and Audit

| Area | Control |
| --- | --- |
| In transit | HTTPS/TLS for clients, APIs, integrations and controlled database connectivity. |
| At rest | Cloud SQL and Cloud Storage encryption at rest; evaluate stronger key controls if requirements demand. |
| Passwords | Managed by Firebase Authentication; never stored as plaintext in ERP database. |
| Sensitive fields | Application-level encryption for particularly confidential fields where justified. |
| Secrets | Google Secret Manager; no secrets in frontend bundles or logs. |
| Audit fields | Actor, role, action, timestamp, module/record, relevant before/after values and available request context. |
| Audit protection | Ordinary administrators cannot modify/delete audit history; controlled archive/retention. |

Retention baseline: target at least three years for general audit logs; financial/accounting records follow applicable legal and accounting requirements. Confirm retention with legal, school and contractual stakeholders before production.

### 8.7. Secure File Lifecycle
    8. Client requests upload/download through NestJS.
    9. Backend authenticates and checks record- and file-level permission.
    10. For upload, backend validates type/size and issues a short-lived, narrowly scoped signed upload URL.
    11. Client uploads to a private quarantine location.
    12. File is scanned for malware and validated before becoming available.
    13. Backend records object metadata/reference and workflow status.
    14. For download, backend re-checks permission and issues a short-lived signed download URL.
    15. File access and important file changes are audit logged; signed URLs are never stored as permanent links.
Signed URL caution  A signed URL is a bearer capability while valid. Keep expiry short, scope it to one object and operation, avoid logging it, and never use it instead of backend authorization.

## 9. Data, Files and External Integrations

### 9.1. Database Access Strategy
- PostgreSQL on Cloud SQL is the authoritative data store.
- Prisma is used for standard CRUD, type-safe queries and schema migrations.
- Parameterized optimized SQL is used for complex reporting, aggregations and bulk operations when justified.
- PL/pgSQL functions/procedures are selective tools, not the default location for business logic.
- Most business rules live in NestJS services.
- Use Cloud SQL Connector / supported Cloud Run integration with least-privilege service-account permissions and controlled connectivity.
- Connection pooling and limits must account for Cloud Run concurrency and Cloud SQL capacity.
- Detailed schemas, indexes, constraints, ERDs and Prisma models are reserved for Database Design.

### 9.2. File Storage
Google Cloud Storage holds documents and attachments; PostgreSQL holds metadata and object references. Buckets are private and separated by environment. Backend authorization and short-lived signed URLs mediate access. File type/size validation, quarantine, malware scanning and audit logging are required.

### 9.3. Payment Integration
- Razorpay is the initial online payment gateway.
- NestJS creates payment orders; clients render the checkout experience.
- Backend verifies webhook signatures and authoritative payment state; a client-side success screen is not proof of payment.
- Payment events are idempotently processed. Repeated webhook delivery must not duplicate transactions, receipts or enrollment.
- Failed/abandoned attempts remain pending and can be retried with unique attempt/order references.
- Refunds are initiated by authorized school staff, audited and reconciled.
- Authorized accountants can record offline cash, cheque and bank-transfer payments with reference details and receipts.
- Demo gateway fees are not passed to families; use Razorpay Test Mode and the demo payment/refund rules in API Design v1.4. Obtain school/provider approval for live settlement and fee policy before production.

### 9.4. Notification Integrations

| Channel | Position | Notes |
| --- | --- | --- |
| Mobile push | Expo Push Service | Store tokens by user/device; handle invalid/expired tokens and delivery status. |
| SMS | Mandatory integration | Provider selection pending; isolate behind provider adapter. |
| Email | P1 | Provider/templates to be selected when prioritized. |
| WhatsApp | Future/P2 | Not mandatory for initial release. |

- Mandatory categories include payment confirmations, fee due/overdue reminders, important announcements, timetable changes and critical alerts as configured.
- Optional notification preferences are channel-specific where supported.
- Critical notifications may be non-disableable under school policy and applicable rules.
- Preference/consent changes are recorded.
- Absence triggers immediate push and optional SMS; Present does not trigger an alert; Late is configurable; correction sends an updated alert without duplicate sends.

### 9.5. Integration Boundaries

| Integration | Boundary rule |
| --- | --- |
| Firebase Auth | Identity verification only; ERP roles and permissions remain in NestJS/PostgreSQL. |
| Razorpay | Payment gateway; signed webhooks and payment state verified server-side. |
| Expo Push | Transport only; business modules call Notification Module, not Expo directly. |
| SMS / Email | Accessed through Notification Module adapters. |
| Cloud Storage | Private object store; access through backend-authorized signed URLs. |
| Google Cloud | Use service accounts, IAM and Secret Manager; avoid embedded credentials. |

## 10. Critical Business Workflows

### 10.1. Unified Admissions
Online and offline admission applications use the same domain workflow, validation rules, identifiers and status lifecycle. Online applications originate from a shareable link; offline applications are entered by authorized Admission Staff.

| Status | Meaning |
| --- | --- |
| Draft | Application started but not submitted. |
| Submitted | Application submitted successfully. |
| Under Review | Admission Staff is reviewing. |
| Correction Required | Parent/staff must correct information or documents. |
| Approved | School approved the admission decision. |
| Waitlisted | Eligible application is on the manual waitlist. |
| Rejected | School rejected the application. |
| Payment Pending | Approved application awaits admission fee payment. |
| Converted | Approved application with any required verified payment has created the student and annual enrollment. |

- Each application receives a unique Application ID.
- Seat capacity is configured by class; system warns when capacity is reached.
- Admission Staff manually selects applicants and manages waitlist; no automatic allocation in V1.
- Admission fee is payable only after approval.
- Successful verified payment triggers idempotent enrollment.
- Permanent Student ID is system generated; Admission Number follows school convention; roll number is class/section/year scoped.
- Both parents' details are stored; only one primary guardian login per student in V1. One guardian account can link to multiple children.
- Potential duplicates are flagged; no automatic student merge.

Figure 2. Simplified admission and enrollment sequence. Exact endpoints and table operations are documented separately.

### 10.2. Fee Payment and Reconciliation
    16. Accountant configures fee categories, schedules, due dates, installments, late-fee rules and concessions.
    17. Parent views dues and selects an eligible payment.
    18. NestJS creates a Razorpay order and associates it with an internal payment attempt.
    19. Parent completes checkout; backend receives and verifies signed webhook events.
    20. Verified payment is persisted idempotently and a receipt is generated.
    21. An outbox event is saved in the same transaction for downstream work/notifications.
    22. Failed or abandoned payments remain pending; duplicate successful payments are detected.
    23. Authorized staff initiate refunds; refund state and provider references are tracked and audited.
    24. Reconciliation identifies unmatched, delayed or inconsistent transactions for accountant review.
Payment integrity  A successful browser redirect is not authoritative. Only verified server-side payment evidence may move a payment to successful.

### 10.3. Student Enrollment
- Enrollment is a separate tracked step after verified payment.
- Student profile creation, guardian link and enrollment assignment should be atomic where possible.
- Payment confirmation remains durable if enrollment fails; enrollment retries must not duplicate student records or IDs.
- Student ID is permanent; Admission Number follows school convention; roll number is academic-year/class/section scoped.
- Student documents retain Pending/Verified/Rejected status and admission history.

### 10.4. Attendance
- Teacher opens an assigned class/section/date and marks Present, Absent or Late.
- NestJS validates teacher assignment and date/class scope before saving.
- Prevent duplicate attendance for a student/class/date using database invariants defined in Database Design.
- Attendance is editable until configurable cutoff. After cutoff, teacher submits correction request; authorized admin approves/rejects. Admin direct correction requires a reason.
- Every correction records previous/new value and actor in audit history.
- Parent sees updated attendance. Absence triggers immediate push and optional SMS; correction triggers updated notification; Present does not trigger an alert.

Figure 3. Simplified attendance and alert sequence.

### 10.5. Examinations and Report Cards
Academic Coordinator creates exams and configures classes, subjects, maximum marks, passing marks, dates and grading rules. Teachers enter marks only for assigned subjects/classes. The system validates marks against configured limits. Academic Coordinator reviews and approves results; teachers do not directly publish final results. Published results become visible to authorized parents and report cards are generated as PDFs.
Provisional detail  Exact ICSE grading rules, developmental grading for younger classes, calculation formulas, report-card layouts and publication rules must be finalized with the school before implementation.

### 10.6. Timetable, Homework and Announcements
- Academic Coordinator creates class- and teacher-wise timetables; conflict checks cover teacher, room and period before publication.
- Only authorized administrators modify/publish timetables; teachers and parents have view-only access.
- Substitution is handled through an authorized timetable edit.
- Teachers create homework with attachments; parents have view-only access and no submission workflow in V1.
- Announcements are scoped by school, class, section or parent audience and delivered through configured channels.

### 10.7. Profile Changes, Staff Leave, Student Lifecycle and Reporting
- A guardian submits a profile-change request for a linked student. The request is stored as pending; authorized staff approve or reject it. Approval applies allow-listed fields atomically, while rejection leaves the profile unchanged. Both decisions are audited.
- A staff member submits a full-day leave request with type, dates and reason. For the demo, use CASUAL, SICK, EARNED or UNPAID; the Principal approves, and approved working days are reflected as LEAVE in staff attendance. Leave balance calculation and partial-day leave are outside the demo.
- Individual or bulk promotion/retention creates a new academic-year enrollment and an append-only lifecycle event while retaining prior records. Withdrawal/transfer-out captures effective date and reason, updates operational status, and preserves historical academic and financial data.
- Dashboard and report queries enforce role and record scope. PDF/Excel export jobs run asynchronously, write private files, and reauthorize every download. Sensitive exports are audited.
- Demo defaults are: no seat reservation for approved-but-not-enrolled applicants; sample grading bands; standard PDF/XLSX report layout; Asia/Kolkata school date boundaries. Use API Design v1.4 for exact behavior. Confirm school policy before production.

## 11. Background Processing and Reliability Patterns

### 11.1. Hybrid Processing Strategy

| Work type | Mechanism | Rule |
| --- | --- | --- |
| Lightweight request work | NestJS request path | Keep short and bounded; do not block on non-critical providers. |
| Durable async work | Google Cloud Tasks | Retries, durable delivery and explicit idempotency. |
| Scheduled work | Cloud Scheduler → Cloud Tasks | Fee reminders, scheduled notices and recurring jobs. |
| Large batch work | Cloud Run Jobs | Use only when scale/processing duration justifies a separate job. |

Do not rely on in-memory queues or timers for durable work because Cloud Run instances may restart or scale to zero. PostgreSQL stores business workflow/job history where required.

### 11.2. Transactional Outbox
For important state changes, business data and the corresponding outbox event are written in the same PostgreSQL transaction. A dispatcher publishes/queues pending work. Consumers process events idempotently and record success/failure. This avoids the gap where a business transaction commits but the process crashes before scheduling a notification.

Figure 4. Transactional Outbox and notification delivery.

### 11.3. Retry, Idempotency and Dead-Letter Handling
- Assume Cloud Tasks and provider callbacks may deliver more than once.
- Use stable event IDs and idempotency keys; persist processing outcome.
- Retry transient failures with bounded exponential backoff and jitter.
- Do not retry permanent validation/authorization failures indefinitely.
- After retry exhaustion, mark the item for investigation and provide controlled replay.
- Ensure retrying payment/enrollment/notification work cannot duplicate financial or academic records.
- Expose operational status and correlation IDs to authorized support staff.

### 11.4. Consistency and Transactions
- Use Prisma transactions for related database changes that must succeed or roll back together.
- Keep payment verification and student enrollment as separate tracked steps; never discard verified payment if enrollment fails.
- Do not hold a database transaction open while calling Razorpay, SMS or push providers.
- Use outbox events to bridge committed database changes to external actions.
- Use compensating/reconciliation workflows for external operations that cannot be rolled back atomically.

## 12. Deployment and Environment Architecture

### 12.1. Cloud Deployment

| Component | GCP / service |
| --- | --- |
| Admin Web | Firebase Hosting |
| Backend API | Cloud Run |
| Database | Cloud SQL for PostgreSQL |
| Files | Google Cloud Storage |
| Authentication | Firebase Authentication |
| Secrets | Secret Manager |
| Logs | Cloud Logging |
| Metrics/alerts | Cloud Monitoring |
| Async tasks | Cloud Tasks |
| Scheduled triggers | Cloud Scheduler |
| Batch processing | Cloud Run Jobs when justified. |

### 12.2. Environment Separation

| Component | DEV | UAT / DEMO | PROD |
| --- | --- | --- | --- |
| Database | Separate DB | Separate DB | Separate DB |
| Storage | Separate bucket | Separate bucket | Separate bucket |
| Secrets | Separate | Separate | Separate |
| Service accounts | Separate | Separate | Separate |
| Firebase configuration | Separate where practical | Separate where practical | Separate |

- No production student data in DEV.
- Use synthetic or anonymized data for demos.
- Prevent DEV service accounts from accessing production resources.
- Use environment-specific configuration and permissions.
- Provision production only after project confirmation and go-live approval.

### 12.3. Cloud SQL Connectivity
- Use Cloud SQL Connector or supported Cloud Run Cloud SQL integration.
- Grant the Cloud Run service account only required Cloud SQL permissions.
- Prefer private/controlled connectivity as appropriate to selected network design; do not expose database broadly to the public internet.
- Configure connection pooling and Cloud Run concurrency together.
- Do not assume connector usage alone solves pool sizing; validate actual Prisma/driver integration and connection limits.

## 13. CI/CD and Infrastructure as Code

### 13.1. Source Control and Branching
- Feature branches for work in progress.
- Pull requests for merging to protected main/release branches.
- Code review before merge.
- No direct commits to protected production branches.
- Automated lint, type-check, build and test gates.

### 13.2. GitHub Actions
    25. Developer opens pull request.
    26. CI runs formatting/lint, type checks, unit tests and build.
    27. Integration tests run against controlled test dependencies where configured.
    28. Approved merge triggers build/package workflow.
    29. Deploy DEV automatically; promote to UAT/DEMO after checks.
    30. PROD deployment requires explicit manual approval and release checklist.

### 13.3. Terraform
Use Terraform Community Edition for Infrastructure as Code. Terraform configuration is stored in GitHub. GitHub Actions executes plan/apply workflows using environment-specific state and least-privilege deployment identities. Protect state files because they may contain sensitive infrastructure metadata; use a remote backend with access controls and locking where supported by the selected backend.
- No paid Terraform subscription is required for the initial Community Edition workflow.
- Review Terraform plans before apply, especially for destructive changes.
- Separate state/configuration by environment.
- Do not store secrets in Terraform source or commit state to a public repository.
- Google Cloud resource charges still apply independently of Terraform licensing.

### 13.4. Release and Rollback
- Prefer backward-compatible database and API changes.
- Use expand/migrate/contract for schema changes that must coexist with old application versions.
- Keep previous known-good application revision available for rollback.
- Database rollback may require a forward fix or restore; do not assume every migration can be reversed safely.
- Run smoke tests after deployment and monitor error/latency signals.

## 14. Observability and Operations

| Concern | Technology / mechanism |
| --- | --- |
| Backend logs | Google Cloud Logging; structured JSON logs. |
| Infrastructure metrics | Google Cloud Monitoring. |
| Application exceptions | Sentry. |
| API performance | Cloud Monitoring metrics and request latency. |
| Mobile crashes | Sentry SDK, subject to platform support/configuration. |
| Alerts | Cloud Monitoring alert policies and notification channels. |
| Correlation | Request/correlation IDs across API, tasks and provider interactions. |

### 14.1. Key Operational Signals
- API availability, request count, error rate and latency percentiles.
- Cloud Run instance count, CPU/memory, restarts and concurrency.
- Cloud SQL CPU, storage, connections, query latency and connection exhaustion.
- Cloud Tasks queue depth, age of oldest task, retry count and dispatch failures.
- Outbox pending count and oldest unprocessed event.
- Payment webhook failures, unmatched payments and reconciliation backlog.
- Push/SMS delivery failures and invalid device tokens.
- Admission/enrollment workflow failures and report generation failures.

### 14.2. Incident Response
    31. Alert identifies environment, service, severity and correlation reference.
    32. On-call/assigned engineer assesses impact and scope.
    33. Containment actions are taken without compromising data integrity.
    34. Use runbooks to retry, replay, rollback or restore where appropriate.
    35. Record root cause, customer impact, resolution and follow-up actions.
    36. Notify school according to severity and agreed communication process.

## 15. Backup, Disaster Recovery and Availability

### 15.1. Availability
Target availability is 99.5% measured monthly. Planned maintenance should be communicated and documented; whether it is excluded from an SLA must be defined contractually. 99.5% permits approximately 3 hours 36 minutes of downtime in a 30-day month.

### 15.2. Backup and Recovery

| Control | Target / requirement |
| --- | --- |
| Automated backup | Daily Cloud SQL backups. |
| Point-in-time recovery | Enable where supported and budgeted; validate recovery window. |
| Retention | 30-day target; confirm exact Cloud SQL configuration and cost. |
| RPO | 24 hours maximum target; PITR can support a tighter actual point. |
| RTO | 8 hours target. |
| Restore testing | Test restoration before production and periodically thereafter. |
| File recovery | Cloud Storage retention/versioning strategy to be selected and tested. |
| Recovery documentation | Runbook includes access, restore order, validation and school communication. |

Important  Backups are not proven until restore is tested. Final retention, PITR window, cross-region strategy and cost must be validated against the chosen GCP region and production budget.

### 15.3. High Availability Boundaries
The 99.5% target is an application-level objective, not a guarantee supplied automatically by selecting managed services. Cloud Run, Cloud SQL configuration, region selection, quotas, deployment practices, external providers and operational response all affect actual availability.

## 16. Testing Strategy

| Test level | Scope |
| --- | --- |
| Unit tests | Domain services, validation, permission policies, calculations and state transitions. |
| Integration tests | NestJS modules with PostgreSQL and provider adapters mocked or sandboxed. |
| API tests | Authentication, authorization, validation, pagination, error handling and contract behavior. |
| Web E2E | Critical Admin Web flows: admissions, student management, fees, attendance, exams and reports. |
| Mobile tests | Parent and Teacher critical journeys, token expiry, offline/poor-network behavior and notifications. |
| Security tests | RBAC bypass, parent-child isolation, teacher assignment isolation, file access, rate limits and secret exposure. |
| Performance tests | Concurrent login, admission, attendance, fee and report workloads. |
| Recovery tests | Database restore, outbox replay, task retry and failed enrollment recovery. |

### 16.1. Performance and Load Testing
- Use representative synthetic data for approximately 2,500 students.
- Model concurrent users and peak-time patterns, not only total row count.
- Test login, admissions, attendance, fee payment, dashboards and report cards.
- Measure p50/p95/p99 latency, throughput, error rate and database resource usage.
- Test bursts (e.g., results publication and fee deadline periods).
- Use results to size Cloud Run, Cloud SQL, pooling and indexes.
- Stress test to find saturation and define safe limits.

### 16.2. Acceptance Gates
- All P0 workflows pass agreed functional and security tests.
- No unresolved critical/high severity defects without explicit risk acceptance.
- Performance targets met or exceptions formally accepted.
- Backup restore and failure-recovery tests pass.
- School UAT sign-off is recorded.

## 17. Data Migration and Go-Live

### 17.1. Migration Approach
    37. Collect school-approved exports and current forms; no assumption of direct Edisapp integration.
    38. Provide standardized Excel templates and data dictionary during migration preparation.
    39. School maps and validates source data; team validates format, required fields and referential consistency.
    40. Run a dry import into UAT/DEMO and produce validation/reconciliation reports.
    41. Resolve duplicates and exceptions with school approval; do not auto-merge students.
    42. School signs off on counts and sample records before production import.
    43. Perform final controlled import and verify counts, balances and critical relationships.

### 17.2. Production Go-Live Checklist
- All P0 requirements implemented and tested.
- Security checks completed.
- Data migration validated and approved by school.
- School UAT completed and sign-off received.
- Payment and notification integrations tested.
- Backup and restoration procedure tested.
- Monitoring and alerting enabled.
- Performance and load testing completed.
- Staff training and onboarding completed.
- Support ownership, incident process, pricing and data/IP agreements documented.
- Production infrastructure provisioned separately from demo.

### 17.3. Support Model
School ERP coordinator(s) are first-line support for user questions and basic operational triage. The product team handles product defects, platform incidents and engineering support according to the agreed support model. Production severity definitions, response targets and escalation contacts must be contractually agreed.

## 18. Implementation Roadmap

| Phase | Main outcomes | Exit criteria |
| --- | --- | --- |
| 0. Foundation | Repositories, coding standards, GCP projects, Terraform, DEV environment, CI/CD skeleton. | Repeatable DEV deploy; secrets and IAM configured. |
| 1. Core platform | Firebase auth, ERP user mapping, RBAC foundation, audit, API conventions, shared frontend shell. | Authenticated role-scoped API and application shells. |
| 2. School foundation | Academic years, classes, sections, subjects, staff and student/guardian foundations. | School structure and account lifecycle verified. |
| 3. Admissions | Online/offline applications, documents, review, corrections, approval, waitlist and payment linkage. | End-to-end admission UAT. |
| 4. Finance | Fee setup, payment gateway, offline payments, receipts, refunds and reconciliation. | Payment integrity and finance UAT. |
| 5. Academic operations | Attendance, timetable, homework, examinations, marks and report cards. | Teacher/parent/admin critical flows pass. |
| 6. Communication and reporting | Push/SMS, announcements, exports and operational reports. | Notification delivery and reports validated. |
| 7. Hardening | Load/security/recovery tests, monitoring, migration rehearsal and staff training. | Formal school UAT and go-live approval. |
| 8. Production | Separate production infrastructure, approved data migration and controlled launch. | School sign-off and operational handover. |

Sequencing note  The roadmap is a dependency-oriented starting point. Detailed sprint planning, estimates and release sequencing are outside this SDD and should be refined after Database Design and API Design.

## 19. Architecture Decision Register
The following register consolidates the decisions explicitly discussed and approved. Some related sub-decisions are grouped into one register item for readability. Where a decision remains provisional, that status is shown rather than presented as final.

| ID | Decision | Status | Summary |
| --- | --- | --- | --- |
| ADR-01 | Single-school product scope for demo | Confirmed | No multi-tenancy initially; revisit SaaS readiness after school confirmation. |
| ADR-02 | Three independent frontend apps | Confirmed | Admin Web, Parent App and Teacher App. |
| ADR-03 | Backend architecture | Confirmed | One NestJS modular monolith. |
| ADR-04 | Authentication provider | Confirmed | Firebase Authentication for all user categories. |
| ADR-05 | Module communication | Confirmed | One backend repository; modules communicate through exported services, not each other's repositories. |
| ADR-06 | API architecture | Confirmed | One shared REST API, HTTPS, /api/v1. |
| ADR-07 | Cloud platform | Confirmed | Google Cloud Platform; cloud-hosted demo. |
| ADR-08 | Database technology | Confirmed | PostgreSQL + Prisma + optimized SQL. |
| ADR-09 | Cloud SQL connectivity | Confirmed | Cloud SQL Connector / supported Cloud Run integration; validate exact driver/pooling setup. |
| ADR-10 | File storage | Confirmed | Private GCS buckets and short-lived signed URLs. |
| ADR-11 | Mobile push | Confirmed | Expo Push Service for Parent and Teacher apps. |
| ADR-12 | Background processing | Confirmed | Hybrid: request path for lightweight work; Cloud Tasks; Scheduler; Jobs only when justified. |
| ADR-13 | Caching / Redis | Confirmed checkpoint | No Redis in demo; mandatory evaluation before production. |
| ADR-14 | Account provisioning | Confirmed | Staff/admin accounts created by authorized school admin. |
| ADR-15 | Guardian linking | Confirmed | School-controlled guardian/student linking; primary guardian login in V1. |
| ADR-16 | Payment verification | Confirmed | Server-side signed webhook verification and idempotency. |
| ADR-17 | Encryption approach | Confirmed | TLS in transit, cloud encryption at rest, selective application-level encryption for sensitive fields. |
| ADR-18 | Terraform | Confirmed | Terraform Community Edition; GitHub Actions execution. |
| ADR-19 | Monitoring | Confirmed | Cloud Logging + Cloud Monitoring + Sentry. |
| ADR-20 | Scalability | Confirmed | Cloud Run autoscaling, pooling, indexes, pagination; modular monolith. |
| ADR-21 | API versioning | Confirmed | Backward-compatible /api/v1; new major version only for breaking changes. |
| ADR-22 | API documentation | Confirmed | Swagger/OpenAPI integrated with NestJS. |
| ADR-23 | Consistency and recovery | Confirmed | Transactions, idempotency, durable tasks and workflow recovery. |
| ADR-24 | Transactional Outbox | Confirmed | Business data and outbox event saved atomically. |
| ADR-25 | Independent deployments | Confirmed | Admin Web, backend and two mobile apps release independently. |
| ADR-26 | Environment isolation | Confirmed | Separate DEV, UAT/DEMO and PROD data/resources/secrets/service accounts. |
| ADR-27 | Go-live approval | Confirmed | Formal readiness checklist and school sign-off. |
| ADR-28 | Performance testing | Confirmed | Concurrent load tests against representative 2,500-student dataset. |
| ADR-29 | Availability target | Confirmed | 99.5% monthly target and monitoring. |
| ADR-30 | Maintenance | Confirmed | Prefer no downtime; planned maintenance outside school hours with rollback. |
| ADR-31 | Technical documentation | Confirmed | Architecture, DB, API, deployment, security, recovery, runbooks and ADRs. |
| ADR-32 | Code quality | Confirmed | TypeScript strict, ESLint/Prettier, tests, PR review and protected branches. |
| ADR-33 | SDD scope | Confirmed | Architecture only; detailed database and API designs are separate documents. |

### 19.1. Product / Workflow Constraints Carried from PRD
- Online and staff-entered offline admissions share one workflow.
- Admission fee is payable only after approval; manual waitlist and capacity warnings; no automatic allocation.
- Parent app: one primary guardian login per student; one guardian can manage multiple linked children; no student login.
- Teacher app: assigned classes/subjects, attendance, homework creation, timetable view, marks entry and announcements.
- Admin modules are P0; RBAC is module/action level with record scoping.
- Student ID permanent/system-generated; Admission Number follows school convention; roll number is class/section/year scoped.
- Historical academic and financial records are preserved through promotion, transfer, retention and withdrawal.
- Student health/emergency information receives restricted access.
- Exam formats/grading configurable; exact school rules remain pending.
- Push and SMS mandatory for specified critical events; email P1; WhatsApp P2.
- Reports include student, fee, attendance, admission and result/report-card exports in Excel/PDF formats.
- DEV/UAT/PROD, daily backup, PITR if available, RPO 24h and RTO 8h are baseline operational requirements.

## 20. Risks, Open Items and Production Checkpoints

| Item | Status | Required action / owner |
| --- | --- | --- |
| Redis | Mandatory pre-production checkpoint | Measure cache/rate-limit needs after demo; size and cost only after workload evidence. Engineering. |
| Payment gateway fee policy | Demo decided; production approval required | Demo does not pass gateway charges to families. Confirm live settlement and gateway fee policy. Product + school. |
| Examination grading | Demo sample only; production approval required | Obtain school-specific ICSE and younger-class grading rules, formulas and report-card samples. Academic team. |
| SMS provider | Mock in demo; production selection pending | Select provider, sender ID/template/consent and delivery receipt support. Product/engineering. |
| Staff Firebase configuration | Demo baseline specified; production security review required | Demo uses Firebase email/password for staff and MFA for Super Admin. Review invitation, verification, password, recovery and MFA policies for production. Engineering/security. |
| Cloud SQL pooling | Implementation detail pending | Validate Prisma driver/connector, pool sizing and Cloud Run concurrency. Backend/DevOps. |
| Backup retention/PITR cost | Pending validation | Select exact backup retention, PITR window, region and restore test plan. DevOps. |
| Production sizing | After load test | Set Cloud Run min/max instances, concurrency, Cloud SQL tier and quotas. DevOps. |
| Admission forms / exports | Awaiting school | Collect current forms, sample documents, source exports and mapping approval. School/product. |
| Legal/data agreements | Pending | Document data ownership, IP, confidentiality, support, pricing, UAT and termination/decline-to-launch terms. Business/legal. |
| Data retention and privacy | Demo cleanup set; production approval pending | Clear demo data/files within 30 days after demo; confirm legal retention, consent, deletion and access procedures for minors' data. School/legal. |
| Email / WhatsApp | Future/P1-P2 | Select providers only when prioritized; retain adapter architecture. |

### 20.1. Mandatory Redis Checkpoint
Do not forget before production  Redis is intentionally absent from the demo. Before production architecture sign-off, explicitly assess whether caching, distributed rate limiting, session-like ephemeral coordination or hot-read workloads justify Redis. Record the measured need, chosen service/tier, cost, security, failure behavior and operational owner. Do not add Redis automatically without a use case, but do not skip this checkpoint.

### 20.2. Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| Trial credits expire or are insufficient | Monitor budget/alerts; keep demo resource footprint small; prepare a separate production cost model. |
| Poor source data quality | Template validation, dry runs, school sign-off and reconciliation. |
| Payment callback duplicates/delays | Signature verification, idempotency, durable state and reconciliation. |
| Cloud Run autoscaling overwhelms DB connections | Pool limits, concurrency tuning, load tests and Cloud SQL monitoring. |
| Unauthorized access to child data | Backend record-level authorization tests, audit and security review. |
| Notification provider outage | Queue, retry, delivery status and operational replay. |
| School grading/fee policies differ from demo assumptions | Treat API v1.4 values as synthetic-data demo defaults; confirm production policy before enabling live records or charges. |
| Architecture scope creep | Maintain P0/P1/P2 prioritization and ADR change control. |

## Appendix A – Companion design documents

| Companion document | Contents intentionally not specified here |
| --- | --- |
| Database Design Document v1.3 | Detailed entities, tables, columns, relationships, constraints, indexes, data lifecycle and transaction rules. |
| ER Diagrams v1.2 | Logical Mermaid ERDs derived from the DDD. |
| API Design Document v1.4 | Endpoint inventory, request/response contracts, authorization, validation, errors and integrations. |

## Appendix B – Glossary

| Term | Meaning |
| --- | --- |
| RBAC | Role-Based Access Control. |
| ERP | Enterprise Resource Planning; here, the school management platform. |
| PITR | Point-in-Time Recovery. |
| RPO | Recovery Point Objective; acceptable data-loss window. |
| RTO | Recovery Time Objective; target time to restore service. |
| Outbox | Database-backed record of events committed atomically with business data. |
| Idempotency | Processing the same operation/event more than once without duplicate effects. |
| Signed URL | Time-limited URL granting a specific object operation. |
| UAT | User Acceptance Testing. |
| IaC | Infrastructure as Code. |
| ADR | Architecture Decision Record. |

## Appendix C – Approval
This document is the system architecture baseline for implementation. The companion DDD, ER Diagrams and API Design documents are available at the versions listed in Appendix A. Material architecture changes require review, an ADR and a corresponding document revision.

| Approval item | Status |
| --- | --- |
| Consolidated architecture review | Approved by user |
| System Design / Database Design / API Design separation | Confirmed |
| Redis production checkpoint | Mandatory |
| Implementation baseline | SDD v1.3, DDD v1.3, ER Diagrams v1.2 and API Design v1.4 |



## Appendix D – End-to-end workflow cross-reference

The workflow requirements are maintained in the PRD, the architecture-level flows in Section 10, transaction/lifecycle rules in DDD Appendix D, and route contracts in the API Design Document. This appendix is an index; it does not duplicate those contracts.

| Workflow | Product requirements | SDD architecture flow | DDD lifecycle | API contract |
|---|---|---|---|---|
| Admission and conversion | PRD 3.1–3.2 | 10.1–10.3 | DDD D.1 | API 4.3, 4.4 |
| Student profile changes | PRD 3.2 | 10.7 | DDD D.11 | API 4.4 |
| Academic year, promotion, retention and withdrawal | PRD 3.7, 3.12 | 10.3, 10.7 | DDD D.12 | API 4.4 |
| Staff attendance and leave | PRD 3.5, 3.13 | 7.3, 10.7 | DDD D.11 | API 4.2, 4.7 |
| Fee setup, collection, refunds and reconciliation | PRD 3.11 | 10.2 | DDD D.4–D.5 | API 4.5–4.6 |
| Student attendance and correction | PRD 3.13 | 10.4 | DDD D.6 | API 4.7 |
| Examinations and report cards | PRD 3.8 | 10.5 | DDD D.7 | API 4.8 |
| Timetable, homework, announcements and calendar | PRD 3.9–3.10, 3.15 | 10.6 | DDD D.8–D.10 | API 4.9–4.10 |
| Files, imports, dashboards, reports and exports | PRD 3.16–3.17, 7 | 9.2, 10.6, 17.1 | DDD D.10, D.13 | API 4.11–4.12 |
| Deployment and environment promotion | PRD 5.3, 8 | 12–14, 17 | DDD §8 | Not applicable; API does not define deployment operations |

Provider selection and school-specific policy decisions remain governed by the open-decision registers in the PRD, SDD, DDD and API Design Document.

## Appendix E – Cross-workflow implementation invariants

- Identity is stable: a student is created once; annual enrollment and placement history are separate records.
- Admission conversion is one transaction and is idempotent; lock the application and verify approval and required verified admission payment before conversion.
- Payment truth comes from a verified provider webhook or reconciliation, not the browser return URL. Persist provider event IDs uniquely and process them repeat-safely.
- Fee allocations use FIFO against oldest outstanding installments under row locks. Admission application payments are not student-fee allocations.
- Published report cards are immutable snapshots. A correction creates a new version rather than overwriting a published snapshot.
- Parent V1 homework is view-only; homework submission and grading of submissions are excluded.
- Files remain private in GCS. Persist object keys and metadata, not permanent signed URLs; authorize each download and issue short-lived URLs.
- Notification delivery is tracked per recipient and channel; a push token is not required for SMS or email delivery.
- DEV, UAT/DEMO and PROD are isolated. Redis is excluded from demo and must be explicitly evaluated before production.
- Cross-module writes are coordinated by the owning NestJS module; use outbox/background processing for reliable external side effects.

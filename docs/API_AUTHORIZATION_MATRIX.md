# API Authorization Matrix

**Status:** V1 demo baseline; use synthetic data only  
**Purpose:** Consolidate role, permission, record-scope, and sensitive-field rules stated across the PRD, SDD, DDD, API Design, Development Guidelines, and current admin-web RBAC.  
**Authority:** Seed role grants and field scopes in this matrix are normative for `API_DESIGN.md` v1.4 demo behavior. They do not approve production access policy.

**Implementation status:** The backend loads effective permission codes from ERP role joins and has a global deny-by-default action guard. `/me` explicitly allows an authenticated active user. Admissions routes declare permissions, enforce lifecycle transitions, and write audit events transactionally. Public application submission is limited to five requests per IP per hour by a single-process demo limiter. Record/field policies for later slices, distributed rate limits, and remaining domain audit events are still pending.

## 1. Authorization decision order

For every protected request, the backend should evaluate these checks in order. A successful check at one layer does not grant access at the next layer.

| Check | Question | Source-backed rule |
| --- | --- | --- |
| Authentication | Is the caller a verified, active ERP user? | Verify the Firebase ID token, resolve its UID to an active ERP user, and reject unknown/disabled users. Never infer an ERP role from client-supplied data. |
| Action permission | Can this user perform this operation? | Require the route's named permission in addition to the user's assigned role permissions. Deny by default. |
| Record scope | Can the user access this specific record? | Check the guardian-child link, teacher assignment, applicant ownership, staff relationship, or other applicable scope on every request. |
| Field scope | Which fields may be read or changed? | Return only necessary fields; accept allow-listed DTO fields. Apply stricter controls to health, emergency, financial, ownership, status, and approval fields. |

These checks must be enforced in the backend. Frontend route guards and hidden controls support usability only.

## 2. Role scope consolidated from the source documents

This table summarizes broad responsibilities. Section 5 grants the exact API permissions for the demo; record scope still applies.

| Role | Demo scope | Record scope / constraints |
| --- | --- | --- |
| Super Admin (`super_admin`) | All documented route permissions, user/role administration, configuration and audited overrides. | School-wide record scope. Sensitive reads and all privileged changes are audited. Only a separately controlled Super Admin may assign this role. |
| Principal (`principal`) | School-wide read, admission decisions, refund approval, attendance/leave correction approval, and publication oversight. | School-wide scope for granted modules; no role/permission administration. Sensitive health access is audited. |
| Admission Staff (`admission_staff`) | Applications, document verification, admission decisions/payment intent, conversion, capacity view and admission reports. | All demo applications; only admission-required fields/documents. Student/enrollment creation is allowed only through conversion. |
| Accountant (`accountant`) | Fee structures/assignment, payment review/reconciliation, refund requests and finance reports. | Financial fields and minimum student identity needed for collection; no health, emergency, marks or unrelated guardian contacts. |
| Academic Coordinator (`academic_coordinator`) | Academic setup, teaching assignments, attendance corrections, staff leave, exams/results review, timetable, homework and academic reports. | School academic records; students limited to academic fields; no health data by default. |
| Teacher (`teacher`) | Assigned-class attendance, marks entry/submission, timetable, homework and class-scoped announcements. | Active assigned classes/subjects and their students only; may view emergency contact only when needed, never medical notes in the demo. |
| Parent / Guardian (`parent`) | Linked-child fees, payments, attendance, published results, timetable, published homework, announcements and profile-change requests. | Only verified `student_guardians` links; sees own contact details and linked-child fields. Cannot access another guardian's private contact details. |
| Other Staff (`staff`) | Own leave requests and own staff-attendance records only. | Self-only scope. No module access by default; extra grants require Super Admin assignment and audit. |

## 3. Module-level authorization baseline

The following scope rules apply to all grants in Section 5. Production policy may differ and must be approved before live use.

| Capability | Demo policy | Mandatory scope / restriction |
| --- | --- | --- |
| User/role administration | Super Admin only; role mappings cannot be self-assigned. | Audit before/after values; a non-Super-Admin cannot create or grant Super Admin. |
| Admissions | Admission Staff handles applications and conversion; Principal shares decision permissions. | Public applicants only submit; anonymous status lookup/draft resume are disabled. Documents require parent-resource authorization and scan pass. |
| Student records | Admission Staff handles conversion; Academic Coordinator manages academic placement; Principal/Super Admin have granted school-wide access. | Direct create only through conversion; Guardian sees linked children; Teacher sees assigned students; Accountant gets minimum identity/fee fields. |
| Sensitive student fields | `students.health.read` for Principal, Super Admin and linked Guardian; `students.emergency.read` for those roles plus assigned Teacher. | Health/emergency fields are excluded from list/search by default; every sensitive read is audited. No health-field writes in demo. |
| Fees/refunds | Accountant manages fees and may request refunds; Parent/Payer may request own refund; Principal approves all refunds. | Parent/payer scope; server-calculated amount; no excess credit; refund cap is eligible captured funds. |
| Attendance/leave | Teacher marks assigned-class attendance; teacher/guardian may request correction in own scope; Principal approves corrections and staff leave. | Teacher assignment and guardian-child checks apply. Leave is self-request only and approval is audited. |
| Exams/results | Teacher writes/submits assigned-subject marks; Academic Coordinator reviews/approves/publishes. | Guardian sees published snapshots for linked child only; Accountants do not receive marks permissions. |
| Timetable/homework | Academic Coordinator manages/publishes timetables; assigned Teacher manages/publishes homework and class announcements. | Parent reads only published timetable/homework and authorized audience announcements. |
| Reports/exports | Principal has school-wide reports; Accountant finance reports; Academic Coordinator academic reports; Admission Staff admissions reports. | Reauthorize each query and every download; exports inherit the same field and record scopes and are audited. |
| Audit/files/notifications | Audit is server-generated and append-only; files use parent-resource scopes; notifications/device tokens are own-user only. | Do not expose secrets or signed URLs; quarantined files are not downloadable. |
| Capacity/public intake | Advisory capacity only; no reservations or automatic decisions. | Anonymous intake is rate-limited; status lookup requires an authenticated linked account and is disabled in the demo. |

## 4. Permission catalog and frontend alignment

| Finding | Evidence | Demo integration action |
| --- | --- | --- |
| Demo role-to-permission matrix | API Design v1.4 links this matrix as the demo seed policy; DDD defines the RBAC join tables. | Implement Section 5 grants for demo; require school approval before production. |
| Frontend uses a hard-coded UI matrix | `apps/admin-web/src/shared/rbac/permissions.ts` labels its matrix “MVP permission matrix — refine per school requirements.” | Keep the frontend matrix as presentation only; align it to backend `/me` permissions during frontend integration. |
| `staff` role alignment | PRD/frontend include Other Staff; API v1.4 and DDD v1.3 seed `staff`. | `staff` has own leave/attendance access only by default; no implicit module grants. |
| Multiple roles are allowed in DDD, single role in admin-web | DDD `user_roles` permits multiple roles; API Design v1.4 defines union of active-role grants. | Update frontend profile types to `roles[]` and `permissions[]`; display all roles or a primary label. Record/field scopes remain independent. |
| Role administration can change authorization itself | API includes `PUT /roles/{roleId}/permissions`. | Super Admin only, no self-grants, no non-Super-Admin Super Admin assignment, audit before/after mappings. |
| Sensitive fields need separate grants | Health and emergency visibility are defined in Section 3. | Add `students.health.read` and `students.emergency.read` as field-level checks; keep fields out of lists/search unless the caller has the field permission. |

## 5. V1 demo role-permission seed matrix

Use these exact grants to seed `role_permissions`. Super Admin's `*` means every named permission in the API catalogue, including the field-level permissions below; it does not bypass authentication, record scope, field scope, workflow checks, or audit.

### Super Admin (`super_admin`)

`*` — all documented API permissions. Only another controlled Super Admin may assign this role. Every privileged action and sensitive-data read is audited.

### Principal (`principal`)

`dashboard.read`, `users.read`, `staff.read`, `academic.read`, `admissions.read`, `admissions.approve`, `admissions.decide`, `admissions.capacity.read`, `students.read`, `students.update`, `students.withdraw`, `students.health.read`, `students.emergency.read`, `guardians.read`, `enrollments.read`, `fees.read`, `payments.read`, `refunds.approve`, `attendance.read`, `attendance.correct.approve`, `staff-attendance.read`, `staff-leave.read`, `staff-leave.approve`, `exams.read`, `marks.read`, `reports.read`, `reports.fees.read`, `reports.students.read`, `reports.attendance.read`, `reports.admissions.read`, `reports.exams.read`, `reports.staff-attendance.read`, `reports.staff.read`, `timetable.read`, `homework.read`, `announcements.read`, `announcements.create`, `announcements.publish`, `calendar.read`, `calendar.manage`, `exports.create`, `exports.read`, `files.read`, `profile-changes.read`, `profile-changes.review`.

Principal cannot manage users/roles, fee structures, academic configuration, or timetable publication in the demo. Refund, leave, attendance-correction and admission approval actions are single-approver workflows.

### Admission Staff (`admission_staff`)

`dashboard.read`, `admissions.create`, `admissions.read`, `admissions.manage`, `admissions.submit`, `admissions.review`, `admissions.approve`, `admissions.decide`, `admissions.payment`, `admissions.convert`, `admissions.capacity.read`, `students.read`, `students.create`, `guardians.read`, `guardians.manage`, `enrollments.read`, `enrollments.manage`, `files.upload`, `files.read`, `reports.admissions.read`, `exports.create`, `exports.read`, `calendar.read`.

Application and file access is limited to the admission workflow. `students.create` and `enrollments.manage` are accepted only through approved conversion/import flows.

### Accountant (`accountant`)

`dashboard.read`, `students.read`, `fees.read`, `fees.manage`, `fees.assign`, `payments.read`, `payments.reconcile`, `refunds.request`, `reports.read`, `reports.fees.read`, `exports.create`, `exports.read`, `files.read`.

Student records are restricted to identity and fee-related fields. Accountant cannot read health/emergency fields, attendance details, marks, or unrelated guardian contacts.

### Academic Coordinator (`academic_coordinator`)

`dashboard.read`, `academic.read`, `academic.manage`, `staff.read`, `teaching.read`, `teaching.manage`, `staff-leave.read`, `students.read`, `enrollments.read`, `enrollments.manage`, `enrollments.transfer`, `attendance.read`, `exams.read`, `exams.manage`, `marks.read`, `reports.read`, `reports.publish`, `reports.students.read`, `reports.attendance.read`, `reports.exams.read`, `reports.staff-attendance.read`, `staff-attendance.read`, `staff-attendance.manage`, `staff-attendance.correct`, `timetable.read`, `timetable.manage`, `timetable.publish`, `timetable.substitute`, `homework.read`, `homework.update`, `announcements.read`, `announcements.create`, `announcements.publish`, `calendar.read`, `calendar.manage`, `exports.create`, `exports.read`, `files.read`, `profile-changes.read`, `profile-changes.review`.

Academic Coordinator can publish final results and timetables; teachers cannot. No health/emergency field permission is granted by default.

### Teacher (`teacher`)

`dashboard.read`, `teaching.read`, `students.read`, `students.emergency.read`, `enrollments.read`, `staff-leave.read`, `staff-leave.request`, `staff-attendance.read`, `staff-attendance.correct`, `attendance.read`, `attendance.mark`, `attendance.correct.request`, `exams.read`, `marks.read`, `marks.write`, `marks.submit`, `timetable.read`, `homework.read`, `homework.create`, `homework.update`, `homework.publish`, `announcements.read`, `announcements.create`, `announcements.publish`, `calendar.read`, `files.upload`, `files.read`.

All student, attendance, marks, timetable, homework, announcement, and file permissions are limited to active teaching assignments. `students.emergency.read` is limited to assigned students; medical notes are not visible.

### Parent / Guardian (`parent`)

`dashboard.read`, `admissions.submit`, `admissions.payment`, `students.read`, `students.health.read`, `students.emergency.read`, `guardians.read`, `enrollments.read`, `profile-changes.request`, `profile-changes.read`, `fees.read`, `payments.create`, `payments.read`, `refunds.request`, `attendance.read`, `attendance.correct.request`, `reports.read`, `timetable.read`, `homework.read`, `announcements.read`, `calendar.read`, `files.upload`, `files.read`.

All child and payment access is limited to verified linked children and the authenticated payer. Health/emergency access is limited to their own linked children. Public application submission is separate from these authenticated permissions; anonymous status lookup is disabled for the demo.

### Other Staff (`staff`)

`staff-leave.read`, `staff-leave.request`, `staff-attendance.read`, `staff-attendance.correct`.

Each permission is self-only. Additional module permissions are assigned individually by Super Admin when required and audited.

### Field-level rules

- `students.health.read`: Super Admin, Principal, and the verified Guardian of that student.
- `students.emergency.read`: Super Admin, Principal, the verified Guardian, and a Teacher with an active assignment to that student.
- No demo role may write health or emergency fields through a general student DTO. Changes use the approved profile-change workflow; final approval applies the field allow-list.
- Exclude health/emergency fields from student lists, searches, dashboards, reports, and exports unless the caller has the matching field permission and a valid record scope.

## 6. Required rules for the backend implementation

1. Load roles and permissions from the ERP database after Firebase identity verification; do not authorize based on frontend state or a client-supplied role.
2. Use deny-by-default route guards plus resource policy checks. Every ID from a request must be checked against the caller's permitted record scope.
3. Use explicit request/response DTO allow-lists. Never permit clients to set actor/owner IDs, role assignments, payment state/amount, approval fields, or protected student fields unless a named workflow allows it.
4. Apply field filtering to responses as well as writes. List, search, dashboard, report, and export endpoints need the same restrictions as detail endpoints.
5. Treat public intake/status and webhook endpoints as separate trust paths with narrow payloads, abuse controls, and no ERP role assumptions.
6. Audit account/role changes, admissions decisions, financial changes, attendance corrections, marks/publication, sensitive data access where required, exports, and file verification/download actions according to the approved policy.
7. Add authorization acceptance cases for every role, record scope, and sensitive field. At minimum, verify unrelated guardian child IDs, unassigned teacher classes/subjects, finance-only access, unpublished academic data, and export/file URLs.

## 7. Source files reviewed

- `docs/PRD.md` — user roles and product responsibilities
- `docs/SYSTEM_DESIGN.md` — authentication, authorization, role scope, sensitive fields, and account lifecycle
- `docs/DATABASE_DESIGN.md` — users, guardians, roles, permissions, and user-role/role-permission relationships
- `docs/API_DESIGN.md` — route-level permission and scope requirements
- `docs/DEVELOPMENT_GUIDELINES.md` — backend trust boundary and access-control implementation guidance
- `apps/admin-web/src/shared/types/roles.ts`
- `apps/admin-web/src/shared/rbac/permissions.ts`
- `apps/admin-web/src/shared/rbac/usePermission.ts`

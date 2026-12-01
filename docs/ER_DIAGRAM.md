# School Management ERP — Entity Relationship Diagrams

- **Document:** Logical ERD reference
- **Source baseline:** School Management ERP Database Design Document v1.3
- **Database:** PostgreSQL
- **ORM:** Prisma
**Diagram format:** Mermaid `erDiagram`

> **Important:** These are logical domain ERDs transcribed from the v1.3 database design baseline. They are intended for design discussion and implementation planning. They are not generated from a live Prisma schema or PostgreSQL database. Before production, validate every foreign key, column, nullability rule, index, constraint, and delete behavior against the reviewed Prisma schema and migrations.

## How to use this file

- Open this Markdown file in a Mermaid-compatible Markdown viewer (for example, GitHub).
- Each domain has its own Mermaid ER diagram to keep the diagrams readable.
- `||--o{` means one-to-many; `||--o|` means one-to-zero-or-one; `}o--o{` means many-to-many only where an explicit junction table is shown.
- Primary keys are marked `PK`; foreign keys are marked `FK`; composite keys are marked `PK, FK`.
- A nullable FK is labelled `FK (nullable)` in the entity attribute.
- Relationship labels describe the logical relationship, not necessarily the full business rule.

## Domain index

1. [D1 — Identity, access, guardians and enrollment](#d1--identity-access-guardians-and-enrollment)
2. [D2 — Admissions and academic structure](#d2--admissions-and-academic-structure)
3. [D3 — Staff and teaching assignments](#d3--staff-and-teaching-assignments)
4. [D4 — Fees, installments and payments](#d4--fees-installments-and-payments)
5. [D5 — Attendance](#d5--attendance)
6. [D6 — Exams, grading and report cards](#d6--exams-grading-and-report-cards)
7. [D7 — Timetable, homework and attachments](#d7--timetable-homework-and-attachments)
8. [D8 — Announcements, notifications, calendar, files, audit, imports and exports](#d8--announcements-notifications-calendar-files-audit-imports-and-exports)

---

## D1 — Identity, access, guardians and enrollment

```mermaid
erDiagram
    users {
        uuid id PK
        varchar firebase_uid UK
        varchar email
        varchar phone
        varchar display_name
        varchar account_status
    }
    guardians {
        uuid id PK
        uuid user_id FK
        varchar full_name
        varchar relationship
        varchar verification_status
    }
    students {
        uuid id PK
        varchar student_id UK
        varchar admission_number UK
        uuid admission_application_id FK
        varchar status
    }
    student_guardians {
        uuid id PK
        uuid student_id FK
        uuid guardian_id FK
        boolean is_primary_login
        boolean is_primary_contact
    }
    student_enrollments {
        uuid id PK
        uuid student_id FK
        uuid academic_year_id FK
        uuid class_section_id FK
        varchar roll_number
        varchar status
    }
    student_enrollment_placements {
        uuid id PK
        uuid student_enrollment_id FK
        uuid class_section_id FK
        date effective_from
        date effective_to
    }
    student_profile_change_requests {
        uuid id PK
        uuid student_id FK
        uuid requested_by_user_id FK
        jsonb requested_changes
        varchar status
        uuid reviewed_by_user_id FK
        datetime reviewed_at
    }
    student_lifecycle_events {
        uuid id PK
        uuid student_id FK
        uuid source_enrollment_id FK
        uuid destination_enrollment_id FK
        varchar event_type
        date effective_date
        varchar reason
        uuid created_by FK
    }
    roles {
        uuid id PK
        varchar code UK
        varchar name
    }
    permissions {
        uuid id PK
        varchar code UK
        varchar module
        varchar action
    }
    user_roles {
        uuid user_id PK, FK
        uuid role_id PK, FK
    }
    role_permissions {
        uuid role_id PK, FK
        uuid permission_id PK, FK
    }

    users ||--o| guardians : "login profile"
    users ||--o{ user_roles : "assigned roles"
    roles ||--o{ user_roles : "role assignments"
    roles ||--o{ role_permissions : "grants"
    permissions ||--o{ role_permissions : "included in"
    guardians ||--o{ student_guardians : "linked to"
    students ||--o{ student_guardians : "has guardians"
    students ||--o{ student_enrollments : "annual enrollments"
    student_enrollments ||--o{ student_enrollment_placements : "placement history"
    students ||--o{ student_profile_change_requests : "profile change requests"
    users ||--o{ student_profile_change_requests : "requests/reviews"
    students ||--o{ student_lifecycle_events : "lifecycle history"
    student_enrollments o|--o{ student_lifecycle_events : "source/destination enrollment"
    users ||--o{ student_lifecycle_events : "records decision"
```

**Key integrity rules**

- A guardian profile may exist without a login; `guardians.user_id` is nullable and unique when present.
- `student_guardians` is the explicit student-to-guardian many-to-many bridge.
- Enforce one primary login guardian per student with a partial unique index on `student_id` where `is_primary_login = true`.
- A guardian may be linked to multiple students.
- Enforce one enrollment per student per academic year.
- Section transfers update placement history; they do not create a second annual enrollment.
- Parent profile changes remain pending requests until authorized approval; rejected requests do not change the student profile.
- Promotion, retention, withdrawal and transfer-out decisions are append-only lifecycle events; source/destination enrollment references are nullable according to event type.
- `student_enrollments.academic_year_id` and `class_section_id` must be consistent with the class section's academic year.
- `user_roles` and `role_permissions` use composite primary keys.

## D2 — Admissions and academic structure

```mermaid
erDiagram
    academic_years {
        uuid id PK
        varchar name
        date start_date
        date end_date
        boolean is_current
        varchar status
    }
    classes {
        uuid id PK
        varchar name
        int sort_order
        boolean is_active
    }
    sections {
        uuid id PK
        varchar name
        boolean is_active
    }
    class_sections {
        uuid id PK
        uuid academic_year_id FK
        uuid class_id FK
        uuid section_id FK
        int capacity
        varchar status
    }
    subjects {
        uuid id PK
        varchar code UK
        varchar name
        varchar subject_type
    }
    class_subjects {
        uuid id PK
        uuid academic_year_id FK
        uuid class_id FK
        uuid subject_id FK
        boolean is_mandatory
    }
    admission_applications {
        uuid id PK
        varchar application_number UK
        uuid academic_year_id FK
        uuid applying_for_class_id FK
        uuid converted_student_id FK
        enum application_mode
        enum status
        varchar student_first_name
        varchar student_last_name
        date date_of_birth
        varchar gender
        varchar guardian_name
        varchar guardian_relation
        varchar guardian_phone
        varchar guardian_email
        text address
        text correction_note
        text rejection_reason
        uuid reviewed_by FK
        timestamptz reviewed_at
    }
    application_documents {
        uuid id PK
        uuid application_id FK
        uuid file_metadata_id FK
        varchar document_type
        varchar verification_status
    }
    admission_application_payments {
        uuid id PK
        uuid application_id FK
        uuid payment_id FK
    }
    students {
        uuid id PK
        varchar student_id UK
        uuid admission_application_id FK
    }
    student_enrollments {
        uuid id PK
        uuid student_id FK
        uuid academic_year_id FK
        uuid class_section_id FK
        varchar status
    }

    academic_years ||--o{ class_sections : "has sections"
    classes ||--o{ class_sections : "organized into"
    sections ||--o{ class_sections : "labels"
    academic_years ||--o{ class_subjects : "curriculum year"
    classes ||--o{ class_subjects : "offers"
    subjects ||--o{ class_subjects : "included in"
    academic_years ||--o{ admission_applications : "applications for"
    admission_applications ||--o{ application_documents : "has documents"
    admission_applications ||--o| admission_application_payments : "admission payment link"
    admission_applications o|--o| students : "converts to"
    students ||--o{ student_enrollments : "enrolled as"
    academic_years ||--o{ student_enrollments : "enrollment year"
    class_sections ||--o{ student_enrollments : "placement"
```

**Key integrity rules**

- Only one academic year can be current at a time (partial unique index).
- `class_sections` is unique by `(academic_year_id, class_id, section_id)`.
- `class_subjects` is unique by `(academic_year_id, class_id, subject_id)`.
- An admission application may convert to at most one student; the student-side application reference is unique and nullable.
- Admission conversion is one idempotent transaction: lock and validate the approved application, verify required admission payment, create the student and initial enrollment/placement, and record the conversion link.
- Admission payments are linked to the application and must not be allocated to student fee installments.
- `application_documents.file_metadata_id` references private file metadata (defined in D8).

## D3 — Staff and teaching assignments

```mermaid
erDiagram
    users {
        uuid id PK
        varchar firebase_uid UK
        varchar display_name
    }
    staff_departments {
        uuid id PK
        varchar name UK
        boolean is_active
    }
    staff_roles {
        uuid id PK
        varchar code UK
        varchar name
        boolean is_teaching_role
    }
    staff {
        uuid id PK
        uuid user_id FK
        varchar employee_number UK
        uuid department_id FK
        varchar employment_status
        date joining_date
        date leaving_date
    }
    academic_years {
        uuid id PK
        varchar name
    }
    class_sections {
        uuid id PK
        uuid academic_year_id FK
        uuid class_id FK
        uuid section_id FK
    }
    class_subjects {
        uuid id PK
        uuid academic_year_id FK
        uuid class_id FK
        uuid subject_id FK
    }
    teaching_assignments {
        uuid id PK
        uuid staff_id FK
        uuid academic_year_id FK
        uuid class_section_id FK
        uuid class_subject_id FK
        boolean is_class_teacher
        date effective_from
        date effective_to
        varchar status
    }
    staff_leave_requests {
        uuid id PK
        uuid staff_id FK
        varchar leave_type
        date start_date
        date end_date
        varchar status
        uuid decided_by FK
        datetime decided_at
    }

    users o|--o| staff : "optional login"
    staff_departments ||--o{ staff : "department"
    staff ||--o{ teaching_assignments : "teaching workload"
    staff ||--o{ staff_leave_requests : "requests leave"
    users o|--o{ staff_leave_requests : "reviews"
    academic_years ||--o{ teaching_assignments : "academic year"
    class_sections ||--o{ teaching_assignments : "class section"
    class_subjects ||--o{ teaching_assignments : "subject assignment"
```

**Key integrity rules**

- A staff member may have an optional user login; `staff.user_id` is nullable and unique when present.
- `staff_roles` is a designation/reference catalogue, distinct from application authorization roles.
- Validate that the class section, class subject and academic year in a teaching assignment are mutually consistent.
- Prevent overlapping active class-teacher assignments for the same class section and academic period.
- Leave requests preserve their decision history. Approved leave is reflected in staff attendance; V1 does not calculate leave balances.
- The DDD table inventory includes `staff_roles` as a reference catalogue; the detailed baseline does not define a staff-to-staff-role junction table. Do not invent one without an approved schema change.

## D4 — Fees, installments and payments

```mermaid
erDiagram
    academic_years {
        uuid id PK
        varchar name
    }
    classes {
        uuid id PK
        varchar name
    }
    fee_structures {
        uuid id PK
        uuid academic_year_id FK
        uuid class_id FK
        varchar name
        int version
        varchar status
    }
    fee_components {
        uuid id PK
        uuid fee_structure_id FK
        varchar component_code
        bigint amount_paise
    }
    installment_plans {
        uuid id PK
        uuid fee_structure_id FK
        varchar name
        varchar status
    }
    installment_plan_items {
        uuid id PK
        uuid installment_plan_id FK
        int sequence_number
        date due_date
        bigint amount_paise
    }
    student_enrollments {
        uuid id PK
        uuid student_id FK
        uuid academic_year_id FK
        uuid class_section_id FK
    }
    student_fees {
        uuid id PK
        uuid student_enrollment_id FK
        uuid fee_structure_id FK
        varchar component_code
        bigint amount_paise
        bigint discount_paise
        bigint net_amount_paise
    }
    student_fee_installments {
        uuid id PK
        uuid student_fee_id FK
        int sequence_number
        date due_date
        bigint amount_paise
    }
    users {
        uuid id PK
        varchar display_name
    }
    admission_applications {
        uuid id PK
        varchar application_number UK
    }
    payments {
        uuid id PK
        varchar payment_number UK
        uuid payer_user_id FK
        uuid admission_application_id FK
        uuid student_enrollment_id FK
        bigint amount_paise
        varchar purpose
        varchar status
    }
    payment_transactions {
        uuid id PK
        uuid payment_id FK
        varchar provider
        varchar provider_payment_id
        bigint amount_paise
        varchar status
    }
    payment_allocations {
        uuid id PK
        uuid payment_id FK
        uuid student_fee_installment_id FK
        bigint allocated_amount_paise
    }
    payment_refunds {
        uuid id PK
        uuid payment_id FK
        uuid payment_transaction_id FK
        bigint amount_paise
        varchar status
    }
    payment_reconciliations {
        uuid id PK
        varchar provider
        date period_start
        date period_end
        bigint difference_paise
        varchar status
    }
    payment_reconciliation_items {
        uuid id PK
        uuid reconciliation_id FK
        uuid payment_transaction_id FK
        varchar match_status
    }
    payment_webhook_events {
        uuid id PK
        varchar provider
        varchar provider_event_id UK
        varchar processing_status
    }

    academic_years ||--o{ fee_structures : "fee year"
    classes ||--o{ fee_structures : "fee class"
    fee_structures ||--o{ fee_components : "contains"
    fee_structures ||--o{ installment_plans : "offers plans"
    installment_plans ||--o{ installment_plan_items : "scheduled as"
    student_enrollments ||--o{ student_fees : "assigned obligations"
    fee_structures o|--o{ student_fees : "source structure"
    student_fees ||--o{ student_fee_installments : "split into"
    users o|--o{ payments : "payer"
    admission_applications o|--o{ payments : "admission purpose"
    student_enrollments o|--o{ payments : "student fee purpose"
    payments ||--o{ payment_transactions : "gateway attempts"
    payments ||--o{ payment_allocations : "allocations"
    student_fee_installments ||--o{ payment_allocations : "receives"
    payments ||--o{ payment_refunds : "refunds"
    payment_transactions o|--o{ payment_refunds : "gateway refund reference"
    payment_reconciliations ||--o{ payment_reconciliation_items : "settlement lines"
    payment_transactions o|--o{ payment_reconciliation_items : "matched transaction"
```

**Key integrity rules**

- `student_fees` snapshots assigned obligations; later fee-structure edits must not rewrite existing student fees.
- `student_fee_installments` are created from the assigned schedule; validate plan totals against assigned amounts.
- Payments have purpose `ADMISSION` or `STUDENT_FEE`; validate the correct parent association for each purpose.
- `payment_transactions` supports multiple gateway attempts per payment.
- `payment_allocations` is the explicit payment-to-installment bridge.
- Default allocation is FIFO: earliest outstanding due date first. Use transactions and row locks.
- Total allocations must not exceed the captured payment or the installment's outstanding balance.
- Refunds are separate records. Aggregate refunds must not exceed the eligible captured amount.
- Reconciliation retains matched, unmatched and mismatched settlement items.
- Webhook events must be unique by `(provider, provider_event_id)` and processed idempotently.
- Store monetary values as integer paise (`BIGINT`), never floating point.

## D5 — Attendance

```mermaid
erDiagram
    students {
        uuid id PK
        varchar student_id UK
    }
    student_enrollments {
        uuid id PK
        uuid student_id FK
        uuid academic_year_id FK
        uuid class_section_id FK
        varchar status
    }
    users {
        uuid id PK
        varchar display_name
    }
    staff {
        uuid id PK
        uuid user_id FK
        varchar employee_number UK
    }
    student_attendance {
        uuid id PK
        uuid student_enrollment_id FK
        date attendance_date
        varchar session_code
        varchar status
        uuid marked_by FK
    }
    student_attendance_corrections {
        uuid id PK
        uuid student_attendance_id FK
        varchar previous_status
        varchar requested_status
        uuid requested_by FK
        uuid approved_by FK
        varchar approval_status
    }
    staff_attendance {
        uuid id PK
        uuid staff_id FK
        date attendance_date
        varchar session_code
        varchar status
        uuid marked_by FK
    }
    staff_attendance_corrections {
        uuid id PK
        uuid staff_attendance_id FK
        varchar previous_status
        varchar requested_status
        uuid requested_by FK
        uuid approved_by FK
        varchar approval_status
    }

    students ||--o{ student_enrollments : "enrollments"
    student_enrollments ||--o{ student_attendance : "daily attendance"
    student_attendance ||--o{ student_attendance_corrections : "correction history"
    staff ||--o{ staff_attendance : "daily attendance"
    staff_attendance ||--o{ staff_attendance_corrections : "correction history"
    users o|--o{ student_attendance : "marked by"
    users o|--o{ staff_attendance : "marked by"
```

**Key integrity rules**

- Student attendance is recorded against an annual enrollment, not just a student.
- Enforce uniqueness on `(student_enrollment_id, attendance_date, session_code)`.
- Enforce uniqueness on `(staff_id, attendance_date, session_code)`.
- Correction requests preserve previous and requested values, reason, requester, approver and decision.
- An approved correction updates the current attendance record and correction history atomically.
- Suggested statuses: `PRESENT`, `ABSENT`, `LATE`; `FULL_DAY` is the default session code and can be configured.

## D6 — Exams, grading and report cards

```mermaid
erDiagram
    academic_years {
        uuid id PK
        varchar name
    }
    classes {
        uuid id PK
        varchar name
    }
    subjects {
        uuid id PK
        varchar code UK
        varchar name
    }
    class_subjects {
        uuid id PK
        uuid academic_year_id FK
        uuid class_id FK
        uuid subject_id FK
    }
    exams {
        uuid id PK
        uuid academic_year_id FK
        varchar name
        varchar exam_type
        date start_date
        date end_date
        varchar status
    }
    grading_scales {
        uuid id PK
        uuid academic_year_id FK
        uuid class_id FK
        varchar name
        int version
        varchar status
    }
    grading_scale_rules {
        uuid id PK
        uuid grading_scale_id FK
        decimal min_value
        decimal max_value
        varchar grade
    }
    exam_classes {
        uuid id PK
        uuid exam_id FK
        uuid class_id FK
        uuid grading_scale_id FK
        varchar result_status
    }
    exam_subjects {
        uuid id PK
        uuid exam_class_id FK
        uuid class_subject_id FK
        decimal maximum_marks
        decimal passing_marks
    }
    student_enrollments {
        uuid id PK
        uuid student_id FK
        uuid academic_year_id FK
        uuid class_section_id FK
    }
    student_exam_results {
        uuid id PK
        uuid exam_subject_id FK
        uuid student_enrollment_id FK
        decimal marks_obtained
        varchar grade
        varchar status
    }
    report_cards {
        uuid id PK
        uuid student_enrollment_id FK
        uuid exam_id FK
        int current_version
        varchar status
    }
    report_card_snapshots {
        uuid id PK
        uuid report_card_id FK
        int version_number
        uuid file_metadata_id FK
        uuid published_by FK
    }

    academic_years ||--o{ exams : "exam year"
    academic_years ||--o{ grading_scales : "grading year"
    classes ||--o{ grading_scales : "grading class"
    grading_scales ||--o{ grading_scale_rules : "defines ranges"
    exams ||--o{ exam_classes : "includes classes"
    classes ||--o{ exam_classes : "exam class"
    grading_scales o|--o{ exam_classes : "grading scale"
    exam_classes ||--o{ exam_subjects : "exam subjects"
    class_subjects ||--o{ exam_subjects : "subject definition"
    exam_subjects ||--o{ student_exam_results : "results"
    student_enrollments ||--o{ student_exam_results : "student results"
    student_enrollments ||--o{ report_cards : "report cards"
    exams ||--o{ report_cards : "exam report"
    report_cards ||--o{ report_card_snapshots : "version history"
```

**Key integrity rules**

- `exam_classes` is unique by `(exam_id, class_id)`.
- `student_exam_results` is unique by `(exam_subject_id, student_enrollment_id)`.
- Validate exam, class, subject, academic year and enrollment consistency.
- Obtained marks must be within the configured maximum marks; this requires transactional validation because the maximum is stored on another row.
- Results progress through draft, submitted and published states. Parent access begins only after publication.
- Published report cards are immutable snapshots. Corrections create a new version rather than modifying an already published snapshot.
- `report_card_snapshots.file_metadata_id` is nullable and references file metadata in D8.

## D7 — Timetable, homework and attachments

```mermaid
erDiagram
    academic_years {
        uuid id PK
        varchar name
    }
    class_sections {
        uuid id PK
        uuid academic_year_id FK
        uuid class_id FK
        uuid section_id FK
    }
    staff {
        uuid id PK
        varchar employee_number UK
    }
    class_subjects {
        uuid id PK
        uuid academic_year_id FK
        uuid class_id FK
        uuid subject_id FK
    }
    teaching_assignments {
        uuid id PK
        uuid staff_id FK
        uuid academic_year_id FK
        uuid class_section_id FK
        uuid class_subject_id FK
    }
    timetables {
        uuid id PK
        uuid academic_year_id FK
        uuid class_section_id FK
        int version_number
        date effective_from
        date effective_to
        varchar status
    }
    timetable_periods {
        uuid id PK
        int period_number
        varchar name
        time start_time
        time end_time
        varchar period_type
    }
    timetable_assignments {
        uuid id PK
        uuid timetable_id FK
        uuid timetable_period_id FK
        uuid teaching_assignment_id FK
        uuid substitute_staff_id FK
        uuid class_subject_id FK
        int day_of_week
        varchar room_number
    }
    timetable_change_history {
        uuid id PK
        uuid timetable_assignment_id FK
        uuid previous_staff_id FK
        uuid new_staff_id FK
        varchar change_type
        varchar reason
    }
    homework {
        uuid id PK
        uuid academic_year_id FK
        uuid class_section_id FK
        uuid class_subject_id FK
        uuid assigned_by FK
        varchar title
        date due_date
        varchar status
    }
    homework_attachments {
        uuid id PK
        uuid homework_id FK
        uuid file_metadata_id FK
    }

    academic_years ||--o{ timetables : "academic year"
    class_sections ||--o{ timetables : "class timetable"
    timetables ||--o{ timetable_assignments : "contains slots"
    timetable_periods ||--o{ timetable_assignments : "period"
    teaching_assignments o|--o{ timetable_assignments : "normal teacher"
    staff o|--o{ timetable_assignments : "substitute"
    class_subjects o|--o{ timetable_assignments : "scheduled subject"
    timetable_assignments ||--o{ timetable_change_history : "change history"
    academic_years ||--o{ homework : "academic year"
    class_sections ||--o{ homework : "assigned to section"
    class_subjects ||--o{ homework : "for subject"
    staff ||--o{ homework : "assigned by"
    homework ||--o{ homework_attachments : "attachments"
```

**Key integrity rules**

- Timetable versions are unique by `(class_section_id, version_number)`.
- Validate teacher, subject, class section, academic year and period consistency.
- Normal teacher is resolved through `teaching_assignment_id`; `substitute_staff_id` is used only for a substitution.
- Prevent teacher and class timetable conflicts before publication.
- Timetable changes retain an append-only change-history record; major revisions create a new timetable version.
- Only published homework is visible to parents.
- Homework attachments reference private file metadata (D8).
- Parent homework access is view-only in V1; there is no homework submission or evaluation entity in this baseline.

## D8 — Announcements, notifications, calendar, files, audit, imports and exports

```mermaid
erDiagram
    users {
        uuid id PK
        varchar firebase_uid UK
        varchar display_name
    }
    announcements {
        uuid id PK
        varchar title
        varchar announcement_type
        varchar audience_scope
        uuid created_by FK
        varchar status
    }
    announcement_class_sections {
        uuid announcement_id PK, FK
        uuid class_section_id PK, FK
    }
    announcement_users {
        uuid announcement_id PK, FK
        uuid user_id PK, FK
    }
    notifications {
        uuid id PK
        uuid user_id FK
        uuid announcement_id FK
        varchar notification_type
        varchar reference_type
        uuid reference_id
        boolean is_read
    }
    notification_deliveries {
        uuid id PK
        uuid notification_id FK
        uuid device_token_id FK
        varchar channel
        varchar provider
        varchar status
    }
    notification_templates {
        uuid id PK
        varchar template_code
        varchar channel
        int version
        boolean is_active
    }
    device_tokens {
        uuid id PK
        uuid user_id FK
        varchar device_token UK
        varchar platform
        boolean is_active
    }
    academic_years {
        uuid id PK
        varchar name
    }
    school_calendars {
        uuid id PK
        uuid academic_year_id FK
        varchar name
    }
    calendar_events {
        uuid id PK
        uuid calendar_id FK
        uuid created_by FK
        varchar title
        datetime start_datetime
        datetime end_datetime
    }
    calendar_event_class_sections {
        uuid calendar_event_id PK, FK
        uuid class_section_id PK, FK
    }
    file_metadata {
        uuid id PK
        varchar storage_object_key UK
        varchar original_filename
        varchar mime_type
        bigint file_size_bytes
        varchar scan_status
        uuid uploaded_by FK
    }
    student_documents {
        uuid id PK
        uuid student_id FK
        uuid file_metadata_id FK
        varchar document_type
    }
    staff_documents {
        uuid id PK
        uuid staff_id FK
        uuid file_metadata_id FK
        varchar document_type
    }
    audit_logs {
        uuid id PK
        uuid actor_user_id FK
        varchar action
        varchar entity_type
        uuid entity_id
        datetime created_at
    }
    import_jobs {
        uuid id PK
        uuid file_metadata_id FK
        uuid uploaded_by FK
        varchar import_type
        varchar status
    }
    import_job_rows {
        uuid id PK
        uuid import_job_id FK
        int row_number
        varchar status
    }
    export_jobs {
        uuid id PK
        uuid requested_by FK
        varchar report_type
        varchar output_format
        jsonb filters
        varchar status
        uuid output_file_metadata_id FK (nullable)
    }

    users ||--o{ announcements : "creates"
    announcements ||--o{ announcement_class_sections : "targets sections"
    announcements ||--o{ announcement_users : "targets users"
    users ||--o{ announcement_users : "targeted user"
    users ||--o{ notifications : "receives"
    announcements o|--o{ notifications : "may generate"
    notifications ||--o{ notification_deliveries : "delivery attempts"
    users ||--o{ device_tokens : "owns devices"
    device_tokens o|--o{ notification_deliveries : "push device"
    academic_years ||--o| school_calendars : "calendar year"
    school_calendars ||--o{ calendar_events : "contains"
    calendar_events ||--o{ calendar_event_class_sections : "targets sections"
    file_metadata ||--o{ student_documents : "student file"
    file_metadata ||--o{ staff_documents : "staff file"
    users o|--o{ audit_logs : "actor"
    file_metadata o|--o{ import_jobs : "source file"
    users ||--o{ import_jobs : "uploads"
    import_jobs ||--o{ import_job_rows : "row outcomes"
    users ||--o{ export_jobs : "requests exports"
    file_metadata o|--o{ export_jobs : "generated file"
```

**Key integrity rules**

- Announcement audience targeting uses explicit junction tables: `announcement_class_sections` and `announcement_users`.
- A notification belongs to one user and may optionally originate from an announcement.
- `notifications.reference_type` plus `reference_id` is a polymorphic reference pair, not a database-enforced foreign key; validate the referenced target in the backend.
- Each notification can have multiple channel delivery attempts.
- Push deliveries may reference `device_tokens`; SMS, email and WhatsApp deliveries do not require a device token.
- `notification_templates` is a separate catalogue. The v1.3 demo baseline intentionally omits `notifications.template_id`; each notification stores the rendered title/body. Reconsider the FK only through an explicitly approved production schema change.
- `school_calendars.academic_year_id` is unique, giving one primary calendar per academic year in the initial model.
- `file_metadata` stores the private object key and metadata, not a permanent signed URL. File bytes live in private Google Cloud Storage.
- Student, staff, application, homework and report-card file associations reference `file_metadata` through their typed association tables.
- `import_job_rows` is unique by `(import_job_id, row_number)`.
- Export jobs are scoped to the requesting user/authorized administrator; generated files are private `file_metadata` objects and downloads are reauthorized.
- Audit logs are append-only for application roles; never store passwords, OTPs, payment secrets or signed URLs in audit payloads.

---

## Cross-domain relationships and implementation notes

The eight diagrams are separated for readability. The following cross-domain references connect them:

| Source entity / FK | Target entity | Domain relationship |
|---|---|---|
| `students.admission_application_id` | `admission_applications.id` | Student created from an admission application |
| `application_documents.file_metadata_id` | `file_metadata.id` | Admission document storage |
| `student_documents.file_metadata_id` | `file_metadata.id` | Student document storage |
| `staff_documents.file_metadata_id` | `file_metadata.id` | Staff document storage |
| `homework_attachments.file_metadata_id` | `file_metadata.id` | Homework attachment storage |
| `report_card_snapshots.file_metadata_id` | `file_metadata.id` | Published report-card file |
| `student_enrollments.academic_year_id` | `academic_years.id` | Annual enrollment |
| `student_enrollments.class_section_id` | `class_sections.id` | Current class-section placement |
| `teaching_assignments.class_section_id` | `class_sections.id` | Teacher assignment |
| `teaching_assignments.class_subject_id` | `class_subjects.id` | Subject assignment |
| `timetable_assignments.teaching_assignment_id` | `teaching_assignments.id` | Scheduled normal teacher |
| `homework.assigned_by` | `staff.id` | Teacher who assigned homework |
| `student_profile_change_requests.student_id` | `students.id` | Parent-requested profile change |
| `student_lifecycle_events.source_enrollment_id` | `student_enrollments.id` | Source enrollment for lifecycle event |
| `student_lifecycle_events.destination_enrollment_id` | `student_enrollments.id` | Destination enrollment for promotion/retention |
| `staff_leave_requests.staff_id` | `staff.id` | Staff leave request |
| `export_jobs.output_file_metadata_id` | `file_metadata.id` | Private generated report/export file |
| `calendar_event_class_sections.class_section_id` | `class_sections.id` | Calendar event audience |
| `announcement_class_sections.class_section_id` | `class_sections.id` | Announcement audience |

## Schema validation checklist

Before implementation is considered complete:

- [ ] Generate `schema.prisma` from the reviewed domain model and run `prisma format` and `prisma validate`.
- [ ] Generate migrations and apply them to an empty PostgreSQL database.
- [ ] Confirm every Mermaid relationship is backed by an actual FK or explicitly documented application-level reference.
- [ ] Verify all composite primary keys and unique constraints.
- [ ] Verify partial unique indexes for current academic year and primary guardian login.
- [ ] Verify enrollment uniqueness per student and academic year.
- [ ] Verify placement date-range non-overlap.
- [ ] Verify payment allocation, captured amount and refund limits transactionally.
- [ ] Verify webhook event uniqueness and idempotent processing.
- [ ] Verify attendance correction approval and history preservation.
- [ ] Verify marks-range validation and immutable report-card snapshots.
- [ ] Verify timetable teacher/class conflict checks.
- [ ] Verify private file authorization and malware-scan state before download.
- [ ] Compare generated ERDs from the actual Prisma schema against these logical diagrams.

## Source and version notes

- Source: `School_Management_ERP_Database_Design_Document_v1.2.docx`.
- This Markdown is a developer-friendly Mermaid representation of the logical ERDs and table relationships.
- The DDD remains the authoritative source for detailed column definitions, data types, constraints, indexes, lifecycle rules and unresolved policy decisions.
- If the Prisma schema or PostgreSQL migrations differ from this document, reconcile and version the design documents rather than treating this Markdown as proof of the live database structure.

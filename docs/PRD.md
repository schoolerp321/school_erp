# Product Requirements Document (PRD)
School Management ERP – Version 1.0
Document status: Initial Draft
Product type: School Management ERP – SaaS
Initial customer: One ICSE school
Expected student base: Approximately 2,500 students
Platforms: Admin Web Portal, Parent Mobile App, Teacher Mobile App
Language: English
Commercial model: Subscription pricing – To be finalized

**Scope and priority terminology**

- V1 means the first product release.
- P0 means required before school migration; P1 means a post-launch enhancement; P2 means a future enhancement.
- A requirement may be in V1 and still be P1/P2 when it is explicitly a post-launch/future capability. When release scope and priority appear to conflict, the explicit scope-prioritization section and the requirement-specific priority govern; record unresolved conflicts in the open-decision register.

## 1. Product Overview

### 1.1. Objective
Develop a centralized School Management ERP to manage the school's academic,
administrative and financial operations.
The platform will replace the school's existing Edisapp ERP and provide a unified experience for
school administrators, teachers, parents and other authorized staff.
The system should simplify daily school operations, improve data accuracy, reduce manual work
and provide reliable access to school information.

### 1.2. Product Goals
- Centralize student, parent, teacher and staff records.
- Digitize the admission process.
- Simplify fee collection and financial tracking.
- Manage attendance, examinations and report cards.
- Provide parents with visibility into their children's academic activities.
- Enable teachers to manage daily classroom activities.
- Provide administrators with reports and operational dashboards.
- Build a reusable SaaS platform that can support additional schools in the future.

### 1.3. Initial Scope
- One school for the initial release.
- Approximately 2,500 students.
- Nursery to Class 10.
- One active academic year at a time.
- English language.
- Android and iOS mobile applications.
- Web-based administration portal.
Multi-school tenancy and multi-branch management are not part of the initial implementation.

## 2. User Roles
The system will support the following roles:

| Role | Primary responsibilities |
|---|---|
| Super Admin | Overall system configuration and access |
| Principal | School-wide oversight and approvals |
| Admission Staff | Admission applications and student onboarding |
| Accountant | Fee configuration, collection, refunds and reconciliation |
| Academic Coordinator | Academic structure, examinations and timetable |
| Teacher | Attendance, homework and marks entry |
| Parent/Guardian | Access to their children's information |
| Other Staff | Access based on assigned permissions |

The system must support role-based access control (RBAC) at module and action level.
Permissions should be configurable by authorized administrators.

## 3. Functional Requirements

### 3.1. Admission Management
Priority: P0
**Online admission**

- Parents can submit admission applications through a shareable application link.
- Parents can fill in student and guardian information.
- Parents can upload required documents.
- Parents can save and resume incomplete applications.
- Parents can track application status.
**Offline admission**

- School admission staff can create applications for parents visiting the school.
- Online and offline applications must follow the same workflow.
- Application source must be recorded.
**Application management**

- Unique application ID.
- Duplicate application detection.
- Document review and verification.
- Request document corrections.
- Approve, reject or waitlist applications.
- Record rejection reasons.
- Basic class-wise seat capacity tracking.
- Display total, occupied and available seats.
- Warn administrators when class capacity is reached.
- Manual approval and waitlist management.
**Admission fee**

- Admission fee payment becomes available after school approval.
- Payment status must be tracked.
- Successful payment and enrollment create the student profile.
- Duplicate payment processing must be prevented.
**Excluded from initial release**

- AI document verification.
- Admission lead scoring.
- Marketing automation.
- Advanced interview scheduling.

### 3.2. Student Management
Priority: P0
**Student profile**

The profile will contain the following sections:

1. Basic information.

2. Admission information.

3. Parent and guardian information.

4. Address information.

5. Academic information.

6. Health and emergency information.

7. Documents.

8. Student photograph.
Exact fields will be validated against the school's existing admission form and student records.
**Student identification**

- Unique system-generated Student ID.
- School-assigned Admission Number.
- Roll Number assigned per class, section and academic year.
- Student ID remains permanent.
- Admission Number follows the school's numbering convention.
- Roll Number can change between academic years.
**Parent and guardian details**

- Record both parents' details.
- Identify one primary guardian.
- One primary guardian account per student in V1.
- One guardian account can be associated with multiple children.
- No separate secondary guardian login in V1.
**Health and emergency information**

- Blood group.
- Known allergies.
- Medical conditions and relevant notes.
- Emergency contact name.
- Emergency contact number.
- Relationship with student.
- Special medical instructions.
Access to medical information must be restricted to authorized staff.
**Student photograph**

- Photograph upload during online admission.
- School staff can upload photographs for offline applications.
- Authorized administrators can replace photographs.
- Latest photograph appears in the student profile and relevant school records.
**Document management**

Supported document categories will include:
- Birth certificate.
- Transfer certificate.
- Previous academic report card.
- Student photograph.
- Address proof.
- Other school-required documents.
Each document must have:
- Document type.
- Upload date.
- Verification status: Pending, Verified or Rejected.
- Rejection reason.
- Verified by.
- Verification date.
**Profile changes**

- Parents submit profile change requests through the app.
- All parent-initiated changes require school approval.
- Authorized administrators can approve or reject requests.
- Rejected changes must not modify existing profile information.
- Important changes must be recorded in audit history.
**Student access permissions**

- Super Admin and Principal: View and manage all student profiles.
- Admission Staff: Manage admission-related information and documents.
- Accountant: Access information required for fee management.
- Teacher: View basic details of students in assigned classes.
- Parent: View their own children's information.
Sensitive information must have additional access restrictions.

### 3.3. Parent Mobile Application
Priority: P0
**Authentication**

- OTP-based login using registered mobile number.
- Mobile number verification.
- Secure account recovery.
- Secure mobile number change.
- One account can manage multiple children.
**Dashboard**

- Combined overview of all linked children.
- Individual child dashboard.
- Child-specific information.
**Features**

- Attendance: Daily and monthly.
- Homework: View assigned homework and attachments.
- Timetable: View published timetable.
- Fees: View fee structure, outstanding dues and payment options.
- Payments: Online fee payment.
- Receipts: View and download payment receipts.
- Examination: View examination schedules.
- Results: View published marks and results.
- Report cards: Download PDF report cards.
- Announcements: View school announcements.
- Calendar: View school and class-specific events.
- Profile: View student and guardian information.
- Profile updates: Submit change requests for school approval.
Excluded from V1
- Parent-teacher chat.
- Homework submission.
- Complaints and grievance management.
- Live school bus tracking.
- AI-based academic insights.
Students will not have separate login accounts in V1.

### 3.4. Teacher Mobile Application
Priority: P0
**Authentication**

- Username/email or registered mobile number with password.
- Secure password recovery.
- Account managed by school administrators.
**Dashboard**

- Assigned classes.
- Assigned subjects.
- Daily timetable.
- Relevant announcements.
**Attendance**

- Daily class/section-wise attendance.
- Present, Absent and Late statuses.
- Once-per-day attendance marking.
- Attendance correction subject to configured time limits or administrator approval.
- Maintain attendance modification history.
**Homework**

- Create homework using text and file attachments.
- Select class, section and subject.
- Parents can view published homework.
- Teachers can edit or delete homework according to permissions.
Homework submission and evaluation are excluded from V1.
**Examination**

- Enter examination marks.
- Access marks-entry functionality according to assigned permissions.
- Admin override and audit history.
- Marks correction according to authorization rules.
**Timetable**

- View assigned timetable.
- No teacher timetable creation or modification permissions.
**Other features**

- View announcements.
- View relevant school calendar events.
Parent-teacher chat and advanced lesson planning are excluded.

### 3.5. Teacher and Staff Management
Release: V1
Priority: P0 for staff profiles, account lifecycle, attendance and basic leave workflow. Leave-balance automation and selected reports remain P1.
A common Staff Profile module will support teachers and non-teaching employees.
**Staff profile**

- Personal details.
- Photograph.
- Employee ID.
- Contact details.
- Address.
- Designation.
- Department.
- Joining date.
- Employment status.
- Emergency contact.
- Relevant documents.
- Login account.
- Assigned roles and permissions.
Teacher-specific fields:
- Assigned classes.
- Assigned subjects.
- Teaching responsibilities.
**Staff attendance**

- Present.
- Absent.
- Half-day.
- Leave.
- Monthly attendance reports.
- Attendance history.
- Authorized attendance corrections.
- Audit history.
**Staff leave management**

- Staff can submit leave requests.
- Leave type, dates and reason.
- Authorized administrator or Principal can approve/reject.
- Staff can view request status and history.
- Approved leave is reflected in attendance.
Leave entitlement and automatic leave balance calculation are P1 enhancements.
**Staff account lifecycle**

- Admin creates accounts.
- Assigns roles and permissions.
- Activates and deactivates accounts.
- Resets credentials.
- Revokes access when an employee leaves.
- Reassigns classes and responsibilities.
- Preserves historical records and audit logs.

### 3.6. Class, Section and Subject Management
Priority: P0
**Class management**

- Create, edit and deactivate classes.
- Configure classes by academic year.
**Section management**

- Create multiple sections under each class.
- Section structure can change between academic years.
- No hardcoded section limit.
- Transfer students between sections.
**Subject management**

- Add, edit and deactivate subjects.
- Configure subjects independently by class and academic year.
- Assign teachers to subjects and classes.
- Preserve historical marks and results when subject configurations change.

### 3.7. Academic Year Management
Priority: P0
- Create academic years with configurable start and end dates.
- Example: April 2026 to March 2027.
- Associate classes, sections, subjects and student enrollment with academic years.
- Maintain historical academic-year records.
- Only one active academic year for normal operations.
- Previous academic years become historical/read-only after closure.
- Authorized staff can view historical information.
Formal year-closing automation and advanced archival workflows are P1.
**Student promotion and retention**

Support both individual and bulk operations.
- Individual student promotion.
- Bulk class/section promotion.
- Select next academic year, class and section.
- Handle individual retention and special cases.
- Allow section reassignment.
- Preserve previous attendance, marks, fees and report cards.
- Maintain promotion history.

### 3.8. Examination and Report Card Management
Priority: P0 for core functionality
**Examination configuration**

- Configure examination types independently by class.
- Support different assessment structures for different grade levels.
- Configure maximum marks.
- Configure passing marks.
- Configure examination weightage.
- Support written, practical and project assessments.
- Support marks, grades or both.
- Maintain historical examination configurations.
**Marks management**

- Teachers enter examination marks.
- Authorized staff review marks.
- Admin can approve and publish results.
- Marks corrections are permission-controlled.
- Maintain original values, updated values, editor and timestamp.
**Report cards**

- Different report-card formats for different classes.
- Support developmental grading for younger classes.
- Support marks, grades, percentages and result status.
- Configurable grading rules.
- Parents can view and download PDF report cards.
- Preserve previously published report cards and their revision history.
**Future enhancements**

- Advanced academic performance reports.
- Class-wise performance analytics.
- Student performance trends.

### 3.9. Timetable Management
Priority: P0
- Admin creates timetables by class and section.
- Assign subject, teacher, day and period/time slot.
- Classroom is optional.
- Admin can edit and publish timetable revisions.
- Teachers can view assigned timetables.
- Parents can view their child's timetable.
- Only authorized administrators can modify timetables.
- Basic teacher and class scheduling conflict validation.
**Timetable notifications**

- Notify affected teachers and parents when a published timetable changes.
- Include relevant day, period and subject information.
- Maintain notification history.

### 3.10. School Calendar and Events
Priority: P0
- Admin creates, edits and deletes events.
- Support holidays and vacations.
- Examination schedules.
- Parent-teacher meetings.
- Annual functions.
- Sports days.
- Other school events.
**Event targeting**

- Whole school.
- Selected classes or sections.
Parents and teachers can view relevant events.
Parents see:
- Whole-school events.
- Events for each linked child's class/section.
Teachers see:
- Whole-school events.
- Relevant assigned-class events.
Important events can trigger push notifications.

### 3.11. Fee Management
Priority: P0
**Fee configuration**

- Monthly tuition fee.
- Quarterly fee.
- Annual fee.
- Admission fee.
- Transport fee.
- Examination fee.
- Miscellaneous charges.
**Installments**

- School controls installment eligibility.
- Admin configures installment amounts and due dates.
- Parents see only available payment options.
- Track paid, pending and overdue installments.
**Late fees**

- Configurable late-fee rules.
- Automatic calculation based on school configuration.
**Online payment**

- Razorpay integration.
- Support applicable online payment methods.
- Secure payment verification.
- Payment receipts.
- Payment history.
- Failed, pending and successful payment statuses.
**Payment reliability**

- Unique payment references.
- Verified gateway webhooks.
- Payment status verification before retry.
- Prevent duplicate payment processing.
- Reconcile cases where money is deducted but the callback fails.
- Admin reconciliation dashboard.
- Track settlement and refund status.
**Refund management**

- Full and partial refunds.
- Admin/accountant initiates refunds.
- Authorized approval.
- Original payment remains immutable.
- Status tracking: Requested, Approved, Processing, Completed or Failed.
- Failed refund handling and history.
**Historical fees**

- Previous transactions remain immutable.
- Fee structure changes must not alter historical transactions.
- If only outstanding balances are available during migration, import them as opening
balances.
Student withdrawal settlement and deposit refund workflows are excluded from V1 and can
initially be handled offline.

### 3.12. Student Lifecycle Management
Priority: P0
Support:
- Promotion.
- Retention.
- Section transfer.
- Withdrawal/transfer out.
- Historical record viewing after withdrawal.
Preserve historical:
- Attendance.
- Fee transactions.
- Marks.
- Report cards.
Withdrawal must capture:
- Student status.
- Effective date.
- Reason.
Detailed withdrawal settlement, deposit refund and transfer certificate workflows can be handled
offline initially.

### 3.13. Attendance Management
Student attendance: P0
- Daily class/section-wise attendance.
- Present, Absent and Late.
- Once-per-day marking.
- Controlled corrections.
- Audit history.
- Parent daily/monthly attendance view.
- Admin monitoring.
- Date/month exports.
Staff attendance: Included in V1, with basic reports.

### 3.14. Notifications
Priority: P0 for essential notification capabilities
**Mandatory notifications**

- Fee due reminders.
- Payment confirmations.
- Important school announcements.
- Published timetable changes.
- Critical school alerts.
**Optional notifications**

- Homework updates.
- General announcements.
- Event reminders.
**Channels**

- Push notifications.
- SMS.
- Email for selected use cases.
WhatsApp notifications are excluded from V1.
**Notification requirements**

- School-configurable notification events.
- Parent preferences for non-critical notifications.
- Critical notifications mandatory where supported.
- Delivery status and notification history.
- Provider abstraction to avoid vendor lock-in.

### 3.15. Admin Announcements
Priority: P0
- Admin can create announcements.
- Target the entire school.
- Target selected classes or sections.
- Target specific parents/students.
- Role-based permissions.
- Push notifications for published announcements.
- Delivery history.

### 3.16. Admin Dashboard
Priority: P0
A standard dashboard with role-based visibility.
**Summary cards**

- Total students.
- Total teachers and staff.
- New admission enquiries.
- Monthly fee collection.
- Pending fee amount.
- Today's attendance percentage.
**Charts**

- Monthly fee collection.
- Class-wise student strength.
- Monthly attendance trends.
- Admission enquiry status.
**Additional requirements**

- Relevant date filters.
- Excel/PDF exports where applicable.
- Role-based financial and sensitive information visibility.
- No personal dashboard customization in V1.

### 3.17. Reports and Exports
Essential reports

| Report | Priority |
|---|---|
| Fee collection and outstanding dues | P0 |
| Student list by class/section | P0 |
| Student attendance | P0 |
| Admission and enrollment | P0 |
| Examination results and report cards | P0 |
| Staff attendance | P1 |
| Student promotion/retention | P1 |
| Staff directory | P1 |
**Export functionality**

- Excel for structured data.
- PDF for printable reports.
- Filters by date, class, section and academic year where relevant.
- Role-based export permissions.
- Audit history for sensitive exports.
Advanced analytics are future enhancements.

### 3.18. User Roles, Permissions and Audit Logs
Priority: P0
- Role-based access at module and action level.
- Authorized user creation and deactivation.
- Sensitive action restrictions.
- Record important changes.
- Capture editor, timestamp, previous value and updated value where applicable.
- Preserve audit logs after account deactivation.
- Maintain access history for sensitive operations.
**Duplicate student detection**

- Check name, date of birth and parent mobile.
- Warn administrators about potential duplicates.
- Allow authorized manual resolution.
- Never automatically merge student records.
**Record deletion**

- Permanent deletion requires authorized approval.
- Record deletion requests and approvals in audit logs.
- Student withdrawal and staff exit should normally use status changes rather than
deletion.
- Historical financial and academic records must not be casually deleted.
- Retention and deletion must follow applicable legal requirements.

## 4. Integrations

| Integration | Purpose | Priority |
|---|---|---|
| Firebase Authentication | User authentication | P0 |
| Razorpay | Online fee payments | P0 |
| Expo Push Notifications | Mobile push notifications | P0 |
| Firebase Cloud Messaging / Apple Push | Push delivery infrastructure | P0 |
| SMS gateway | OTP and important alerts | P0 |
| Google Cloud Storage | File and document storage | P0 |
| Transactional email provider | Receipts and selected notifications | P1 |
| WhatsApp provider | WhatsApp notifications | P2 |
| Bus GPS provider | Live bus tracking | P2 |

Provider selection for SMS and email remains TBD.

## 5. Technology Architecture

### 5.1. Proposed Technology Stack

| Layer | Technology |
|---|---|
| Admin website | React + Vite |
| Admin hosting | Firebase Hosting |
| Parent and teacher apps | React Native + Expo |
| Backend | NestJS |
| Backend hosting | Google Cloud Run |
| Database | PostgreSQL |
| Database hosting | Google Cloud SQL |
| Authentication | Firebase Authentication |
| File storage | Google Cloud Storage |
| Push notifications | Expo Push Notifications |
| Payment gateway | Razorpay |
| Email | Transactional email provider – TBD |
| SMS | SMS gateway – TBD |

### 5.2. Architecture principles
- Modular monolith architecture.
- No microservices or Kubernetes in V1.
- NestJS handles business rules and authorization.
- Firebase Authentication verifies user identity.
- NestJS enforces ERP roles and permissions.
- PostgreSQL stores relational school data.
- Google Cloud Storage stores uploaded and generated files.
- Payment updates require secure server-side verification.
- Sensitive files must not be publicly accessible.
- The platform should remain modular for future multi-school expansion without
implementing multi-tenancy in V1.

### 5.3. Environments
Three independent environments are required:

1. DEV.

2. UAT/Staging.

3. PROD.
Each must have separate:
- Database.
- Application configuration.
- Credentials and secrets.
- Payment gateway configuration.
DEV and UAT must use payment sandbox credentials and must not accidentally send real
notifications.
Deployment flow: DEV → UAT → PROD.

## 6. Non-Functional Requirements

### 6.1. Performance
- Common dashboards, attendance and fee views should generally load within 2–3
seconds under normal network conditions.
- Bulk imports and report generation may take longer.
- Long-running operations must display progress indicators.
- Test against the expected workload of approximately 2,500 students.

### 6.2. Availability
- Target monthly availability: 99.5%.
- Scheduled maintenance should be announced in advance and performed outside school
operating hours where practical.
- Downtime messages must be clear.
- No silent data loss.

### 6.3. Security
- Secure authentication.
- Role-based authorization.
- Encryption in transit and at rest.
- Secure document storage and access.
- Audit logs.
- Session expiry after inactivity.
- Protection against unauthorized access.
- Rate limiting for login and OTP requests.
- No storage of raw card or UPI credentials.
**Login security**

- Parents use OTP authentication.
- Teachers and staff use username/email or registered mobile with password.
- OTP for password recovery and sensitive account changes.
- Temporary lockout after repeated incorrect password attempts.
- Suspicious login activity must be logged.
- Deactivated accounts must immediately lose access.

### 6.4. Session management
- Automatically log out users after inactivity.
- Configurable session timeout.
- Re-authentication after expiry.
- Invalidate sessions when accounts are deactivated or access is revoked.
- Protect sensitive administrative and financial screens.

### 6.5. Backup and Disaster Recovery
- Daily automated database backups.
- Point-in-time recovery where supported.
- Separate backup storage.
- Regular backup restoration tests.
- Documented recovery procedure.

| Metric | Target |
|---|---|
| RPO | Maximum 24 hours |
| RTO | Within 8 hours |

### 6.6. Data Privacy
- Protect student, parent, staff and financial information.
- Restrict medical information to authorized roles.
- Maintain controlled access to photographs and documents.
- Follow applicable Indian data protection and privacy requirements.
- Define retention and deletion policies.

## 7. Data Migration

### 7.1. Migration Scope
Migrate available and verified information from Edisapp:
- Student and parent profiles.
- Teacher and staff profiles.
- Current class and section allocations.
- Current fee structures and outstanding balances.
- Available student documents.
- Current academic-year attendance and marks.
- Historical academic records where reliable data exists.

### 7.2. Migration Method
- Bulk Excel/CSV import.
- Standardized import templates.
- Mandatory field validation.
- Duplicate detection.
- Import error reports.
- School verification and approval.
If direct Edisapp database access is unavailable, use exported reports, existing registers or
school-prepared Excel templates.
Missing historical transactions must not be fabricated. Outstanding balances may be imported
as opening balances where detailed history is unavailable.

### 7.3. Responsibilities
**Our team**

- Prepare templates.
- Develop import tools.
- Validate formats.
- Identify errors and duplicates.
- Perform imports.
- Provide migration reports.
**School**

- Provide existing records.
- Correct missing or inaccurate information.
- Verify migrated records.
- Approve final migration.
School approval is required before production cutover.

## 8. Rollout and Launch Plan

### 8.1. Deployment Approach
The new ERP will replace Edisapp through a single production cutover.
**Steps:**


1. Complete development.

2. Complete internal testing.

3. Deploy to UAT.

4. Conduct school UAT.

5. Fix and retest identified defects.

6. Import and validate school data.

7. Obtain formal school sign-off.

8. Agree on production cutover date.

9. Switch to the new ERP.

10. Stop regular operations in Edisapp.
Edisapp may remain available for historical reference if required, but there will be no long-term
parallel operations.

### 8.2. User Demonstrations
Formal training sessions are not included as a separate requirement.
The system will be demonstrated to school stakeholders during product demos and UAT. Basic
user guides or in-app instructions may be provided where useful.

### 8.3. UAT Sign-off
Mandatory before production launch.

| User group | UAT responsibility |
|---|---|
| Admission Staff | Online and offline admissions |
| Accountant | Fees, payments, refunds and reconciliation |
| Teachers | Attendance, homework and marks |
| Principal/Admin | Reports, dashboards and permissions |
| Selected Parents | Parent app and student information |

Issues must be recorded, prioritized, fixed and retested.
No production launch with unresolved critical defects.

## 9. Post-Launch Support and Maintenance
- School nominates one or two ERP coordinators.
- Coordinators act as the first point of contact.
- Our team investigates, categorizes and resolves issues.
- Critical production defects receive priority.
- Feature requests are evaluated through the product roadmap.
- Our team handles system monitoring, bug fixes and maintenance.
**Issue Severity Levels**


| Severity | Description | Example |
|---|---|---|
| Critical (P0) | System unavailable or serious data/payment issue | ERP unavailable |
| High (P1) | Major business functionality blocked | Admission or fee collection failure |
| Medium (P2) | Partial functionality affected | One module malfunction |
| Low (P3) | Minor or cosmetic issue | UI alignment |

## 10. Scope Prioritization
**P0 – Required Before School Migration**

- Admission management.
- Student and parent management.
- Teacher and staff management.
- Class, section and subject management.
- Academic year configuration.
- Student promotion and retention.
- Core examination and report cards.
- Timetable management.
- School calendar.
- Fee management and payment gateway.
- Student attendance.
- Staff attendance and basic leave workflow.
- Parent application.
- Teacher application.
- Admin portal and all essential management modules.
- Essential reports.
- Standard role-based dashboard.
- Notifications.
- User roles and audit logs.
- Data migration.
- Security, backups and monitoring.
- UAT and production readiness.
**P1 – Post-Launch Enhancements**

- Leave balance and entitlement management.
- Advanced academic performance reports.
- Advanced dashboard customization.
- Email notifications beyond selected essential use cases.
- Formal academic-year closing automation.
- Fine-grained teacher class/subject restrictions beyond the initial permission model.
- Staff attendance and promotion/retention reporting enhancements.
**P2 – Future Enhancements**

- WhatsApp notifications.
- Live bus GPS tracking.
- AI document verification.
- Admission lead scoring.
- AI academic insights.
- Advanced analytics.

## 11. Commercial and Operating
**Assumptions**

Commercial terms are not finalized and should not be treated as confirmed requirements.
- Subscription pricing: TBD.
- The previously discussed ₹50 per student per month is only an indicative idea.
- Payment gateway transaction charges will not be borne by the development team.
- Gateway charges will be handled according to the school's agreed policy and applicable
provider rules.
- SMS and OTP usage charges will be billed separately to the school based on usage.
- Optional WhatsApp charges will be billed separately if introduced.
- Cloud infrastructure is an operating expense of the SaaS platform and must be
recovered through the eventual commercial model.
- Development team salaries are excluded from the infrastructure and operating-cost
estimates.

## 12. Assumptions and Dependencies
The following items require confirmation from the school before implementation or final
configuration:

1. Existing admission form and exact student profile fields.

2. Existing student and staff record formats.

3. Required admission documents.

4. Fee structure and installment policies.

5. Late-fee rules.

6. Refund approval rules.

7. Examination types and grading rules.

8. Report-card formats for different classes.

9. Attendance correction policies.

10. Staff leave types and approval hierarchy.

11. Notification event preferences.

12. SMS and email provider selection.

13. Payment gateway account and settlement arrangements.

14. Academic calendar and holidays.

15. Data availability and export capability from Edisapp.

16. Final UAT representatives and sign-off authority.
These items must be documented and confirmed rather than assumed.

## 13. Acceptance Criteria
The following are high-level launch acceptance criteria. Detailed test cases will be developed
during implementation.

| Module | Minimum acceptance condition |
|---|---|
| Admissions | Online and offline applications complete the same approval workflow |
| Student management | Student profiles, documents and identifiers work correctly |
| Parent app | Parents can access all linked children's information |
| Teacher app | Teachers can manage assigned attendance, homework and marks |
| Staff management | Staff profiles, attendance and leave requests work |
| Academic structure | Admin can configure classes, sections and subjects by year |
| Academic year | One active academic year can be maintained |
| Promotion | Individual and bulk promotion work without losing historical data |
| Examinations | Marks can be entered, reviewed, published and corrected |
| Report cards | Parents can view and download published PDF report cards |
| Timetable | Admin can publish timetables and users can view relevant schedules |
| Calendar | Whole-school and class-specific events display correctly |
| Fees | Fee configuration, online payments, receipts and reconciliation work |
| Refunds | Authorized users can initiate and track full/partial refunds |
| Attendance | Daily attendance and correction history work |
| Notifications | Mandatory and optional notification rules are respected |
| Reports | Essential reports can be generated and exported |
| Permissions | Users cannot access unauthorized modules or records |
| Migration | Approved school data is imported and verified |
| Security | Authentication, session expiry and access restrictions work |
| Backup | Backup restoration is tested successfully |
| UAT | School-authorized representative signs off before launch |

## 14. Future Product Direction
The initial implementation is designed for one school, but the platform should remain modular
and reusable.
**Potential future capabilities:**

- Multi-school SaaS tenancy.
- Multi-branch support.
- WhatsApp integration.
- Bus tracking.
- Advanced academic analytics.
- Leave balance management.
- AI-assisted admission processing.
- Advanced parent-teacher communication.
- Additional school integrations.
These features must not increase V1 complexity or delay the first school's launch.
End of PRD – Initial Draft
Document status: Ready for technical and school-specific review.
Important: School-specific policies, admission fields, fee rules, examination formats and
migration data remain subject to validation before implementation.

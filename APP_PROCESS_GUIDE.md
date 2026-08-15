# Internship Progress Report System — Process & Flow Reference

> **Purpose of this document:** This is a reference document describing how the Northbridge Institute School of Management "Internship Progress Report" web application works — its user roles, data model, screens, and step-by-step process flows. It is intended to be given to ChatGPT (or any AI assistant) as background context so it can help write clear, role-specific **usage guidelines** for Students, Faculty, Managers, and Admins.

---

## 1. App Overview

The system digitizes the School of Management internship reporting process. Students register their internship details, get verified by an assigned Faculty member, their workplace Manager submits periodic performance reports during the internship, and at the end the student submits a Final Internship Report which the Faculty evaluates and signs off on. Admins configure deadlines, manage faculty/specialisations/allocations, and oversee the whole process via dashboards and audit logs.

**Tech stack (for context, not needed in the guide itself):**
- Frontend: React + TypeScript (Vite), Tailwind styling
- Backend: Express + TypeScript REST API
- Database: PostgreSQL via Prisma ORM (primary store), with a legacy/secondary Google Sheets sync layer still used by some manager-facing endpoints
- Auth: JWT (access + refresh tokens), bcrypt password hashing
- Email: Automated transactional emails via nodemailer for every major status change

---

## 2. User Roles

| Role | Who they are | What they do in the system |
|---|---|---|
| **student** | A student who has gone (or is going) for an internship | Registers internship details, tracks verification status, views/submits periodic report logs (read-only for logs submitted by manager), submits the Final Internship Report, views faculty feedback/marks, exports a PDF report, manages their own account/password |
| **faculty** | A faculty mentor assigned to one or more students | Reviews and verifies/rejects student registration details, can directly correct fields on a student's profile, evaluates the student's Final Internship Report (approve/reject, marks, feedback), performs the "Faculty Sign-Off" that marks the internship as complete |
| **manager** | The student's workplace supervisor (industry-side, external to the university) | Has a lightweight account auto-created by the system; logs into a simple dashboard to submit periodic Core Task Logs and Performance Reviews for each student mapped to them |
| **admin** | University staff who administer the platform | Manages form settings/deadlines, specialisations, faculty accounts & student-faculty allocation, views audit logs, manages student records, CSV import/export |
| **master_admin** | Top-level administrator (auto-seeded from environment config) | Everything an `admin` can do, plus managing other admin/master_admin accounts |

---

## 3. Core Data Model (for ChatGPT's reference when explaining fields)

### Student record (`Student` + related tables)
- Identity: `studentId`, `name`, `rollNo`, `email`, `mobile`
- Academic: `program`, `admissionYear`, `section`, `specialisation`
- Internship: `company`, `designation`, `offerLetterUrl`, `sourceOfInternship` (`Campus Placement` or `Self Sourced`), `startDate`, `endDate`, `reportingFrequency` (`Weekly` or `Bi-Weekly`)
- Self Sourced only: `selfDeclaration` (boolean checkbox confirming the student arranged this internship themselves)
- Status fields: `registrationStatus` (`Pending`, `Review_Pending`, `Approved`, `Rejected`), `assignedFacultyId`, `finalSignOff` (`pending` | `completed`), `submittedAfterDeadline`

### Manager Details (Campus Placement only, or optional/self-sourced)
- `managerName`, `managerDesignation`, `managerEmail`, `managerPhone`
- `managerProvidedDetailsLater` — allows deferring this at registration time (see §6.5)

### HR Details (Self Sourced only)
- `hrName`, `hrEmail`, `hrPhone`

### Verification Status
- `status`: `Pending`, `Approved`, `Rejected`
- `rejectedFields[]`: list of field names the faculty flagged as incorrect
- `rejectionComments`: faculty's explanation

### Periodic reports (submitted by Manager)
- **Core Task Log**: `reportNumber`, `dateRange`, `taskDetails`
- **Performance Review**: `reportNumber`, `dateRange`, `reviewDetails`, and on the **final cycle only**: `q1OverallPerformance` (1–5 rating), `q2LikelyToHire` (1–5 rating), `q3AreasOfImprovement` (free text)

### Final Internship Report (submitted by Student, evaluated by Faculty)
- `driveLink` (submission link), `attemptNumber` (max 3 attempts)
- Faculty evaluation: `status` (`Approved`/`Rejected`), `marks` (0–100), `feedback`
- Approval → `finalSignOff` becomes available for Faculty to mark `completed`

### Account
- `accountStatus`: `pending_verification`, `active`, `disabled`
- `role`: one of the 5 roles above

### Form Settings (admin-controlled, global)
- `Form_Open` (`Yes`/`No`) — whether new registrations are accepted
- `Deadline_Date` / `Deadline_Time` — registration deadline
- `Accept_After_Deadline` (`Yes`/`No`) — whether late registrations are still allowed (flagged via `submittedAfterDeadline`)
- `Publish_Final_Results` (`Yes`/`No`) — controls whether students can see their marks/feedback for the final report

---

## 4. Status & Terminology Glossary

| Term | Values | Meaning |
|---|---|---|
| Registration Status | `Pending` → `Review_Pending` → `Approved` / `Rejected` | `Pending` = newly registered, awaiting first faculty review. `Review_Pending` = student resubmitted after rejection, awaiting re-review. `Approved` = faculty accepted all details. `Rejected` = faculty flagged issues; student must fix and resubmit. |
| Account Status | `pending_verification`, `active`, `disabled` | New accounts start `pending_verification` until the user clicks the email verification link (or, for managers, sets a password). `active` accounts can log in. `disabled` accounts are blocked. |
| Final Sign-Off | `pending`, `completed` | Set to `completed` only when the Faculty approves the student's Final Internship Report — this marks the internship as officially finished from an academic standpoint. |
| Source of Internship | `Campus Placement`, `Self Sourced` | Determines which fields are required (Manager details vs. HR details + self-declaration) and affects the periodic reporting flow (Self Sourced students do not have manager-submitted periodic reports). |
| Reporting Frequency | `Weekly`, `Bi-Weekly` | Determines how "report slots"/cycles are generated between `startDate` and `endDate` (every 7 or 14 days). Each slot corresponds to one Core Task Log + Performance Review submitted by the Manager. |
| Final Report Evaluation Status | `Pending`, `Approved`, `Rejected` | Faculty's verdict on a student's submitted Final Internship Report drive link. |

---

## 5. Public / Pre-Login Pages

- **Landing Page** (`/`) — public marketing/cinematic landing page.
- **Home** (after entering the app shell) — for guests: "Start Part I (Registration)" and "Access your Report (Sign In)" buttons. For logged-in users: "Go to your Dashboard".
- **Register** (`/register`) — the registration form (see §6).
- **Login** (`/login`) — sign in with email **or roll number** + password.
- **Verify Email** (`/verify-email`) — handles the email verification link.
- **Forgot/Reset Password** (`/forgot-password`, `/reset-password`) — password recovery flow.

All other routes (`/dashboard`, `/report/:studentId/:reportNumber`) require login; unauthenticated users are redirected to `/login`, and users without permission for a route are redirected to `/`.

---

## 6. Process Flow: Student Registration

### 6.1 Pre-conditions
- Registration is only possible if Admin has set `Form_Open = Yes`. If the deadline (`Deadline_Date`/`Deadline_Time`) has passed and `Accept_After_Deadline = No`, registration is blocked entirely. If `Accept_After_Deadline = Yes`, late registrations are accepted but flagged (`submittedAfterDeadline = true`) for admin visibility.

### 6.2 Required fields (all students)
- Name, Roll No, Email, Mobile (Indian format: 10 digits, optionally prefixed `+91`/`91`/`0`, starting with 6–9)
- Program, Admission Year, Section, Specialisation (dropdown, fetched from admin-managed list)
- Password (must satisfy complexity rules — see §6.4)
- Company, Designation, Offer Letter URL (must be a valid http/https link)
- Internship Start Date and End Date
- Reporting Frequency (Weekly / Bi-Weekly)
- Source of Internship: **Campus Placement** or **Self Sourced**

### 6.3 Conditional fields based on Source of Internship

**If "Self Sourced":**
- Must check the **Self Declaration** checkbox (confirms the student independently arranged this internship)
- Must provide HR Name, HR Email, HR Phone

**If "Campus Placement":**
- Must provide Manager Name, Designation, Email, Phone
- **Unless** the student checks "I will provide manager details later" (`managerProvidedDetailsLater`) — see §6.5 for the deferral rules

### 6.4 Password Rules (enforced both client- and server-side)
- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one digit
- At least one special character

These same rules apply to the "Change Password" flow available to all logged-in users from the header menu.

### 6.5 Deferred Manager Details (Campus Placement only)
- A student can skip entering manager details at registration by checking "provide later".
- Once **4 or more days have passed since `startDate`**, the system marks manager details as **mandatory** — the Student Dashboard shows a blocking modal requiring the student to submit manager details via `POST /api/student/manager` before continuing.
- When manager details are eventually provided (at registration or later), the system automatically creates a **manager account** (role `manager`, status `pending_verification`) for that manager's email if one doesn't exist, and sends a "Manager Setup" email inviting them to set a password and access their dashboard.
- If the same manager email is already mapped to other students, the manager instead receives a "Manager — Multiple Students" notification email summarizing all students assigned to them.

### 6.6 What happens on submit
1. Server validates all fields (mirrors client-side rules).
2. Student record is created with `registrationStatus = Pending`, `accountStatus = pending_verification`.
3. A verification email is sent to the student's email address with a link to `/verify-email`.
4. If applicable, manager account creation/notification happens as described in §6.5.

---

## 7. Process Flow: Email Verification & Login

1. **Verification**: Student clicks the link in their email → `/verify-email?token=...` → backend marks `accountStatus = active` and `emailVerified = true`.
2. **Login** (`/login`): User enters **email or roll number** + password. On success, the server issues an access token and refresh token (JWT). Login is blocked if `accountStatus` is not `active` (e.g., still `pending_verification` or `disabled`).
3. **Session**: `GET /api/auth/me` re-validates the session and re-issues a token if the user's role changed (e.g., a manager account being upgraded, or a student promoted).
4. **Forgot Password**: User requests a reset link via email; `/reset-password` lets them set a new password (also activates a manager account if it was still `pending_verification`).
5. **Change Password**: Available from the header on any authenticated page; requires current password + new password meeting complexity rules.

---

## 8. Process Flow: Faculty Verification of Student Registration

This is the gate a student must pass before periodic reporting begins.

1. Admin (or auto-allocation) assigns a Faculty member to the student (`assignedFacultyId`), and the faculty receives an "Allotment" email naming the student and company.
2. Faculty logs in → **Faculty Dashboard** → sees all assigned students with stats (total, awaiting review, approved, rejected, sign-off pending/completed, campus placement vs self-sourced counts).
3. Faculty opens a student's **Dossier** (View Details) showing all academic, internship, manager/HR, and report details.
4. Faculty clicks **Verify** and chooses:
   - **Approve** → `registrationStatus = Approved`. Student is notified by email and can now proceed to periodic reporting / final report stages.
   - **Reject** → Faculty checks specific fields that are incorrect (`rejectedFields[]`) and writes `rejectionComments`. `registrationStatus = Rejected`. Student is notified by email with the reason and which fields need correction.
5. **Direct field correction**: Instead of (or in addition to) rejecting, a Faculty can directly fix a field via "Edit Field" in the dossier (`POST /api/faculty/edit-student-field`). This is logged in `FieldEditHistory` and the audit log, and the student is notified by email that their profile was updated.

### 8.1 Student Resubmission (after Rejection)
- On the **Student Dashboard**, a `Rejected` student sees an inline form showing **only the fields the faculty flagged** in `rejectedFields[]` (e.g., Specialisation, Program, Reporting Frequency, Self Declaration, Manager/HR details, etc.).
- Student edits only those fields and resubmits (`PUT /api/student/resubmit`).
- `registrationStatus` resets to `Review_Pending`.
- If manager details changed for a Campus Placement student, a manager account may be created/updated as in §6.5.
- The cycle repeats from step 4 above until the Faculty approves.

---

## 9. Process Flow: Periodic Reporting (Manager Submissions)

Applies primarily to **Campus Placement** students (Self Sourced students generally don't have manager-submitted periodic logs — their progress is tracked by date range instead).

1. **Report slots** are auto-calculated from `startDate` to `endDate` in increments of 7 days (Weekly) or 14 days (Bi-Weekly). The last slot is marked as the **Final** cycle.
2. The Manager logs in to the **Manager Dashboard**, which lists all students mapped to them (matched by manager email).
3. For each student and each report slot, the Manager either sees a previously submitted entry or a **"Submit Evaluation"** button.
4. Submitting a report requires:
   - **Core Task Log**: free-text description of tasks completed during that period.
   - **Performance Review**: free-text review.
   - **On the Final cycle only**, three additional mandatory fields:
     - Q1: Overall Performance rating (1–5 stars)
     - Q2: Likelihood to Hire rating (1–5 stars)
     - Q3: Areas of Improvement (free text)
5. On submission:
   - Duplicate submissions for the same student + report number are blocked.
   - Data is written to the database (Core Task Log + Performance Review tables).
   - The student receives an email notification that a new report/evaluation has been logged for that period.
   - The action is recorded in the audit log.
6. The **Student Dashboard** shows these logs as "Internship Progress Logs" (read-only to the student) and an overall progress bar based on how many cycles have been completed (or, for Self Sourced students, based on elapsed date range).

---

## 10. Process Flow: Final Internship Report Submission & Evaluation

1. Once a student is near/at the end of their internship (and `registrationStatus = Approved`, with an assigned faculty), they can submit their **Final Internship Report** from the Student Dashboard — a Drive link to their report document (`POST /api/student/final-report`).
2. The student has **up to 3 attempts** if rejected.
3. Submission creates/updates a `FinalEvaluation` record with `status = Pending` and notifies the assigned Faculty by email.
4. **Faculty evaluates** the submission from the student's dossier (`POST /api/faculty/evaluate-final-report`):
   - **Approve**: assigns `marks` (0–100) and `feedback`. This also sets `finalSignOff` capability — Faculty can now perform the **Sign-Off**, setting `finalSignOff = completed`, which marks the internship as fully complete.
   - **Reject**: provides `feedback` explaining what's wrong; student gets another attempt (up to the 3-attempt limit).
5. **Visibility of marks/feedback to the student** depends on the global admin setting `Publish_Final_Results`:
   - If `No`: the student sees that their report was evaluated but marks/feedback are hidden.
   - If `Yes`: the student can see marks and feedback, and receives an email notification. Toggling this setting to `Yes` triggers a bulk "results published" email to all affected students.
6. Once `finalSignOff = completed`, the Faculty Dashboard shows this student under "Sign-off Completed", and the Student Dashboard shows the Faculty Sign-off card as complete.

---

## 11. Process Flow: PDF Export (Student)

- From the Student Dashboard, the student can generate a formatted PDF of their internship report (academic details, internship details, all periodic logs/reviews, final evaluation) using the "Export PDF" feature — useful for submitting a physical/printed copy if required.

---

## 12. Process Flow: Admin / Master Admin Operations

The Admin Dashboard has tabs: **Overview, Students, Settings, Specialisations, Audit, Faculty, Admins (master_admin only), Managers**.

### 12.1 Overview
- Aggregate stats: totals by registration status, source of internship, program, specialisation, and sign-off completion.

### 12.2 Students
- Paginated, filterable/searchable list of all students.
- Click into a student to view their full dossier (same data faculty sees).

### 12.3 Settings
- `Form_Open` (Yes/No) — open/close new registrations.
- `Deadline_Date` / `Deadline_Time` — registration deadline.
- `Accept_After_Deadline` (Yes/No) — allow late registrations (flagged).
- `Publish_Final_Results` (Yes/No) — controls whether students see final marks/feedback; flipping to Yes triggers bulk notification emails.

### 12.4 Specialisations
- CRUD list of specialisations shown as a dropdown during student registration (with a hardcoded fallback list: Consulting, HR, Marketing, Finance, Sales if the API call fails).

### 12.5 Audit Log
- Searchable, paginated log of nearly every state-changing action across the system (registrations, verifications, edits, report submissions, settings changes, account management, etc.), each entry recording role, user name/email, action type, and a description.
- Every dashboard also has a personal **"My Activity Log"** showing only that user's own actions.

### 12.6 Faculty Management
- View list of faculty.
- **Onboard new faculty**: admin creates a faculty account; a temporary password is emailed to the faculty.
- **Allocate students to faculty**: assigns a student to a faculty member (creates a `FacultyAllocation` record), and the faculty is emailed an "Allotment" notification with the student's name and company.

### 12.7 Admins (master_admin only)
- View, create, and delete admin/master_admin accounts. New admin accounts receive a temporary password by email. A master_admin cannot delete/revoke their own account.

### 12.8 Managers
- View list of manager accounts (auto-created via the registration/manager-assignment flows).

### 12.9 CSV Import/Export
- Bulk import/export of students, faculty, specialisations, and faculty-student allocations via CSV, with downloadable templates defining the expected column headers for each type.

### 12.10 Resend Verification
- Admin can trigger a resend of the verification/setup email for a student, manager, faculty, or admin account, depending on the account's role and current status.

---

## 13. Email Notifications Reference

| Trigger | Recipient | Notification |
|---|---|---|
| Student registers | Student | Email verification link |
| Password reset requested | User | Password reset link |
| Faculty onboarded by admin | Faculty | Account created + temporary password |
| Admin/master_admin account created | New admin | Account created + temporary password |
| Manager account auto-created (deferred or campus placement) | Manager | "Manager Setup" — set password & access dashboard |
| Manager already mapped to other students | Manager | "Multiple Students" summary list |
| Faculty assigned to a student | Faculty | "Allotment" notification with student name & company |
| Faculty edits a student's field directly | Student | "Profile Updated" notification |
| Faculty approves/rejects registration | Student | Verification result + (if rejected) flagged fields & comments |
| Student submits Final Internship Report | Assigned Faculty | "New final report submission" (includes attempt number) |
| Manager submits a periodic report/log | Student | "New report logged" with manager's review summary |
| Faculty evaluates Final Report | Student | Result notification (marks/feedback shown only if `Publish_Final_Results = Yes`) |
| Faculty completes Sign-Off | Student | Sign-off completion notification |
| Admin sets `Publish_Final_Results = Yes` | All affected students | "Results Published" bulk notification |

---

## 14. End-to-End Lifecycle Summary (for quick reference)

```
Registration (with role-specific fields)
        ↓
Email Verification → Account becomes "active"
        ↓
Faculty Verification
   ├── Approved → proceed
   └── Rejected → Student resubmits flagged fields → back to Faculty Verification
        ↓
[If Campus Placement & manager details deferred]
   → Becomes mandatory after 4 days from start date → Student submits manager details
        ↓
Periodic Reporting (Manager submits Core Task Log + Performance Review per cycle;
   final cycle adds Q1/Q2/Q3 performance ratings)
        ↓
Student submits Final Internship Report (Drive link, up to 3 attempts)
        ↓
Faculty Evaluation
   ├── Approved (marks + feedback) → Faculty Sign-Off → finalSignOff = completed → Internship Complete
   └── Rejected (feedback) → Student resubmits (up to 3 attempts total)
```

Throughout, Admin/Master Admin can configure deadlines, manage specialisations, onboard/allocate faculty, manage admin accounts, and review the full audit trail.

---

## 15. Suggested Use of This Document

When prompting ChatGPT to generate role-specific guidelines, you might say:

> "Using the process document I've shared, write a step-by-step usage guide for **Students**, covering: how to register (including the difference between Campus Placement and Self Sourced paths), what to do if your registration is rejected, what to expect during your internship (periodic reports from your manager), how and when to submit your Final Internship Report, and how to check your results."

And similarly for Faculty:

> "Using the process document I've shared, write a step-by-step usage guide for **Faculty**, covering: how to review and verify a newly registered student, how to reject with field-level feedback, how to directly correct a student's profile, how to evaluate a Final Internship Report, and how to complete the Sign-Off."

You can repeat this pattern for Manager and Admin guides as needed.

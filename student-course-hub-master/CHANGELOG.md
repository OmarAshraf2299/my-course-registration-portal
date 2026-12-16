# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.5.0] - 2026-12-16 - Dynamic site, notifications, insights, reviews and tuition payments

### Fixed
- Create Account offered *Instructor* and *Administrator*, which the server has refused since Milestone 3; it now creates student accounts only and says so.
- Student dashboard: stat, attendance and quick-action icons rendered at full width (their CSS classes had no rules).
- Top bar: menu labels wrapped onto two lines and long emails pushed the menu; My Courses table broke words mid-letter ("Dr/op").

### Added
- **Editable content:** welcome-panel text stored in `site_settings` and edited on the admin *Site Content* page; **announcements** with add/edit/delete, audience and end date (`/api/admin/announcements`, `/api/announcements`).
- **Notifications** (`/api/notifications`): waiting-list promotion, grade posted or changed, announcement, payment received, free-lecture warning and course closed. Bell with unread count and *Mark all as read*.
- **Admin Insights** (`/api/admin/insights`): totals, full sections, longest waiting lists, almost-full sections, fill per course (top 10, *Show all*).
- **Course reviews** (`/api/courses/{id}/reviews`, `/api/student/courses/{id}/review`, `DELETE /api/admin/reviews/{id}`).
- **Tuition payments (simulated):** per-credit-hour charges created on enroll/promotion and voided on drop (paid money becomes credit); checkout with test cards only; receipts `RCPT-YYYY-NNNNNN`; admin *Payments* page with rate and currency settings (`/api/student/billing`, `/api/admin/billing`).
- **2-lecture grace period** and closed-course enforcement (HTTP 402 *"This course is closed until you pay"*). Existing enrollments are back-filled as Unpaid with 2 free lectures on first start.

### Verified
- Backend 134/134, website 90/90, production build OK, live walkthrough on the local (H2) profile with 21 screenshots.

## [1.4.0] - 2026-12-13 - Milestone 6: Final Quality Assurance and Handover (release tag `v1.0.0`)

### Fixed
- **BUG-05 (security):** a login token kept working after its account was disabled, deleted or given another role (on the Milestone 5 server a disabled student could still enroll). `JwtFilter` now checks the account on every request and answers **401** "Your session is no longer valid. Please sign in again."; broken, expired or wrongly signed tokens get the same 401 instead of a silent 403. `/api/auth/**` is not checked, so an old token never blocks signing in.
- Website: on a 401 the user is signed out and the Sign In page explains why, instead of pages saying "Could not load ...".
- Documentation: setup guide no longer tells users to create a `.env` file (never read by the backend) or to use the login-protected `/actuator/health`; API doc corrected for user enable/disable and student-only sign-up.

### Added
- `SessionValidityRegressionTest` (6) and `LoginPage.test.js` (2).
- Documented regression suite (`Milestone6_Final_Evidence/tools/m6-regression-suite.mjs`, 36 cases: login, registration, search, enrollment, withdrawal, waiting list, admin workflows, security, phone/tablet).
- `docs/testing.md`, `docs/maintenance-history.md`, ADR-006.

### Verified
- Maven 63/63, React 45/45, production build, regression suite 36/36, BUG-05 before/after comparison against the Milestone 5 server.

## [1.3.0] - 2026-12-12 - Milestone 5: Waiting List and Preventive Maintenance

### Added
- **Waiting list (MR-07):** `waitlist_entries` table (`WaitlistEntry`, statuses `WAITING`, `PROMOTED`, `CANCELLED`, `SKIPPED`), `WaitlistService` and endpoints `POST /api/student/waitlist`, `GET /api/student/waitlist`, `POST /api/student/waitlist/{id}/cancel`, `GET /api/admin/sections/{id}/waitlist`.
- Automatic first-come-first-served promotion when a student drops or an admin raises capacity; ineligible entries (deactivated account, already in the course) are skipped with a reason; a promoted student's other queue places for the same course are released.
- Student UI: **Join Waiting List** / **Leave** on full sections, "N students waiting", new **My Waiting List** page (position, status, reason, history). Admin UI: **Waiting List** viewer per section.
- `waitingCount` on `SectionsDTO` (additive).
- `APP_CORS_ALLOWED_ORIGINS` setting (default unchanged: `http://localhost:3000`).

### Changed
- **Preventive (MR-06):** section lookup, "already in course", capacity and active-student rules moved into one `EnrollmentPolicy` class used by enrollment, waiting list and section editing; the capacity check that was written twice inside `enroll()` now exists once; status strings replaced by `EnrollmentStatus` constants. Behaviour pinned by 8 characterization tests run before and after.
- Enrollment, drop, join and capacity changes lock the section row (`SELECT ... FOR UPDATE`) so concurrent requests cannot overfill a section.

### Fixed
- A role denial from `@PreAuthorize` (e.g. an ADMIN token on a STUDENT endpoint) returned **400**; it now returns **403 Forbidden**.

### Verified
- Maven 57/57 (25 new), React 43/43 (10 new), production build, 23/23 browser/API checks with screenshots.

## [1.2.0] - 2026-12-11 - Milestone 4: Adaptive and Perfective Maintenance

### Added
- **Adaptive (MR-04 / M4-AD-01, M4-AD-02):** responsive student course cards below 1200 px, collapsible role-aware navigation and a native, labeled Account button with visible focus.
- **Adaptive (MR-04 / M4-AD-03):** portable `local` Spring profile (`application-local.properties`) that runs the full backend on embedded H2, so the system starts on machines without a MySQL server. H2 moved from `test` to `runtime` scope. Covered by `LocalProfileCompatibilityTest`.
- **Perfective (MR-05 / M4-PF-01):** Course Details modal (description, credit hours, selected section) backed by two additive `SectionsDTO` fields.
- **Perfective (MR-05 / M4-PF-03):** semester filter, "Only show sections with open seats" switch and a three-level seat guide (open / almost full, 5 seats or fewer / full) on Available Courses.

### Changed
- **Perfective (MR-05 / M4-PF-02):** course search is labeled, trims whitespace, is case-insensitive, handles missing fields, and Clear Search now resets the text search and both filters and returns focus to the search box.

### Verified
- React 33/33 tests (8 suites), Maven 32/32 tests, production build, and 19/19 headless Chrome functional/regression checks (registration, login, logout, enrollment, withdrawal, access control, Milestone 3 BUG-01).

### Known limitations
- A Java 17 runtime and real phones/screen readers were not available for testing; Java 21 runtime with Java 17 bytecode was used.

## [1.1.0] - 2026-11-11 - Milestone 3: Corrective Maintenance

### Fixed
- BUG-01 public registration could create ADMIN accounts; BUG-02 duplicate weekly class sessions; BUG-03 duplicate attendance rows.

## [1.0.0] - 2026-08-08

### Added
- Monorepo repository layout separating frontend (`/client`) and backend (`/server`).
- JWT-based authentication and role-based authorization for `ADMIN`, `INSTRUCTOR`, and `STUDENT` roles.
- Admin management endpoints for user accounts, courses, and section schedules.
- Instructor portal for section roster viewing, attendance marking, and assignment grading.
- Student portal for course search, section enrollment, submission tracking, and GPA calculation.
- Automated CSV seeding for initial courses and section data.
- Structured technical documentation in `/docs`.

### Changed
- Upgraded Spring Boot parent dependency to version 3.4.1.
- Externalized environment variables for database credentials, JWT secrets, and port bindings.
- Changed JPA DDL configuration to `update` for data persistence.

# Maintenance History (Milestones 1-6)

The complete record of maintenance on SmartCourseHub, from the inherited baseline to the final release `v1.0.0`.
Request IDs follow the Milestone 2 log (BUG-xx = defects, MR-xx = planned requests); later items are children of them.

## Timeline

| Milestone | Date | Type | Main result | Tag / commits |
| --- | --- | --- | --- | --- |
| 1 - Baseline | 2026-10-22 | Understanding | Imported the inherited system and recorded its setup, features and screens | `47429f4` |
| 2 - Assessment | Nov 2026 | Planning | 7 requests logged: 3 confirmed defects (BUG-01..03), MR-04 adaptive, MR-05 perfective, MR-06 preventive, MR-07 waiting list | report only |
| 3 - Corrective | 2026-11-09..11 | Corrective | BUG-01, BUG-02, BUG-03 fixed with regression tests and live MySQL evidence | `a3896ac`, `b65aba9`, `699739a`, `310ee83`, `849df98` |
| 4 - Adaptive / Perfective | 2026-12-11 | Adaptive, Perfective | Phone/tablet layouts, `local` H2 profile; course details, better search, semester and open-seat filters, seat guide | tag `milestone4` (`9e1d1cd`) |
| 5 - Feature / Preventive | 2026-12-12 | Feature, Preventive, Corrective | Waiting list with automatic promotion; `EnrollmentPolicy` refactoring; BUG-04 | tag `milestone5` (`7835890`) |
| 6 - QA / Handover | 2026-12-13 | QA, Corrective, Documentation | 36-case regression suite; BUG-05 fixed; final documentation | tag `v1.0.0` |

## Baseline (inherited system)

- **Product:** SmartCourseHub, a course registration system for admins, instructors and students.
- **Technology:** React 19 single-page website (`/client`) + Spring Boot 3.4.1 REST API (`/server`), Java 17 bytecode,
  Maven, Spring Security with JWT, Spring Data JPA, MySQL 8 (`smartcoursehub_db`), course catalogue seeded from CSV.
- **State at hand-over to the team:** working core features (sign-in, course browse and enroll, instructor attendance
  and assignments, admin user/course/section management), but 3 confirmed defects, no waiting list, desktop-only
  tables, no way to start without MySQL, and duplicated enrollment rules. The backend had 1 test (the application
  starts) and the website 20 component tests, so most business rules were untested.

## Every request and its final status

| ID | Type | Problem | What was done | Final status |
| --- | --- | --- | --- | --- |
| BUG-01 | Corrective | Anyone could register as ADMIN through the public sign-up | Public sign-up restricted to STUDENT | Closed (M3); RT-10 passes in M6 |
| BUG-02 | Corrective | Generating weekly sessions twice duplicated them | Section lock + reuse of existing sessions | Closed (M3); 6 tests pass |
| BUG-03 | Corrective | Marking attendance twice created two rows | Locked upsert, summaries count distinct sessions | Closed (M3); 12 tests pass |
| MR-04 | Adaptive | Desktop-only tables, crowded navigation, MySQL required to start | M4-AD-01..03: cards below 1200 px, collapsible menu, `local` H2 profile; M5-AD-01 configurable CORS | Closed (M4/M5); Java 17 runtime not tested |
| MR-05 | Perfective | Hard to find a suitable section | M4-PF-01..03: course details, normalised search, semester + open-seat filters, seat guide | Closed (M4); RT-11..14 pass |
| MR-06 | Preventive | Capacity/eligibility checks copied in several places | M5-PV-01..02: `EnrollmentPolicy`, status constants; 8 characterization tests before and after | Closed (M5) |
| MR-07 | Feature | No waiting list for full sections | M5-WL-01..04: join/leave, position, automatic first-eligible promotion, locking, admin viewer | Closed (M5); RT-19..23, RT-27 pass |
| BUG-04 | Corrective (found M5) | Admin token on a student-only action gave 400 instead of 403 | `AccessDeniedException` handler returns 403 | Closed (M5) |
| BUG-05 | Corrective (found M5, fixed M6) | A disabled, deleted or re-roled account kept working with its old login for up to 24 h (on the M5 server a disabled student could still enroll); broken logins showed "Could not load ..." | `JwtFilter` checks the account on every request and answers 401; website signs out and explains why (ADR-006) | Closed (M6); `SessionValidityRegressionTest` 6/6, RT-29, RT-32 pass |
| DOC-01 | Documentation (M6) | Setup guide told users to create a `.env` file, which the backend never reads | Setup guide rewritten: variables set in shell or IDE | Closed (M6) |
| DOC-02 | Documentation (M6) | Setup guide pointed to `/actuator/health`, which answers 403 without a login; API doc listed a wrong user-status endpoint and an instructor sign-up that no longer exists | Corrected `setup.md` and `api.md` | Closed (M6) |

## Known limitations at release v1.0.0

| # | Limitation | Impact | Suggested next step |
| --- | --- | --- | --- |
| L-1 | Java 17 runtime never tested (only Java 21 running Java 17 bytecode) | Low | Run the suites once on a Java 17 JDK |
| L-2 | Waiting-list locking was load-tested on H2, not on MySQL | Low - InnoDB `SELECT ... FOR UPDATE` is standard | Repeat the 20-thread test against MySQL |
| L-3 | Promotion is automatic; no e-mail and no "accept within N hours" | Low - status shown on My Courses / My Waiting List | Add notifications if required |
| L-4 | Seeded passwords (`admin123`, `password123`) are fixed | High in a shared installation | Change them on first deployment |
| L-5 | `/actuator/health` requires a login | Low | Permit it in `SecurityConfig` if monitoring needs it |
| L-6 | Real phones and screen readers not tested (browser emulation only) | Low | Manual check on devices |
| L-7 | Historical duplicate rows from before M3 (BUG-02/03) are kept, not deleted | Low - summaries count distinct sessions | Optional clean-up script |

## Test growth

| After | Backend tests | Website tests | Browser checks |
| --- | --- | --- | --- |
| Baseline | 1 (context loads) | 20 (some out of date, refreshed in `a97b985`) | none |
| M3 | 30 | - | live API/MySQL checks per bug |
| M4 | 32 | 33 | 19 |
| M5 | 57 | 43 | 23 |
| M6 | **63** | **45** | **36 documented regression cases** |

# Updated Maintenance Request Log (after Milestone 5)

Continues the Milestone 2 log (MR IDs), the Milestone 3 defect records (BUG IDs) and the Milestone 4 work items.
Milestone 5 work items are children of MR-06 (preventive) and MR-07 (waiting list).

| ID | Parent | Type | Request / evidence | Severity / priority | Status after M5 |
| --- | --- | --- | --- | --- | --- |
| BUG-01 | - | Corrective | Public registration granted ADMIN | Critical / P0 | Closed in M3; re-verified in M5 (HTTP 400 via API, `AuthSecurityRegressionTest` 12/12) |
| BUG-02 | - | Corrective | Duplicate weekly class sessions | Medium / P1 | Closed in M3; regression 6/6 in M5 |
| BUG-03 | - | Corrective | Duplicate attendance rows | High / P1 | Closed in M3; regression 12/12 in M5 |
| MR-04 | - | Adaptive | Environment / compatibility | Medium / P2 | Implemented in M4 (M4-AD-01..03). M5 adds `APP_CORS_ALLOWED_ORIGINS` (M5-AD-01). Java 17 runtime still untested |
| MR-05 | - | Perfective | Course filtering and seat guidance | Low / P3 | Closed in M4; filters, seat guide and search re-checked in M5 browser run |
| **MR-06** | - | **Preventive** | Repeated eligibility / capacity checks | Medium / P2 | **Closed in M5** - see M5-PV-01..02 |
| M5-PV-01 | MR-06 | Preventive | Capacity check written 3 times (2x in `enroll()`, 1x in `SectionsService.update()`); "already in course" and section lookup inline | Medium / P2 | Done - `EnrollmentPolicy`; `enroll()` 45 -> 18 lines, 6 -> 1 `if`; 8/8 characterization tests before **and** after |
| M5-PV-02 | MR-06 | Preventive | 14 `"ENROLLED"` / `"DROPPED"` string literals across 5 services | Low / P3 | Done - `EnrollmentStatus` constants (2 definitions left) |
| **MR-07** | - | **Required feature** | Waiting list with first-eligible promotion (WL-01..WL-12) | Medium / P2 | **Closed in M5** - see M5-WL-01..04; all 12 criteria passed |
| M5-WL-01 | MR-07 | Feature | Join / cancel, no duplicates, own status and position | Medium / P2 | Done - `WaitlistService`, `WaitlistController`, My Waiting List page |
| M5-WL-02 | MR-07 | Feature | Seat opens -> first eligible student enrolled; ineligible skipped with reason; other queue places released | Medium / P2 | Done - `promoteWaiting()` on drop and capacity increase |
| M5-WL-03 | MR-07 | Feature | Concurrency and rollback | High / P1 | Done - section row lock; 20-thread race test (exactly 2 of 2 seats); rollback test |
| M5-WL-04 | MR-07 | Feature | Admin view of the queue | Low / P3 | Done - `GET /api/admin/sections/{id}/waitlist` + Sections page viewer |
| **BUG-04** | - | Corrective (found in M5) | ADMIN token on a STUDENT-only endpoint returned **400** instead of **403** (`@PreAuthorize` denial caught by the generic RuntimeException handler) | Low / P3 | **Fixed in M5** - `AccessDeniedException` handler returns 403; covered by `WaitlistFeatureTest.wl04InvalidRequests` |
| M5-AD-01 | MR-04 | Adaptive | CORS origin hard-coded to `http://localhost:3000` | Low / P3 | Done - `APP_CORS_ALLOWED_ORIGINS` (default unchanged) |

## Known limitations / not done in M5
- **JWT of a deactivated account stays valid until it expires** (pre-existing; `JwtFilter` does not re-check `enabled`). M5 guards the new waiting-list actions (`requireActiveStudent`) and skips deactivated students at promotion time, but other endpoints are unchanged. Proposed for M6 review.
- Promotion is automatic (ADR-004); there is no "offer and accept within N hours" step and no e-mail notification - the student sees the result on My Courses / My Waiting List.
- Browser checks ran on the built-in H2 database (`local` profile). MySQL gets the new `waitlist_entries` table automatically on the next start (`ddl-auto=update`); MySQL row locking (`SELECT ... FOR UPDATE`) is standard InnoDB behaviour but was not load-tested on MySQL.
- Java 17 runtime, real phones and screen readers not tested (same as M4).

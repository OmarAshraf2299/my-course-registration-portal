# Updated Maintenance Request Log (after Milestone 4)

Continues the Milestone 2 log (MR IDs) and the Milestone 3 defect records (BUG IDs). Milestone 4 work items are
children of the documented requests MR-04 (adaptive) and MR-05 (perfective).

| ID | Parent | Type | Request / evidence | Severity / priority | Status after M4 |
| --- | --- | --- | --- | --- | --- |
| BUG-01 | - | Corrective | Public registration granted ADMIN | Critical / P0 | Closed in M3; re-verified in M4 (HTTP 400, role not granted) |
| BUG-02 | - | Corrective | Duplicate weekly class sessions | Medium / P1 | Closed in M3; Maven regression (6 tests) passed in M4 |
| BUG-03 | - | Corrective | Duplicate attendance rows | High / P1 | Closed in M3; Maven regression (12 tests) passed in M4 |
| MR-04 | - | Adaptive | Environment / compatibility: Java 17 target on JDK 21, MySQL-only startup, narrow screens | Medium / P2 | **Implemented (partly verified)** - see M4-AD-01..03; Java 17 runtime still untested |
| M4-AD-01 | MR-04 | Adaptive | Tables overflowed at 360 px (779 / 837 px tables in 264 px wrappers); Enroll/Drop hard to reach | Medium / P2 | Verified - cards below 1200 px, no horizontal overflow at 360/390/768/1024/1440 px |
| M4-AD-02 | MR-04 | Adaptive | Navigation crowded at tablet width; account trigger was a div | Medium / P2 | Verified - collapsible menu, native labeled Account button |
| M4-AD-03 | MR-04 | Adaptive | Backend could only start with a MySQL 8 server and password | Medium / P2 | Verified - `local` H2 profile, `LocalProfileCompatibilityTest`, live run serving 136 sections; Windows JDK socket workaround documented |
| MR-05 | - | Perfective | Improve course filtering and seat-availability guidance | Low / P3 | **Implemented and verified** - see M4-PF-01..03 |
| M4-PF-01 | MR-05 | Perfective | Students could not see course description / credit hours before enrolling | Low / P3 | Verified - Course Details modal + 2 additive DTO fields |
| M4-PF-02 | MR-05 | Perfective | Search unlabeled, no whitespace/case normalisation, no recovery from no results | Low / P3 | Verified - labeled normalised search, status messages, Clear Search |
| M4-PF-03 | MR-05 | Perfective | No way to filter by semester or hide full sections; 3 seats and 30 seats looked identical (both green) | Low / P3 | Verified - semester filter, open-seats switch, open / almost-full / full seat guide |
| MR-06 | - | Preventive | Consolidate repeated eligibility/capacity checks | Medium / P2 | Open - planned for Milestone 5 |
| MR-07 | - | Required feature | Waiting list with first-eligible promotion | Medium / P2 | Open - planned for Milestone 5 (WL-01..WL-12) |

Unresolved / not tested in M4: Java 17 runtime, real phones, screen readers, live admin and instructor browser sessions
(their authorization was covered by Maven MockMvc tests).

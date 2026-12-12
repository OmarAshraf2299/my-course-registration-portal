# Milestone 5 Progress Summary - Waiting List and Preventive Maintenance

Team: Omar Ashraf, Amr Wael, Miral Adel, Eman Ayman, Moamen Mohamed.

- **Waiting list delivered (MR-07):** students join a full section's queue, see their position, can leave; when a seat
  opens the first eligible student is enrolled automatically with a clear status. Admins can see each queue.
  All 12 acceptance criteria from Milestone 2 (WL-01..WL-12) pass.
- **Preventive refactoring (MR-06):** enrollment rules moved into `EnrollmentPolicy`; `enroll()` 45 -> 18 lines;
  3 duplicated capacity checks -> 1 rule; behaviour proven unchanged by 8 characterization tests run before and after.
- **Validation / limits / access control reviewed:** added a section row lock (race test: 20 students, 2 seats ->
  exactly 2), fixed BUG-04 (role denial returned 400, now 403).
- **Tests:** Maven 57/57, React 43/43, build OK, 23/23 browser/API checks with 14 screenshots.
- **Existing features preserved:** all Milestone 3 and 4 regression tests pass; enroll/drop messages unchanged.
- **Open items:** deactivated accounts keep a valid token until expiry (pre-existing); MySQL locking not load-tested;
  Java 17 runtime not tested.

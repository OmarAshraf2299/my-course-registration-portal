# Testing Guide (Milestone 6)

Three layers of tests protect SmartCourseHub. Run all three before a release.

| Layer | Where | Count (v1.0.0) | Command |
| --- | --- | --- | --- |
| Backend unit / integration (JUnit 5, MockMvc, H2) | `server/src/test/java` | 63 tests in 9 classes | `cd server; .\mvnw.cmd test` |
| Website component tests (Jest, Testing Library) | `client/src/**/*.test.js` | 45 tests in 10 suites | `cd client; npm test -- --watchAll=false` |
| Documented regression suite (real browser + API) | `Milestone6_Final_Evidence/tools/m6-regression-suite.mjs` | 36 test cases | see below |

## Backend test classes

| Class | What it protects |
| --- | --- |
| `AuthSecurityRegressionTest` | M3 BUG-01: public sign-up cannot create an ADMIN; role checks |
| `WeeklySessionRegressionTest` | M3 BUG-02: weekly sessions are not duplicated |
| `AttendanceRegressionTest` | M3 BUG-03: one attendance row per student and session |
| `LocalProfileCompatibilityTest` | M4: the `local` (H2) profile starts |
| `EnrollmentCharacterizationTest` | M5 MR-06: enrollment behaviour pinned before and after the refactoring |
| `WaitlistFeatureTest` | M5 MR-07: waiting-list criteria WL-01..WL-11, BUG-04 |
| `WaitlistConcurrencyAndRollbackTest` | M5 WL-12: 20 parallel requests for 2 seats, duplicate joins, rollback |
| `SessionValidityRegressionTest` | M6 BUG-05: tokens of disabled, deleted or re-roled accounts and broken/expired tokens get 401 |
| `SmartCourseHubApplicationTests` | application context starts |

## Documented regression suite

Drives headless Chrome through the real website and calls the API. It records, for every case, the ID, area,
expected result, actual result and Passed/Failed, and saves screenshots.

Areas: login (RT-01..06), registration (RT-07..10), search (RT-11..14), enrollment and withdrawal (RT-15..18),
waiting list (RT-19..23), administrator workflows (RT-24..28, RT-31), security (RT-29, RT-30, RT-32..34),
phone/tablet layout (RT-35, RT-36).

**Use a throw-away database only.** The suite changes capacities and creates accounts.

```powershell
# 1. backend on the built-in H2 database, port 8091
$env:SPRING_PROFILES_ACTIVE = "local"; $env:PORT = "8091"
$env:APP_CORS_ALLOWED_ORIGINS = "http://localhost:3100"; $env:JWT_SECRET = "<32+ characters>"
java -jar server\target\smart-course-hub-0.0.1-SNAPSHOT.jar

# 2. website built for that backend, served on port 3100 (second window)
cd client; $env:REACT_APP_API_BASE_URL = "http://localhost:8091"; npm run build
node ..\..\Milestone6_Final_Evidence\tools\serve-spa.mjs build 3100

# 3. run the suite (third window, Google Chrome installed)
node ..\..\Milestone6_Final_Evidence\tools\m6-regression-suite.mjs http://localhost:3100 http://localhost:8091
```

Results: `Milestone6_Final_Evidence/test-results/regression-results.md` (table) and `.json`; screenshots in
`Milestone6_Final_Evidence/screenshots/`. The process exit code is 0 only when every case passed.

## Adding a test for a new defect
1. Write a failing test that reproduces the defect (backend class or React test).
2. Fix the code; the test must pass and the full suites must stay green.
3. If users can see the defect, add a case to the regression suite and record it in `docs/maintenance-history.md`.

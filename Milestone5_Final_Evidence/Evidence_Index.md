# Milestone 5 Evidence Index

Repository: https://github.com/OmarAshraf2299/my-course-registration-portal - branch `milestone5-waiting-list-and-preventive`, tag `milestone5`.

| What the guide asks for | Where |
| --- | --- |
| Working waiting-list feature and demonstration evidence | `screenshots/00..13*.png`, `screenshots/results.json`, `tools/m5-waitlist-checks.mjs` |
| Refactoring before/after explanation | `Refactoring_Before_After.md`, `test-results/characterization-before-refactor.txt`, `...-after-refactor.txt` |
| Changed-module diagram | `diagrams/changed-modules.svg` (`.png`) |
| Feature tests and edge-case results | `Feature_and_Edge_Case_Test_Results.md`, `test-results/` |
| Updated maintenance log | `Updated_Maintenance_Request_Log.md` |
| Progress summary | `Progress_Summary.md` |
| Report | `report/Milestone5_Report.pdf` (HTML source alongside) |
| Updated documentation | `student-course-hub-master/README.md`, `CHANGELOG.md` (1.3.0), `docs/api.md`, `docs/architecture.md`, `docs/decisions.md` (ADR-004, ADR-005), `docs/usage.md`, `docs/setup.md` |

## How to reproduce
```powershell
cd student-course-hub-master/server
./mvnw test                                   # 57 tests
cd ../client; npm test -- --watchAll=false    # 43 tests
```
Browser run: start the backend with `SPRING_PROFILES_ACTIVE=local`, `PORT=8091`, `APP_CORS_ALLOWED_ORIGINS=http://localhost:3100`,
build the client with `REACT_APP_API_BASE_URL=http://localhost:8091`, serve it with `node Milestone5_Final_Evidence/tools/serve-spa.mjs <build-folder> 3100`, then
`node Milestone5_Final_Evidence/tools/m5-waitlist-checks.mjs`.

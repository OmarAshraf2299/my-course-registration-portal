# Milestone 6: Final Quality Assurance and Handover (evidence)

Release **v1.0.0**, branch `milestone6-final-qa-and-handover`.
Team: Omar Ashraf, Amr Wael, Miral Adel, Eman Ayman, Moamen Mohamed.

## Progress summary
- **Regression suite:** 36 documented cases (RT-01..RT-36) were run in a real browser. They cover login, search, registration, enrollment, withdrawal, the waiting list, administrator workflows, security and phone/tablet layout. **36 / 36 passed.**
- **Automated suites:** 63 / 63 backend tests passed (9 classes) and 45 / 45 website tests passed (10 suites).
- **BUG-05 fixed:** a disabled, deleted or changed account kept working with its old login. Now every request re-checks the account. The before/after was measured on the Milestone 5 and Milestone 6 servers with the same script.
- **Documentation finalised:** setup, API, architecture, decisions (ADR-006), development, user guide, the new testing guide and the new maintenance history. The documentation errors DOC-01 and DOC-02 were corrected.
- **Open defects:** none. Known limitations are listed in the test report (section 4) and in `docs/maintenance-history.md`.

## Contents
| Path | What it is |
|---|---|
| `report/Milestone6_Final_Report.pdf` | Final report, 10 pages: baseline, issues, changes, impact analysis, testing, lessons learned, contributions |
| `report/Milestone6_Test_Report.pdf` | Test report, 6 pages: environment, all 36 cases with expected/actual/status, suites, defects |
| `presentation/SmartCourseHub_Final_Presentation.pptx` | 15 slides with speaker notes and timings |
| `presentation/Demo_Script.md` | Step-by-step live demo, preparation and backup plan |
| `test-results/regression-results.{json,md}` | Raw and readable results of the 36-case run |
| `test-results/maven-suite-summary.txt`, `surefire/` | Backend test output |
| `test-results/react-suite-summary.txt` | Website test output |
| `test-results/bug05-before-after.md` | BUG-05 measured on the M5 server versus the M6 server |
| `screenshots/` | Screenshots from the regression run, plus BEFORE/AFTER for BUG-05 |
| `tools/` | Scripts that produced the results and the test report |

## Re-running the regression suite
Start the backend with the `local` profile and serve the website build, then run
`node tools/m6-regression-suite.mjs`. See `docs/testing.md` for the ports and options.

## Still to do by the team
The contribution table on page 10 of the final report is left blank on purpose. Each member fills in their own row before submission.

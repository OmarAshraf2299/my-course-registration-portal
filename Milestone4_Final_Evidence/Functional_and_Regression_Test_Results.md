# Functional and regression test results

Executed on December 11, 2026. Browser checks used headless Chromium with emulated CSS viewports against the running React server on port 3000 and Spring Boot on port 8081. The browser used an independently generated synthetic student. The final live student sections response returned HTTP 200, 136 sections, and the description and credit-hour fields.

## Final outcomes

| Area | Status | Actual result |
| --- | --- | --- |
| Responsive Browse and My Courses | Passed | At 360, 390, 768, and 1024 px, compact cards rendered. At 1440 px, desktop tables rendered. The course pages fit the viewport at all five widths. Enroll and Drop were visible and hit-testable. Drop confirmation opened and Cancel preserved enrollment at every width. |
| Navigation and keyboard interaction | Passed | Navigation expanded below the breakpoint with Enter. At all widths the native Account button opened with Enter, Sign Out was available, and Escape dismissed the menu. Open navigation fit the viewport. |
| Search | Passed | Live mixed-case name, code, and instructor searches matched results calculated from the section response. The unmatched query produced feedback. Clear Search reset the input, restored its focus, and showed the list again. React tests also covered partial matches, an absent field, an empty catalog, and retry after loading fails. |
| Course Details | Passed | Real API values matched the modal fields for two sections sharing a course code. The browser opened details with Enter and dismissed them with Escape and Close details. Both dismissals returned focus and kept the search. React tests exercised empty description, missing credits, schedule, and room. |
| Registration, login, and logout | Passed | Live public registration returned HTTP 200 with STUDENT. Login opened the student dashboard. Browser logout returned to login and cleared local storage session keys. Missing, disallowed, and permitted role behavior was exercised by Maven. |
| Enrollment and withdrawal | Passed | The browser enrolled after viewing details, the API returned the active enrollment, and confirming Drop recorded DROPPED. Available seats returned to the pre-test count. The screenshot fixture enrollment was withdrawn separately, and the synthetic evidence student's active enrollment count returned to zero. |
| Student and administrator authorization | Passed | The live student and anonymous checks both returned HTTP 403 for their restricted calls. MockMvc verified that an administrator could authenticate and use authorized administration endpoints. A student could read student sections and was denied the admin course detail route. |
| Milestone 3 regressions | Passed | Maven passed 12 attendance, 6 weekly-session, and 12 authorization/API tests, plus the Spring application smoke test. This covers duplicate attendance, duplicate weekly sessions, and public privileged registration controls. |
| React full suite | Passed | Final rerun passed all 28 tests across 8 suites. The first full run had 3 failures in the unchanged instructor Assignments suite. That suite subsequently passed all 3 tests on the pre-change source snapshot and in the final full rerun. |
| React production build | Passed | `npm run build` exited 0 and emitted the production bundles. |
| Spring Boot Maven suite | Passed | 31 tests, 0 failures, 0 errors, 0 skipped. Ran on Java 21 and compiled with Java 17 target compatibility. The Maven wrapper setup failed locally, so the cached Maven 3.9.12 executable was used directly. The first offline attempt lacked the Surefire plugin. |
| Separate real-device, screen-reader, or Java 17 runtime runs | Not Run | Responsive checks used Chromium viewport emulation and keyboard interaction. Java 17 runtime and assistive technology were outside the executed checks. |
| Live administrator and instructor browser sessions | Not Run | Role authorization was verified through API and MockMvc tests. Screenshot and browser workflow evidence uses the student role. |

The final browser run has 24 passed checks, zero failed, and 5 layout observations. An earlier browser enrollment attempt targeted a second section for a course the evidence student already held. The application enforced its existing one-section-per-course rule. The final run selected a different course and verified enrollment and withdrawal.

[Before measurements](results-before.json) · [After browser checks](results-after.json) · [React suite](react-suite-summary.txt) · [Maven suite](maven-suite-summary.txt) · [Production build](production-build-summary.txt)

## Final run on branch `milestone-adaptive-and-perfective` (December 11, 2026)

Backend: Spring Boot on port 8081 with `SPRING_PROFILES_ACTIVE=local` (embedded H2, 136 seeded sections). Frontend: React dev server on port 3000.
Browser: headless Chrome driven by `tools/m4-final-checks.mjs`. Synthetic accounts are generated per run; passwords are not stored.

| ID | Check | Status | Actual result |
| --- | --- | --- | --- |
| FT-01 | Registration through the UI | Passed | Redirected to /student, stored role STUDENT |
| FT-02 | Logout | Passed | Returned to /login, token removed |
| FT-03 | Login through the UI | Passed | Student dashboard opened |
| FT-04..07 | Browse page with filters at 1440 / 768 / 390 / 360 px | Passed | scrollWidth equals viewport; semester filter and switch inside viewport |
| FT-08 | Seat guide | Passed | 1 full, 2 almost-full badges plus open badges |
| FT-09 | Open seats only | Passed | 136 -> 135 sections (full section hidden) |
| FT-10 | Semester + open seats combined | Passed | 8 semesters offered; one semester -> 18 sections |
| FT-11 | No-match message and Clear Search | Passed | Message mentions selected filters; Clear resets text, semester, switch; focus on search |
| RT-01 | Name / code / instructor search (M4 regression) | Passed | "cse-101"=4, "APPLICAT"=8, "  Ms.Ayesha "=2 |
| RT-02 | Course Details + Escape (M4 regression) | Passed | Modal shown, Escape closed it |
| RT-03 | Enrollment from filtered list | Passed | CSE-103 seats 3 -> 2 |
| RT-04 | Withdrawal (Drop) | Passed | Status DROPPED, seats 2 -> 3 |
| RT-05 | Collapsed navigation at 390 px | Passed | Menu expanded with all student links |
| RT-06 | Access control | Passed | student -> admin API 403; anonymous -> student API 403 |
| RT-07 | Milestone 3 BUG-01 | Passed | Public ADMIN registration rejected (HTTP 400) |
| AD-03 | `local` profile (MR-04) | Passed | 136 sections served without MySQL |

**Totals:** browser 19/19 passed, React 33/33 (8 suites), Maven 32/32, production build exit 0.
Raw data: [results-final-after.json](results-final-after.json), [results-final-before.json](results-final-before.json),
[react-suite-summary-final.txt](react-suite-summary-final.txt), [maven-suite-summary-final.txt](maven-suite-summary-final.txt),
[production-build-summary-final.txt](production-build-summary-final.txt). Screenshots: `screenshots/final/`.

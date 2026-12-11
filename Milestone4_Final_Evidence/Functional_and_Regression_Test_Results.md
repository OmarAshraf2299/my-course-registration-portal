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

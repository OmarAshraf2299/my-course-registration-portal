# Evidence index

The before images show the original branch revision. The after images show the same live development portal, synthetic student, viewport sizes, and pages after implementation. Images are Chromium screenshots. The account shown is synthetic, and the catalog shows existing course and instructor display fields. Evidence excludes credentials, tokens, user IDs, raw server logs, and database dumps. Test registrations and withdrawal history were preserved.

| Viewport | Before | After |
| --- | --- | --- |
| 360 × 800 | [Browse](screenshots/before/360-browse.png) · [My Courses](screenshots/before/360-my-courses.png) · [Navigation](screenshots/before/360-navigation.png) | [Browse](screenshots/after/360-browse.png) · [My Courses](screenshots/after/360-my-courses.png) · [Navigation](screenshots/after/360-navigation.png) |
| 390 × 844 | [Browse](screenshots/before/390-browse.png) · [My Courses](screenshots/before/390-my-courses.png) · [Navigation](screenshots/before/390-navigation.png) | [Browse](screenshots/after/390-browse.png) · [My Courses](screenshots/after/390-my-courses.png) · [Navigation](screenshots/after/390-navigation.png) |
| 768 × 1024 | [Browse](screenshots/before/768-browse.png) · [My Courses](screenshots/before/768-my-courses.png) · [Navigation](screenshots/before/768-navigation.png) | [Browse](screenshots/after/768-browse.png) · [My Courses](screenshots/after/768-my-courses.png) · [Navigation](screenshots/after/768-navigation.png) |
| 1024 × 768 | [Browse](screenshots/before/1024-browse.png) · [My Courses](screenshots/before/1024-my-courses.png) · [Navigation](screenshots/before/1024-navigation.png) | [Browse](screenshots/after/1024-browse.png) · [My Courses](screenshots/after/1024-my-courses.png) · [Navigation](screenshots/after/1024-navigation.png) |
| 1440 × 900 | [Browse](screenshots/before/1440-browse.png) · [My Courses](screenshots/before/1440-my-courses.png) · [Navigation](screenshots/before/1440-navigation.png) | [Browse](screenshots/after/1440-browse.png) · [My Courses](screenshots/after/1440-my-courses.png) · [Navigation](screenshots/after/1440-navigation.png) |

[Course Details at 390 px](screenshots/after/390-course-details.png) shows values served by the updated student sections API.

- [Implementation and affected files](Implementation_Report.md)
- [Maintenance request log](Updated_Maintenance_Request_Log.md)
- [Functional and regression results](Functional_and_Regression_Test_Results.md)
- [Git references](Git_Commit_References.md)

The screenshot manifest records the PNG dimensions and SHA-256 hashes. The ZIP includes a final Git log with all three milestone commits.

## Final additions (branch `milestone-adaptive-and-perfective`)

| Evidence | Location |
| --- | --- |
| Milestone 4 report (PDF) | `SmartCourseHub_Milestone4_Report.pdf` |
| Rationale and impact per change | `Milestone4_Rationale_and_Impact.md` |
| Maintenance log continuing M2/M3 IDs | `Updated_Maintenance_Request_Log.md` |
| Final functional and regression results | `Functional_and_Regression_Test_Results.md` (final section), `results-final-after.json` |
| MR-05 baseline (before filters) | `screenshots/final/before/` |
| Final screenshots (17) | `screenshots/final/after/` |
| Test and build summaries | `react-suite-summary-final.txt`, `maven-suite-summary-final.txt`, `production-build-summary-final.txt` |
| Browser check script | `tools/m4-final-checks.mjs` |

# Milestone 4 - Rationale and Impact Summary

Team: Omar Ashraf, Amr Wael, Miral Adel, Eman Ayman, Moamen Mohamed
Branch: `milestone-adaptive-and-perfective`

| Change | Documented user need (source) | What changed | Impact / risk control |
| --- | --- | --- | --- |
| M4-AD-01 Responsive course pages | MR-04 (M2 log): students on phones and tablets could not reach Enroll / Drop - measured 779 px table in 264 px wrapper | Section cards below 1200 px; desktop table kept above | Presentation only; cards call the same enroll / drop handlers. Verified at 5 widths |
| M4-AD-02 Navigation and Account | MR-04: crowded menu at 1024 px, non-button account trigger | Collapsible role-aware navbar, labeled Account button, focus styles | Role-aware links unchanged; logout re-tested |
| M4-AD-03 Run without MySQL | MR-04: compatibility of run profiles / DB (SRC-14..16) - system could only start with MySQL 8 | `local` profile on embedded H2; H2 runtime scope; Windows JDK socket fix documented | Default profile still MySQL; new profile opt-in only. Context test + live run |
| M4-PF-01 Course Details | MR-05: students needed course information to choose a section | Modal with description, credit hours, section details; 2 additive DTO fields | No new endpoint or migration; additive JSON fields |
| M4-PF-02 Clearer search | MR-05: search existed but gave no feedback | Label, trimming, case-insensitive matching, status text, Clear Search | Existing matching behaviour preserved (name/code/instructor) |
| M4-PF-03 Filters and seat guide | MR-05 asked explicitly for "course filtering and seat-availability guidance" | Semester filter, open-seats switch, open / almost full (<=5) / full badges | Client-side filtering over the same API data; enroll/drop paths unchanged |

## Measurements

| Measure | Before | After |
| --- | --- | --- |
| Browse page width at 360 px | table 779 px inside 264 px wrapper | page 360 px, no overflow |
| Ways to narrow 136 sections | text search only | text + semester + open seats (e.g. 136 -> 135 open -> 18 in one semester) |
| Seat colours | 2 (green >0, red 0) | 3 (green, yellow <=5, red full) |
| Backend start requirements | MySQL 8 server + password | MySQL **or** no database server (`local` profile) |
| Automated tests | React 28, Maven 31 | React 33, Maven 32 |

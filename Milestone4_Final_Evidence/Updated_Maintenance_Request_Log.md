# Updated Maintenance Request Log

| ID | Type | Request and observed cause | Student need | Implementation and verification |
| --- | --- | --- | --- | --- |
| M4-AD-01 | Adaptive | Narrow tables exceeded their wrappers. At 360 px, the Browse and My Courses tables needed 779 px and 837 px inside 264 px wrappers. | Read course schedules, seat availability, and status and reach Enroll or Drop at any supported width. | Shared responsive cards, desktop tables, scoped scroll and spacing, shared action handlers. See the viewport browser results. |
| M4-AD-02 | Adaptive | The account trigger rendered as a div and only showed initials on smaller screens. The original page overflowed at the recorded 1024 px layout. | Discover and operate navigation and account actions by touch or keyboard. | Bootstrap collapse, labeled buttons, visible focus, and account text wrapping. See navigation screenshots and browser results. |
| M4-PF-01 | Perfective | Blue course codes were static. The student sections response lacked course descriptions and credit hours. | Review the selected section before enrolling. | Course Details modal using the existing response and course lookup with two additive fields. See React, Maven, and browser evidence. |
| M4-PF-02 | Perfective | Search had no visible label, whitespace normalization, null handling, or reset action after no matches. | Find courses by known name, code, or instructor and recover from unmatched searches. | Accessible search and clear action, normalized matching, result status, distinct empty and load-failure states. See React and browser evidence. |

Milestone 3 BUG-01 (privileged registration), BUG-02 (duplicate weekly sessions), and BUG-03 (duplicate attendance) remain in the maintenance history. The current regression results record their rerun status.

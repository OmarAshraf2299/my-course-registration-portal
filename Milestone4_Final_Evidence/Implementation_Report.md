# SmartCourseHub Milestone 4 implementation

Implementation branch is `milestone4-adaptive-perfective`. The starting revision was `a97b9859e7cb94c05368f020ac0f32f7365e4877`.

## Adaptive Maintenance

Students need to navigate the portal, compare schedules, and enroll or withdraw with the controls in view on phones and tablets. Before implementation, both course screens had wide tables inside wrappers with hidden overflow. Browse also placed a fixed-width search input beside the heading. The mobile account control rendered as a div and showed initials alone. The existing navigation was crowded at 1024 px.

- The same role-aware Bootstrap navigation now collapses below 1200 px, uses a labeled navigation toggle and native Account button, wraps account text, and provides visible focus and larger touch targets. Selecting an existing navigation link or the brand closes the mobile menu.
- Browse and My Courses use section cards below 1200 px and retain desktop tables. Cards show the same section metadata and status and invoke the same page-level Enroll and Drop handlers as the tables. The shared card component only renders content and actions.
- The search header stacks at phone widths. Scoped styles remove excess nested page padding and allow horizontal scrolling inside desktop table wrappers if a future long row needs it.

## Perfective Maintenance

Students need to see what a course covers and verify details for a particular section before enrolling. The original blue course code was static text. Search performed case-insensitive substring matching, but leading spaces broke matches, missing fields could throw, and the no-match message gave no clear recovery action.

- A course-code button opens a modal for the selected section. The modal displays course name, code, description, credit hours, instructor, semester, schedule, room, and seat availability. Missing values have explicit messages. Escape and the visible controls dismiss it, and React Bootstrap restores focus to the triggering button. Search continues in place.
- Search matches partial names, codes, and instructors without regard to case and trims surrounding query whitespace. The labeled search and Clear Search action support keyboard access. A live status communicates match counts, empty catalog, and actionable no-match messages. Load failures show a retry action.
- The existing student sections endpoint returns two additional fields from the course already loaded by its service. The shared section DTO also serves existing administrator section responses, where the two fields are additive. Enrollment and withdrawal endpoints, route guards, and database schema are unchanged.

## Files and impact

| File under student-course-hub-master | Impact |
| --- | --- |
| client/src/App.css | Scoped navigation, course layout, and details styles. |
| client/src/components/Navbar.js | Shared responsive navigation and native account controls. |
| client/src/components/StudentSectionCard.js | Shared presentation for compact section and enrollment cards. |
| client/src/components/useCompactSectionLayout.js | Selects the card or table layout at the viewport breakpoint. |
| client/src/pages/student/AvailableCoursesPage.js | Responsive browsing, section details, search, and feedback. |
| client/src/pages/student/MyEnrollmentsPage.js | Responsive enrollment history and existing withdrawal flow. |
| client/src/pages/student/CourseDetailsModal.js | Accessible dialog for selected section details. |
| server/src/main/java/io/khadijah/smartcoursehub/dto/SectionsDTO.java | Additive description and credit hours fields. |
| server/src/main/java/io/khadijah/smartcoursehub/service/SectionsService.java | Maps stored course description and hours onto sections. |
| client/src/pages/student/AvailableCoursesPage.test.js | Covers search, empty and error states, section identity, fallbacks, dismissals, and enrollment. |
| server/src/test/java/io/khadijah/smartcoursehub/AuthSecurityRegressionTest.java | Verifies section/course data mapping and student access boundary using H2 and MockMvc. |

The previous milestone evidence and branch are retained separately. See the maintenance log, captured screenshots, and verification report included here.

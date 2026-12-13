# Milestone 6 regression suite - results

Run: 2026-12-13T16:28:22.043Z | website http://localhost:3100 | API http://localhost:8091 (Spring Boot, profile `local`, H2) | headless Chrome 1440x900

**36 of 36 passed, 0 failed.**

| ID | Area | Test case | Expected | Actual | Status |
|---|---|---|---|---|---|
| SETUP | Setup | Test data | - | open section CSE-101 Section A - TBD (#1); full section CSE-102 Section A - TBD (#2, capacity 1, filled); course CSE-103 sections #3 and #12 | Recorded |
| RT-01 | Login | Student signs in with valid credentials | Student dashboard opens (/student) | landed on /student, welcome shows "Amira!" | Passed |
| RT-02 | Login | Wrong password is refused | Stays on /login with "Invalid email or password" | still on /login, message "Invalid email or password" | Passed |
| RT-03 | Login | Administrator signs in | Admin dashboard (/admin) with "Dashboard Overview" | landed on /admin | Passed |
| RT-04 | Login | Instructor signs in | Instructor dashboard (/instructor) | landed on /instructor as Ms.Ayesha Seher | Passed |
| RT-05 | Login | Sign out, then open a protected page | Sent to /login | signed out; /student/courses redirected to /login | Passed |
| RT-06 | Login | Student opens an admin page | Redirected to the student dashboard | /admin/users -> /student | Passed |
| RT-07 | Registration | Register a new student through the form | Account created, student dashboard opens | registered and landed on /student; API login works | Passed |
| RT-08 | Registration | Passwords do not match | Form shows "Passwords do not match"; no account | message shown, account not created | Passed |
| RT-09 | Registration | Register an e-mail that already exists | 400 "Email already registered" | 400 "Email already registered" | Passed |
| RT-10 | Registration | Public sign-up asks for the ADMIN role (M3 BUG-01) | 400, no admin created | 400 "Public registration only permits the STUDENT role" | Passed |
| RT-11 | Search | Search by course code | Only sections of that course are listed | 4 row(s), all CSE-101 | Passed |
| RT-12 | Search | Search by instructor name | Sections taught by that instructor are listed | "Ms.Ayesha Seher" found CSE-101 | Passed |
| RT-13 | Search | Semester filter + "open seats only" (M4 MR-05) | Full section disappears when the switch is on | CSE-102: 2 sections -> 1; the full Section A is hidden | Passed |
| RT-14 | Search | Search with no match | Helpful "No courses match" message | message shown | Passed |
| RT-15 | Enrollment | Enroll in an open section through Browse | Success message; seats go down by 1 | "Successfully enrolled"; seats 30 -> 29 | Passed |
| RT-16 | Enrollment | Enroll in a second section of the same course | 400 "You are already enrolled in a section for this course." | 400 "You are already enrolled in a section for this course." | Passed |
| RT-17 | Withdrawal | Withdraw from My Courses (Drop -> Confirm Drop) | Course leaves My Courses; seat returned | dropped; seats 29 -> 30 | Passed |
| RT-18 | Withdrawal | Re-enroll after withdrawing | 200; the dropped row is re-used | 200; one enrollment row, status ENROLLED | Passed |
| RT-19 | Waiting list | Join the waiting list of a full section (Browse) | Badge "On waiting list - position 1 of 1" | position 1 of 1 shown | Passed |
| RT-20 | Waiting list | Join the same waiting list twice | 400 "You are already on the waiting list for this section." | 400 "You are already on the waiting list for this section." | Passed |
| RT-21 | Waiting list | A student drops the full section | First in line is enrolled automatically; capacity kept | promoted; section 1/1 | Passed |
| RT-22 | Waiting list | Leave a waiting list | Entry closed ("You left the waiting list.") | 200; entry CANCELLED, "You left the waiting list." | Passed |
| RT-23 | Waiting list | Withdraw when nobody is waiting | Seat is simply freed | section 0/1, waiting 0 | Passed |
| RT-24 | Administrator | Create a course through Course Management | Course appears in the list | M6-1B6B listed | Passed |
| RT-25 | Administrator | Delete that course | Course no longer listed | M6-1B6B deleted | Passed |
| RT-26 | Administrator | Reduce capacity below the enrolled count | 400 "Cannot reduce capacity below current enrollment count: N" | 2 enrolled, capacity 1 requested: 400 "Cannot reduce capacity below current enrollment count: 2" | Passed |
| RT-27 | Administrator | Open the waiting-list viewer of a section | Students listed in queue order | 1. Eli Student, 2. Fay Student | Passed |
| RT-28 | Administrator | Disable a student on User Management | Status badge changes to Inactive | Gus Student shows Inactive | Passed |
| RT-29 | Security | Disabled student's open session (M6 BUG-05) | Next action signs them out with "Your session is no longer valid..." | redirected to /login with the notice; API answers 401 | Passed |
| RT-30 | Security | Disabled student tries to sign in | "Account is deactivated. Please contact administrator." | refused with the deactivated message | Passed |
| RT-31 | Administrator | Enable the student again | Student can sign in again | enabled; signed in to /student | Passed |
| RT-32 | Security | Browser holds an old/broken login (the "Could not load" case) | Signed out with a notice instead of an error page | redirected to /login with the notice | Passed |
| RT-33 | Security | Student token on an admin endpoint (M5 BUG-04) | 403 | 403 (blocked by the URL rule for /api/admin/**) | Passed |
| RT-34 | Security | No token on a student endpoint | 403 | 403 | Passed |
| RT-35 | Compatibility | Phone width 390 px: Browse page (M4) | No sideways scrolling; sections shown as cards | page width 390px of 390px | Passed |
| RT-36 | Compatibility | Tablet width 768 px: My Courses | No sideways scrolling | page width 768px of 768px | Passed |

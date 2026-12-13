# User Guide & Workflows

This document outlines the core workflows for Administrators, Instructors, and Students within **Student Course Hub**.

---

## Access & Roles Overview

| Role | Access Level | Responsibilities |
| :--- | :--- | :--- |
| **`ADMIN`** | Full System Access | User CRUD, account enable/disable, course catalog management, section allocation. |
| **`INSTRUCTOR`** | Assigned Sections | Roster inspection, session generation, attendance logging, assignment creation & grading. |
| **`STUDENT`** | Enrolled Sections | Course catalog search, section registration/dropping, attendance view, grade & GPA tracking. |

---

## 1. System Administrator Workflow

![Administrator Portal Dashboard](../assets/images/admin_dashboard.jpg)

### User Account Management
1. Log in with admin credentials (`admin@smartcoursehub.com` / `admin123`).
2. Navigate to **User Management** (`/admin/users`).
3. Click **Create New User** to register a new Student, Instructor, or Administrator account.
4. Toggle user account status (**Disable** / **Enable**) to manage platform access without deleting records. Since Milestone 6 a disabled user is signed out at their next click, not only at their next sign-in.

### Course Catalog & Section Creation
1. Navigate to **Courses** (`/admin/courses`) to create or update course codes and credit hours.
2. Navigate to **Sections** (`/admin/sections`) to allocate course sections to term semesters, rooms, and assigned faculty instructors.

---

## 2. Faculty Instructor Workflow

![Instructor Attendance Portal](../assets/images/instructor_attendance.jpg)

### Managing Section Rosters & Attendance
1. Log in with instructor credentials.
2. View assigned sections on the **Instructor Dashboard** (`/instructor`).
3. Select a section to view enrolled student rosters and details (`/instructor/sections/:id`).
4. Click **Generate Weekly Sessions** to create term class dates.
5. Click **Mark Attendance** for a session to set student statuses (`PRESENT`, `ABSENT`, `LATE`, `EXCUSED`).

### Creating & Grading Coursework
1. Navigate to **Manage Assignments** (`/instructor/sections/:id/assignments`).
2. Create an assignment specifying title, total marks, and deadline.
3. Click **Grades** to view student submissions and record numeric scores.

---

## 3. Enrolled Student Workflow

![Student Academic Progress Dashboard](../assets/images/student_progress.jpg)

### Course Registration & Drop
1. Log in with student credentials.
2. Browse open courses in **Available Courses** (`/student/courses`).
3. Click **Enroll** to register for an open section seat (system verifies capacity limits and duplicate course checks).
4. Manage current active enrollments under **My Courses** (`/student/enrollments`). To withdraw, click **Drop** and confirm with **Drop Course**; the seat goes back to the section (or to the first student on its waiting list).

### Finding the Right Section (Milestone 4)
1. Type part of a course name, code or instructor in **Search by name, code, or instructor** (upper/lower case and extra spaces do not matter).
2. Narrow the list with the **Semester** drop-down.
3. Switch on **Only show sections with open seats** to hide full sections.
4. Read the seat badge: green = open, yellow = almost full (5 seats or fewer), red = full.
5. Click a blue course code to open **Course Details** (description, credit hours, instructor, schedule, room, seats). Close it with **Close details** or **Esc**; your search stays in place.
6. **Clear Search** resets the text and both filters at once.
7. On phones and tablets the list is shown as cards and the menu is behind the ☰ button.

### Waiting List for Full Sections (Milestone 5)
1. On **Browse**, a full section shows **Join Waiting List** instead of Enroll. Click it - the message tells you your position.
2. The section now shows **On waiting list - position X of Y** and a **Leave** button. You cannot join the same section twice.
3. **Waiting List** in the menu lists your places with position and status, and a history of earlier places.
4. When a seat opens (someone drops, or the admin adds seats) the first eligible student in line is **enrolled automatically**. You will see the course under **My Courses** and the status **Enrolled from waiting list** with the note "A seat opened and you were enrolled automatically."
5. If you enroll in another section of the same course, your other waiting places for that course are closed automatically.
6. Entries are **Skipped** (with a reason) if, when your turn comes, your account is deactivated or you are already in the course; the next student is served instead.

**Admins:** on **Sections**, the **Waiting List** button shows the queue in promotion order. Raising a full section's capacity enrolls waiting students into the new seats.

### "Your session is no longer valid" (Milestone 6)
If the Sign In page shows **Your session is no longer valid. Please sign in again.**, the server refused your saved login:
your account was disabled or changed by an administrator, the login expired, or the system was restarted with new
security settings. Sign in again. If sign-in says the account is deactivated, contact the administrator.

### Academic Progress & GPA Tracking
1. Navigate to **Academic Progress** (`/student/progress`).
2. Filter by semester term or view cumulative GPA, total earned credit hours, and detailed grade reports.

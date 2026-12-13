# API Specification

## Base URL
```
http://localhost:8081/api
```

## Authentication Header
Protected endpoints require HTTP Bearer token:
```
Authorization: Bearer <jwt_token>
```

---

## Authentication errors (final, Milestone 6)
| Situation | Status | Body `message` |
| --- | --- | --- |
| No token on a protected endpoint | 403 | - |
| Valid token, wrong role (e.g. student on `/api/admin/**`, admin on a student-only action) | 403 | "You do not have permission to perform this action." where the method check applies |
| Token broken, expired, signed with another secret, or its account is deleted, disabled or has another role now | **401** | "Your session is no longer valid. Please sign in again." - the website signs the user out and shows this text on Sign In |

---

## Endpoint Summary

### Authentication (`/api/auth`)
- `POST /api/auth/login` - Authenticate user credentials and return JWT token.
- `POST /api/auth/register` - Register a new **student** account. Any other role is refused with 400 (M3 BUG-01); instructors and admins are created by an admin.
- `/api/auth/**` never checks a Bearer header, so an old token in the browser cannot block signing in (M6).

### Administrator Endpoints (`/api/admin`) - *Requires Role ADMIN*
- `GET /api/admin/users` - List all system users.
- `POST /api/admin/users` - Create user account.
- `POST /api/admin/users/{id}/deactivate` / `POST /api/admin/users/{id}/activate` - Disable or enable an account. A disabled account's existing login stops working at once (M6 BUG-05).
- `GET /api/admin/courses` - List courses catalog.
- `POST /api/admin/courses` - Create new course entry.
- `DELETE /api/admin/courses/{id}` - Delete course (if unassigned).
- `GET /api/admin/sections` - List active sections.
- `POST /api/admin/sections` - Create section schedule.

### Instructor Endpoints (`/api/instructor`) - *Requires Role INSTRUCTOR*
- `GET /api/instructor/sections` - List instructor's assigned sections.
- `GET /api/instructor/sections/{id}/students` - View section enrolled student roster.
- `POST /api/instructor/attendance` - Record attendance for class session.
- `POST /api/instructor/assignments` - Create section coursework assignment.
- `POST /api/instructor/submissions/{id}/grade` - Grade student submission.

### Waiting list - admin (M5)
- `GET /api/admin/sections/{id}/waitlist` - Current queue for a section in promotion order (`position`, `studentName`, `studentEmail`, `joinedAt`).
- `PUT /api/admin/sections/{id}` - Raising `capacity` enrolls waiting students into the new seats.

### Student Endpoints (`/api/student`) - *Requires Role STUDENT*
- `GET /api/student/sections/available` - View course sections with `availableSeats` and (M5) `waitingCount`.
- `POST /api/student/enrollments` - Enroll into section. Body `{ "sectionId": 1 }`.
- `GET /api/student/enrollments` - View active enrollments (`/enrollments/all` includes dropped ones).
- `POST /api/student/enrollments/{id}/drop` - Drop an enrolled section. If students are waiting, the first eligible one is enrolled automatically in the same transaction.
- `POST /api/student/waitlist` - (M5) Join the waiting list of a **full** section. Body `{ "sectionId": 1 }`. Errors: 400 if seats are free, already enrolled in the course, already waiting, or the account is not an active student; 404 unknown section.
- `GET /api/student/waitlist` - (M5) Own entries, newest first, with `status`, `position` (while waiting), `waitingCount` and `statusNote`.
- `POST /api/student/waitlist/{id}/cancel` - (M5) Leave the waiting list. 400 if the entry is not yours or no longer active.
- `GET /api/student/grades` - View assignment grades and feedback.
- `GET /api/student/academic-progress` - View term GPA and credit progress summary.

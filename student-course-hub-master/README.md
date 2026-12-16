# Student Course Hub

> A full-stack university academic & course management platform built with Spring Boot 3, Spring Security (JWT), and React.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.4.1-brightgreen.svg)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19.0.0-61dafb.svg)](https://react.dev/)
[![Java](https://img.shields.io/badge/Java-17-orange.svg)](https://www.oracle.com/java/)

---

## 1. Visual Demo & Screenshots

### 🛠️ Administrator Management Portal
![Administrator Portal Dashboard](assets/images/admin_dashboard.jpg)

### 👩‍🏫 Instructor Section & Attendance Portal
![Instructor Attendance Portal](assets/images/instructor_attendance.jpg)

### 🎓 Student Academic Progress & GPA Dashboard
![Student Academic Progress Dashboard](assets/images/student_progress.jpg)

---

## 2. Overview & Motivation

**Student Course Hub** (SmartCourseHub) solves critical operational bottlenecks in university academic workflows by integrating user access control, section scheduling, attendance logging, coursework grading, and academic progress tracking into a single unified system.

Key motivations:
- **Role-Based Workflows:** Streamlines permissions for Administrators, Faculty Members, and Enrolled Students.
- **Data Integrity & Automation:** Automated CSV seeding for initial courses and sections, with JPA relational guards protecting against orphaned schedules.
- **Real-Time Grade & GPA Computation:** Provides instant academic progress calculation for students across semester terms.

---

## 3. Features

### 🔐 Authentication & Access Control
- **Stateless JWT Sessions:** Bearer token authentication signed via HMAC-SHA.
- **Role-Based Authorization:** Fine-grained endpoint and client route security (`ADMIN`, `INSTRUCTOR`, `STUDENT`).

### 🛠️ Administrator Portal
- **User Directory:** Full CRUD operations and instant account enable/disable toggle.
- **Course Catalog Management:** Manage course titles, codes, and credit hours.
- **Section Allocation:** Schedule term sections, set student capacity limits, and assign rooms.
- **Waiting-List Viewer (Milestone 5):** see who is waiting for each section, in promotion order; raising a section's capacity enrolls waiting students automatically.

- **Editable site content:** the Sign In and Create Account welcome text (heading, subtitle, feature lines, stat tiles) is stored in the database and edited on *Content → Site Content* with a live preview.
- **Announcements:** add, edit and delete announcements for everyone, students or instructors, with an optional end date; they appear on the dashboards and in the bell.
- **Insights:** full sections, longest waiting lists, almost-full sections and fill per course, live from current data.
- **Payments:** rate per credit hour, money collected and outstanding, every student's balance and per-course state (Paid / Unpaid / 🔒 Closed), recent payments and receipts.

### 👩‍🏫 Instructor Portal
- **Roster & Section Views:** Inspect enrolled student lists per section.
- **Session Attendance:** Mark attendance status (`PRESENT`, `ABSENT`, `LATE`, `EXCUSED`).
- **Assignment & Submission Grading:** Create section assignments, review student submissions, and record numeric scores with feedback.

### 🎓 Student Portal
- **Course Enrollment:** Real-time seat availability check with duplicate enrollment prevention.
- **Course Discovery (Milestone 4):** labeled search by name, code or instructor; semester filter; "only open seats" switch; seat guide (open / almost full / full); Course Details modal with description and credit hours.
- **Phone & Tablet Friendly (Milestone 4):** course pages switch to readable cards below 1200 px and navigation collapses into a menu.
- **Waiting List (Milestone 5):** join the waiting list of a full section, see your position, leave at any time; when a seat opens (a drop or more capacity) the first eligible student is enrolled automatically and sees a clear status. Duplicate joins are refused and capacity can never be exceeded.
- **My Academic Schedule:** Manage active enrollments and drop courses within add/drop periods.
- **Notifications 🔔:** a bell in the top bar (checked every 60 seconds) for waiting-list promotions, new or changed grades, announcements, payment receipts and free-lecture warnings.
- **Course Reviews:** students enrolled in a course rate it 1–5 stars with an optional comment (one review per course, editable); the average shows on Browse and in Course Details. Admins can remove reviews.
- **Tuition Payments (demo):** fees are charged **per credit hour** (default 1,500 EGP, set by an admin). *My Payments* shows the statement, payment history and printable receipts; checkout looks like a real card form but **no real money moves** — only the test cards below are accepted, and only the card brand and last 4 digits are stored.
- **2-lecture grace period:** every unpaid course gives 2 free lectures. Every lecture held counts (attended or not). After the 1st the student is warned (*"CSE-101: 1 free lecture remaining…"*); after the 2nd the course is **closed** (🔒 its assignments, grades and attendance are hidden and the instructor cannot mark the student present) until the student pays. Paying reopens every closed course at once.
- **Academic Progress & GPA:** Automatic calculation of term GPA, total credits earned, and degree progress.

---

## 4. Tech Stack

- **Backend:** Java 17, Spring Boot 3.4.1, Spring Security 6.x, Spring Data JPA, Hibernate, MySQL, JJWT (`0.11.5`), Apache Commons CSV.
- **Frontend:** React 19, React Router DOM v7, Axios, Bootstrap 5, React-Bootstrap.
- **Architecture:** Monorepo architecture (`/client` frontend + `/server` backend).

---

## 5. Architecture Overview

```
                                  ┌──────────────────────────┐
                                  │      React SPA           │
                                  │    (React Router v7)     │
                                  └────────────┬─────────────┘
                                               │
                                      HTTP REST (JWT Auth)
                                               │
                                  ┌────────────▼─────────────┐
                                  │    Spring Boot Backend   │
                                  └────────────┬─────────────┘
                                               │
               ┌───────────────────────────────┼───────────────────────────────┐
               │                               │                               │
    ┌──────────▼──────────┐         ┌──────────▼──────────┐         ┌──────────▼──────────┐
    │   Spring Security   │         │   Spring Data JPA   │         │ CSV DataInitializer │
    │     (JwtFilter)     │         │     (Hibernate)     │         │ (Courses_Processed) │
    └─────────────────────┘         └──────────┬──────────┘         └─────────────────────┘
                                               │
                                    ┌──────────▼──────────┐
                                    │ MySQL / H2 Database │
                                    └─────────────────────┘
```

For detailed architectural specifications, see [`docs/architecture.md`](docs/architecture.md) and [`docs/api.md`](docs/api.md).

---

## 6. Installation & Setup

### Prerequisites
- **JDK:** Java 17 or higher
- **Node.js:** Node v18+ and npm
- **Database:** MySQL 8.0+ running on port 3306 *(optional for local runs - see "Run without MySQL" below)*

### Step 1: Settings
The backend reads **environment variables** (it does not load a `.env` file; `.env.example` only lists the names).
At minimum set `DB_PASSWORD` (MySQL) and `JWT_SECRET` (32+ characters, keep it the same between restarts).
All settings and IntelliJ steps: [`docs/setup.md`](docs/setup.md).

### Step 2: Backend Setup
```powershell
cd server
$env:DB_PASSWORD = "<your MySQL password>"
$env:JWT_SECRET  = "<any text of 32 or more characters>"
./mvnw spring-boot:run
```
*Backend runs on `http://localhost:8081`*

### Step 3: Frontend Setup
```bash
cd client
npm install
npm start
```
*Frontend runs on `http://localhost:3000`*

### Run without MySQL (Milestone 4 `local` profile)
For demos, grading or development on a machine without MySQL, start the backend on the embedded H2 database.
Data is in memory and is re-seeded from `Courses_Processed.csv` on every start.
```powershell
cd server
$env:SPRING_PROFILES_ACTIVE = "local"
$env:JWT_SECRET = "<any random string of at least 32 characters>"
./mvnw spring-boot:run
```
> **Windows note:** if startup fails with `Unable to establish loopback connection`, the JDK could not create its internal
> Unix-domain socket in the default temp folder. Add `-Djdk.net.unixdomain.tmpdir=C:\Users\<you>\uds`
> (any short, existing folder), e.g. `java -Djdk.net.unixdomain.tmpdir=C:\Users\<you>\uds -jar target/smart-course-hub-0.0.1-SNAPSHOT.jar`.

---

> **Second copy on other ports (Milestone 5):** the backend reads `PORT` and `APP_CORS_ALLOWED_ORIGINS`
> (comma-separated, default `http://localhost:3000`), and the website reads `REACT_APP_API_BASE_URL` at build time.
> This lets a test copy run next to your normal one, e.g. backend on 8091 and website on 3100.

---

## 7. Usage & Default Credentials

Upon startup, the system seeds a default system administrator account and loads initial course data:

- **Admin Login:** `admin@smartcoursehub.com` / `admin123`
- **Seeded Instructors:** Loaded automatically with default password `password123`
- **Create Account** makes student accounts only; instructor and administrator accounts are created by an administrator.

### Demo payment test cards
No real money is ever charged. Any expiry date in the future and any 3-digit CVC work.

| Card number | Result |
|---|---|
| `4242 4242 4242 4242` | Payment succeeds |
| `4000 0000 0000 0002` | Declined: "Your card was declined" |
| `4000 0000 0000 9995` | Declined: "Insufficient funds" |

Any other card number is refused before it is sent. The free-lecture counter is refreshed every 5 minutes (`BILLING_GRACE_REFRESH_MS`), straight away when attendance is saved, and whenever a student opens *My Payments*.

Screenshots of the full walkthrough are in [`docs/screenshots/dynamic-site/`](docs/screenshots/dynamic-site/).

---

## 8. Documentation

- 📐 [Architecture Overview](docs/architecture.md)
- 🔌 [API Specification](docs/api.md)
- 🛠️ [Installation & Setup Guide](docs/setup.md)
- 📖 [User & Workflows Guide](docs/usage.md)
- 💻 [Developer & Contribution Guide](docs/development.md)
- 💡 [Architecture Decisions (ADRs)](docs/decisions.md)
- 🧪 [Testing Guide](docs/testing.md)
- 🗂️ [Maintenance History, Milestones 1-6](docs/maintenance-history.md)

---

## 9. Roadmap

- [x] Initial Monorepo Restructuring (`/client`, `/server`)
- [x] Spring Boot 3 & Security Hardening
- [x] Milestone 3 corrective fixes (BUG-01..03)
- [x] Milestone 4 responsive UI, `local` profile, course filters and seat guide
- [x] Milestone 5 waiting list and preventive refactoring (`EnrollmentPolicy`)
- [x] Milestone 6 final QA and handover: 36-case regression suite, BUG-05 fixed (disabled accounts lose access at once), final documentation - release `v1.0.0`
- [ ] Automated Integration & E2E Test Suite
- [ ] Docker & Docker Compose Containerization
- [ ] OpenAPI / Swagger API Documentation UI

---

## 10. License

This project is licensed under the [MIT License](LICENSE).

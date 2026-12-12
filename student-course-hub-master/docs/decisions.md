# Architectural Decision Records (ADRs)

## ADR-001: Monorepo Directory Architecture
- **Status:** Approved
- **Context:** The repository originally had Spring Boot at root with React in a subfolder (`student-course-hub-frontend/`).
- **Decision:** Restructure into a clean `/client` (React) and `/server` (Spring Boot) monorepo structure.
- **Consequences:** Simplifies build automation, project navigation, and aligns with standard portfolio conventions.

## ADR-002: JWT Authentication Strategy
- **Status:** Approved
- **Context:** REST APIs require stateless authentication for multi-role security.
- **Decision:** Implement HMAC-SHA signed JWT tokens passed via Authorization Bearer headers.
- **Consequences:** Eliminates server-side session state, enabling scalable authorization checks.

## ADR-003: Spring Boot 3 Upgrade
- **Status:** Approved
- **Context:** `pom.xml` referenced invalid version `4.0.1`.
- **Decision:** Standardize parent version on Spring Boot `3.4.1`.
- **Consequences:** Ensures compatibility with modern Java 17 and official Spring ecosystem dependencies.

## ADR-004: Waiting-List Promotion Is Automatic (Milestone 5)
- **Status:** Approved
- **Context:** MR-07 needs a defined behaviour when a seat opens. Options: enroll the first student automatically, or hold the seat and ask them to accept within a time limit.
- **Decision:** Enroll the first **eligible** waiting student automatically in the same transaction as the drop / capacity change. Ineligible entries are marked `SKIPPED` with a reason; a student who cancels and rejoins goes to the end of the queue.
- **Consequences:** No seat is ever left free while students wait, and no scheduler is needed. A student who no longer wants the course must drop it after promotion; the status note explains what happened.

## ADR-005: One Home for Enrollment Rules (Milestone 5, MR-06)
- **Status:** Approved
- **Context:** Capacity and "already enrolled" checks were repeated in `EnrollmentsService.enroll()` (twice) and `SectionsService.update()`, and the waiting list needed them again.
- **Decision:** Move them into `EnrollmentPolicy`, keep the exact user-facing messages, and pin behaviour with characterization tests written before the change.
- **Consequences:** A future rule change (e.g. prerequisites) is made in one place and automatically applies to direct enrollment and waiting-list promotion.

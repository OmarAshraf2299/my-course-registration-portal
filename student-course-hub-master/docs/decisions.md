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

## ADR-006: Check the Account Behind Every Token (Milestone 6, BUG-05)
- **Status:** Approved
- **Context:** Logins are stateless JWTs that were trusted until they expired (24 h). A disabled, deleted or re-roled account kept full access with its old token; the Milestone 5 server even let a disabled student enroll. A broken token was silently treated as "anonymous", which the website showed as "Could not load ...".
- **Options:** (a) shorter token lifetime - still leaves a gap; (b) a server-side token block-list - extra table and clean-up; (c) look the account up on each request.
- **Decision:** (c). `JwtFilter` loads the user by id and requires enabled + same e-mail + same role; anything else is 401 with one clear message. `/api/auth/**` is not checked. The website signs out on 401 and tells the user why.
- **Consequences:** One primary-key lookup per API request (indexed, negligible at this scale). Disabling or changing a role takes effect immediately. Changing `JWT_SECRET` signs everyone out with a clear notice instead of broken pages.

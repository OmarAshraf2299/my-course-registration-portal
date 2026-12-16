# Dynamic Site, Notifications, Insights, Reviews and Tuition Payments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make SmartCourseHub's branding text and announcements admin-editable, and add a notifications bell, an admin
insights page, course reviews and simulated per-credit-hour tuition payments with a 2-lecture grace period. Fix the Create
Account role picker and polish the UI.

**Architecture:** This uses the existing Spring Boot layers: entity → repository → service → controller, with
`ApiResponse` wrappers, the user id from `request.getAttribute("userId")`, and errors as `IllegalStateException` → 400 and
`NoSuchElementException` → 404. Hibernate creates the new tables (`ddl-auto=update`). Billing hangs off the existing
enrollment, waiting-list and attendance services. The React client adds pages and helpers in the existing style
(React-Bootstrap, `axiosClient.js` API objects, Jest and Testing Library tests next to each page).

**Tech Stack:**
- Backend: Java 17 bytecode on JDK 21, Spring Boot 3.4.1, Spring Security with JWT, JPA, MySQL 8 or H2 (`local` profile), JUnit 5 + MockMvc
- Website: React 19 (CRA), React-Bootstrap, axios, Jest + Testing Library

**Spec:** `student-course-hub-master/docs/superpowers/specs/2026-12-16-dynamic-site-and-new-features-design.md`. Read it
first; this plan argues from it.

## Global Constraints

- Branch `feature-dynamic-site-and-new-features`. Small commits.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Never commit secrets. Never touch the user's MySQL data or their running servers on 8081/3000; test on H2 only.
- Backend tests:
  `cd student-course-hub-master/server && "$MVN" -o test` with
  `MVN=/c/Users/L.TAQWA/.m2/wrapper/dists/apache-maven-3.9.12/59fe215c0ad6947fea90184bf7add084544567b927287592651fda3782e0e798/bin/mvn.cmd`.
  Add `-Dtest=ClassName` for a single class. The JVM needs `-Djdk.net.unixdomain.tmpdir=C:\Users\L.TAQWA\uds` (already in
  the surefire config from M4; if not, pass `-DargLine=...`).
- Website tests: `cd student-course-hub-master/client && npx react-scripts test --watchAll=false`.
- Existing suites must stay green (63 backend tests, 45 website tests), and the M6 regression suite must still pass where it
  applies.
- Default branding text (exact, used as seed and as the fallback in the website):
  - `login.heading` = `Welcome Back!`
  - `login.subtitle` = `Access your courses, track your progress, and achieve your academic goals.`
  - `login.feature1..3` = `Track Progress` / `Manage Courses` / `Collaborate`
  - `register.heading` = `Start Your Journey`
  - `register.subtitle` = `Join thousands of students and instructors on their path to success.`
  - `register.feature1..3`: copy the three feature lines currently in `RegisterPage.js`
- Billing defaults: `billing.ratePerCreditHour` = `1500`, `billing.currency` = `EGP`.
  - The rate must be > 0 and ≤ 100000.
  - The currency is 3 uppercase letters and can only change while there are no charges.
- Test cards (the only card numbers accepted):
  - `4242424242424242` → success
  - `4000000000000002` → "Your card was declined"
  - `4000000000009995` → "Insufficient funds"
  - Any other number → 400 "This is a demo: please use a test card"
- Never store or log a full card number or CVC. Store `card_brand` and `card_last4` only.
- Receipt number format: `RCPT-<yyyy>-<6-digit zero-padded payment id>`, e.g. `RCPT-2026-000123`.
- Grace period:
  - Each new charge starts `UNPAID`, `freeLecturesRemaining=2`, `access=OPEN`.
  - Notification texts (exact):
    - `"<CODE>: 1 free lecture remaining. Pay your fees or this course will be closed."`
    - `"<CODE> is closed until you pay."`
  - Closed-course submit/mark message (exact): `"This course is closed until you pay"`. It is returned as HTTP 402 where the
    student acts, and as 400 on the instructor's attendance save.
- Register always sends `role: "STUDENT"`. The page shows the line: `Instructor and administrator accounts are created by an
  administrator.`
- New screens must work at 390 / 768 / 1440 px with no sideways scrolling.
- No new libraries on either side.
- Notifications are written after the main transaction commits, in their own transaction. Failures are logged and skipped.
- **Test-isolation rule:** tests that check notifications must NOT be `@Transactional`, because the outer test transaction
  never commits, so after-commit hooks never fire. Those tests clean up in `@AfterEach`, as in
  `WaitlistConcurrencyAndRollbackTest`.

## Review Focus

1. **Credit covers a new charge.** A student who paid, dropped (and so has credit) and enrolls again must not be put on
   "UNPAID, 2 lectures". If the new balance is ≤ 0 the charge is `PAID` at once.
   - Test: Task 7 `chargeCoveredByCreditIsPaidImmediately`.
2. **Double payment.** Clicking Pay twice, or two tabs, must charge once. The second request gets 400 "You have nothing to
   pay".
   - Test: Task 8 `secondPaymentForSameBalanceIsRefused`.
3. **Stale amount.** If the balance changed between opening checkout and paying, the payment is refused with 400 "Your
   balance changed. Please review it and pay again."
   - Test: Task 8 `payWithStaleExpectedAmountIsRefused`.
4. **Locked students on the attendance sheet.** Saving a sheet that includes a closed student must be refused, naming the
   student. The sheet UI leaves locked students out of the save, so instructors can still take attendance for everyone else.
   - Tests: Task 10 `markingClosedStudentIsRefused`, and the Task 16 website test.
5. **Missing branding keys.** If `/api/public/site-content` fails or omits a key, each missing key falls back to its
   default on its own. The login page never shows a blank heading.
   - Test: Task 11 `fallsBackPerKeyWhenContentIncomplete`.

---

## File map

**Backend** (`server/src/main/java/io/khadijah/smartcoursehub/`)
- Entities:
  - `entity/`: `SiteSetting`, `Announcement`, `Audience`, `Notification`, `NotificationType`, `CourseReview`,
    `TuitionCharge`, `ChargeStatus`, `PaymentState`, `CourseAccess`, `Payment`, `PaymentStatus`
- Repositories:
  - `repository/`: one `*Repository` per new entity
- Services:
  - `service/`: `SiteContentService`, `AnnouncementService`, `NotificationService`, `NotificationWriter`, `ReviewService`,
    `InsightsService`, `BillingService`, `CardValidator`, `PaymentService`, `GraceService`, `CourseAccessGuard`
- Controllers:
  - `controller/`: `PublicContentController`, `AdminContentController`, `AnnouncementController`,
    `NotificationController`, `ReviewController`, `InsightsController`, `BillingController`, `AdminBillingController`
- DTOs:
  - `dto/`: `AnnouncementDTO`, `NotificationDTO`, `NotificationListDTO`, `ReviewDTO`, `InsightsDTO`, `StatementDTO`,
    `ChargeDTO`, `PaymentDTO`, `AdminBillingDTO`
- VOs:
  - `vo/`: `AnnouncementVO`, `ReviewVO`, `PayVO`, `BillingSettingsVO`
- Config:
  - `config/SiteContentInitializer`: seeds settings and backfills charges. It is separate from `DataInitializer`, which
    tests mock.
- Modified:
  - `config/SecurityConfig`, `SmartCourseHubApplication` (`@EnableScheduling`)
  - `service/EnrollmentsService`, `WaitlistService`, `SectionsService`, `UsersService`, `AttendanceService`,
    `AssignmentsService`, `AcademicProgressService`
  - `dto/SectionsDTO`, `dto/EnrollmentsDTO`
- Tests:
  - `server/src/test/java/io/khadijah/smartcoursehub/`: one `*Test` per task, named in each task

**Website** (`client/src/`)
- API:
  - `api/axiosClient.js`: new `publicAPI`, `contentAPI`, `announcementsAPI`, `notificationsAPI`, `reviewsAPI`,
    `insightsAPI`, `billingAPI`, `adminBillingAPI`
- Hooks and components:
  - `hooks/useSiteContent.js`
  - `components/`: `NotificationBell.js`, `AnnouncementsCard.js`, `StarRating.js`, `CheckoutModal.js`, `cardUtils.js`
- Pages:
  - `pages/admin/`: `SiteContentPage.js`, `AnnouncementsPage.js`, `InsightsPage.js`, `PaymentsAdminPage.js`
  - `pages/student/`: `MyPaymentsPage.js`, `ReceiptPage.js`
- Modified:
  - `pages/LoginPage.js`, `pages/RegisterPage.js`, `components/Navbar.js`, `App.js`
  - the three dashboards
  - `pages/student/AvailableCoursesPage.js`, `CourseDetailsModal.js`, `MyEnrollmentsPage.js`
  - `pages/admin/CoursesPage.js`, `pages/instructor/SectionDetailPage.js`
- Tests:
  - a `*.test.js` next to each new or changed page and component

---

### Task 1: Notifications core

**Files:**
- Create: `entity/Notification.java`, `entity/NotificationType.java`, `repository/NotificationRepository.java`,
  `service/NotificationService.java`, `service/NotificationWriter.java`, `dto/NotificationDTO.java`,
  `dto/NotificationListDTO.java`, `controller/NotificationController.java`
- Test: `NotificationFeatureTest.java` (not `@Transactional`)

**Interfaces:**
- Produces:
  - `enum NotificationType { WAITLIST_PROMOTED, GRADE_POSTED, ANNOUNCEMENT, PAYMENT_RECEIVED, GRACE_WARNING, COURSE_CLOSED }`
  - `Notification`: table `notifications`, index `(user_id, read_flag)`. Fields: `id`, `userId`, `type` (STRING),
    `title` ≤150, `message` ≤1000, `link` ≤255, `readFlag`, `createdAt`.
  - `NotificationService.notifyAfterCommit(Long userId, NotificationType type, String title, String message, String link)`
    - Registers a `TransactionSynchronization.afterCommit` when a transaction is active; otherwise it writes at once.
    - It writes through `NotificationWriter.write(...)` with `@Transactional(propagation = REQUIRES_NEW)`, wrapped in
      try/catch that logs at WARN.
  - `NotificationService.notifyManyAfterCommit(Collection<Long> userIds, NotificationType, String title, String message, String link)`
  - `NotificationListDTO { List<NotificationDTO> items; long unreadCount; }`
  - Endpoints (any logged-in user, own rows only):
    - `GET /api/notifications?limit=20` (max 50)
    - `POST /api/notifications/{id}/read`: 404 if the row is not theirs
    - `POST /api/notifications/read-all`

- [ ] **Step 1: Write failing tests**
  - `listReturnsOwnNewestFirstWithUnreadCount`: seed 3 for A and 1 for B → A sees 3 items, `unreadCount==3`, ordered by
    `createdAt` descending.
  - `markReadOfOtherUsersNotificationIs404`.
  - `readAllClearsUnreadCount` → `unreadCount==0`.
  - `notifyAfterCommitSkipsOnRollback`: call inside `TransactionTemplate` that throws → 0 rows.
  - `anonymousIs401`.
- [ ] **Step 2: Run** `-Dtest=NotificationFeatureTest`. Expect compile failure or FAIL.
- [ ] **Step 3: Implement the files above.**
- [ ] **Step 4: Run again.** Expect PASS. Run the full backend suite and expect 63 + new tests to pass.
- [ ] **Step 5: Commit** `feat(notifications): notifications table, service and endpoints`.

### Task 2: Site content backend and public endpoint

**Files:**
- Create: `entity/SiteSetting.java`, `repository/SiteSettingRepository.java`, `service/SiteContentService.java`,
  `config/SiteContentInitializer.java`, `controller/PublicContentController.java`, `controller/AdminContentController.java`
- Modify: `config/SecurityConfig.java`: add `.requestMatchers("/api/public/**").permitAll()` before the admin rule
- Test: `SiteContentFeatureTest.java`

**Interfaces:**
- Produces:
  - `SiteSetting`: table `site_settings`. Fields: `settingKey` (PK, ≤100), `settingValue` (≤2000), `updatedAt`.
  - `SiteContentService.BRANDING_DEFAULTS`: an ordered `Map<String,String>` of the 10 keys from Global Constraints.
  - `SiteContentService.BILLING_DEFAULTS`: `billing.ratePerCreditHour=1500`, `billing.currency=EGP`.
  - `SiteContentService.seedMissing()`: inserts only absent keys.
  - `Map<String,String> getBranding()`
  - `Map<String,String> updateBranding(Map<String,String>)`:
    - unknown or billing key → 400 `Unknown setting: <key>`
    - blank → 400 `<key> cannot be empty`
    - more than 2000 characters → 400
  - `String get(String key)`, `void put(String key, String value)`: used by billing.
  - `SiteContentInitializer implements ApplicationRunner`, `@Order(1)`: calls `seedMissing()`.
  - Endpoints:
    - `GET /api/public/site-content` (no login): branding keys only
    - `GET /api/admin/site-content`
    - `PUT /api/admin/site-content`: body is a map

- [ ] **Step 1: Write failing tests**
  - `publicContentNeedsNoLoginAndHasDefaults`: `$.data['login.heading']=='Welcome Back!'`; no `billing.*` keys.
  - `adminCanUpdateAndPublicSeesIt`.
  - `studentCannotUpdate` → 403.
  - `unknownKeyRejected` → 400 `Unknown setting: foo`.
  - `blankValueRejected`.
  - `seedDoesNotOverwriteEditedValue`: put a value, call `seedMissing()`, value unchanged.
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, then run the full suite.** Expect PASS.
- [ ] **Step 5: Commit** `feat(content): admin-editable branding text with public endpoint`.

### Task 3: Announcements backend

**Files:**
- Create: `entity/Announcement.java`, `entity/Audience.java`, `repository/AnnouncementRepository.java`,
  `service/AnnouncementService.java`, `dto/AnnouncementDTO.java`, `vo/AnnouncementVO.java`,
  `controller/AnnouncementController.java`
- Test: `AnnouncementFeatureTest.java` (not `@Transactional`)

**Interfaces:**
- Consumes: `NotificationService.notifyManyAfterCommit` (Task 1).
- Produces:
  - `enum Audience { ALL, STUDENT, INSTRUCTOR }`
  - `AnnouncementVO`:
    - `@NotBlank @Size(max=150) title`
    - `@NotBlank @Size(max=2000) message`
    - `@NotNull audience`
    - `endsAt` (nullable `LocalDateTime`, must be in the future when given)
  - Admin endpoints:
    - `GET /api/admin/announcements`: all, newest first
    - `POST /api/admin/announcements`
    - `PUT /api/admin/announcements/{id}`
    - `DELETE /api/admin/announcements/{id}`
  - `GET /api/announcements`: active ones for the caller's role. Admin sees all active; ALL goes to student and instructor.
  - On create: notify every enabled user of the audience (ALL = students + instructors) with type `ANNOUNCEMENT`, the title
    as the title, the first 140 characters of the message, and link `/<role-home>`. Notifications are not re-sent on edit.

- [ ] **Step 1: Write failing tests**
  - `adminCrud`
  - `studentSeesStudentAndAllButNotInstructorOnly`
  - `expiredHidden` (`endsAt` in the past, inserted via the repository)
  - `createNotifiesAudienceOnly`: a STUDENT announcement → students get 1, instructors 0, admins 0
  - `pastEndsAtRejected` → 400
  - `nonAdminCannotCreate` → 403
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, then run the full suite.** Expect PASS.
- [ ] **Step 5: Commit** `feat(announcements): admin CRUD, audience filtering, notifications`.

### Task 4: Promotion and grade notifications

**Files:**
- Modify: `service/WaitlistService.java` (`promoteWaiting`), `service/AssignmentsService.java` (`recordGrades`)
- Test: `NotificationHooksTest.java` (not `@Transactional`)

**Interfaces:**
- Consumes: `NotificationService.notifyAfterCommit` (Task 1).
- Produces:
  - After each PROMOTED entry, send `WAITLIST_PROMOTED`:
    - title `"Enrolled from the waiting list"`
    - message `"A seat opened in <CODE> and you were enrolled automatically."`
    - link `/student/my-courses`
  - `recordGrades`: for each student whose `obtainedMarks` is non-null **and** differs from the previously stored value
    (or there was no row), send `GRADE_POSTED`:
    - title `"New grade posted"`
    - message `"<CODE> – <assignment title>: <obtained>/<total>"`
    - link `/student/grades`

- [ ] **Step 1: Write failing tests**
  - `dropPromotesAndNotifiesPromotedStudent`: exactly 1 `WAITLIST_PROMOTED` for that student.
  - `rolledBackPromotionSendsNothing`.
  - `gradeNewOrChangedNotifies_unchangedAndEmptyDoNot`: save marks {A:8, B:null}, then {A:8, B:5}, then {A:9} → A gets
    2, B gets 1.
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement**, comparing against the submission row loaded before the update.
- [ ] **Step 4: Run, then run the full suite** (`WaitlistFeatureTest` and `WaitlistConcurrencyAndRollbackTest` must stay
  green). Expect PASS.
- [ ] **Step 5: Commit** `feat(notifications): notify on waiting-list promotion and new grades`.

### Task 5: Course reviews backend

**Files:**
- Create: `entity/CourseReview.java`, `repository/CourseReviewRepository.java`, `service/ReviewService.java`,
  `dto/ReviewDTO.java`, `vo/ReviewVO.java`, `controller/ReviewController.java`
- Modify: `dto/SectionsDTO.java` (add `Double averageRating; Long reviewCount;`), and wherever `SectionsDTO` is built for
  `/api/student/sections/available`
- Test: `ReviewFeatureTest.java`

**Interfaces:**
- Produces:
  - `CourseReview`: table `course_reviews`, unique `(course_id, student_id)`. Fields: `rating` 1–5, `comment` ≤1000
    nullable, `createdAt`, `updatedAt`.
  - `ReviewVO`: `@Min(1) @Max(5) @NotNull rating`, `@Size(max=1000) comment`.
  - `ReviewDTO`: `id`, `courseId`, `studentId`, `studentName`, `rating`, `comment`, `createdAt`, `updatedAt`, `mine`
    (boolean).
  - Endpoints:
    - `GET /api/courses/{courseId}/reviews`: any logged-in user; returns `{ averageRating, reviewCount, reviews[] }`,
      newest first
    - `POST /api/student/courses/{courseId}/review`: creates or updates
      - Allowed only if the student has an ENROLLED enrollment in a section of that course.
      - Otherwise 400 `"You can only review a course you are currently enrolled in."`
    - `DELETE /api/student/courses/{courseId}/review`: own review; allowed even after dropping
    - `DELETE /api/admin/reviews/{id}`
  - `ReviewService.summaryFor(Collection<Long> courseIds) → Map<Long, double[]{avg,count}>`: one grouped query, used by
    the sections listing.

- [ ] **Step 1: Write failing tests**
  - `enrolledStudentCanReviewAndUpdate`: the second POST updates; still 1 row.
  - `notEnrolledRejected`.
  - `droppedCannotCreateButCanDelete`.
  - `ratingOutOfRangeRejected` (0 and 6).
  - `adminDelete`.
  - `studentCannotUseAdminDelete` → 403.
  - `availableSectionsCarryAverageAndCount`: ratings 4 and 5 → `averageRating==4.5`, `reviewCount==2`.
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, then run the full suite.** Expect PASS.
- [ ] **Step 5: Commit** `feat(reviews): course reviews with eligibility and averages`.

### Task 6: Admin insights backend

**Files:**
- Create: `service/InsightsService.java`, `dto/InsightsDTO.java`, `controller/InsightsController.java`
- Test: `InsightsFeatureTest.java`

**Interfaces:**
- Produces: `GET /api/admin/insights` returns `InsightsDTO`:
  - `totals {students, instructors, courses, sections, enrollments, waiting}`
  - `fullSections[] {sectionId, courseCode, courseTitle, semester, capacity, enrolled, waiting}`
  - `topWaitlists[]`: the same shape, top 5 by waiting count
  - `courseFill[] {courseId, courseCode, courseTitle, capacity, enrolled, fillPercent}`: one decimal place, sorted by
    descending fill
  - `nearlyFull[]`: sections that are not full with `capacity - enrolled ≤ 5`
  - Computed live from the existing repositories.

- [ ] **Step 1: Write failing test** `figuresOnKnownDataset`.
  - Data: 2 courses; sections of capacity 2 (2 enrolled, 3 waiting), 10 (6 enrolled) and 30 (0 enrolled).
  - Assert:
    - `fullSections` has 1 entry with `waiting==3`
    - `nearlyFull` contains the capacity-10 section (4 free) and not the capacity-30 one
    - `courseFill` is correct
  - Also `nonAdmin403`.
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expect PASS.
- [ ] **Step 5: Commit** `feat(insights): admin insights endpoint`.

### Task 7: Billing core: charges follow enrollments

**Files:**
- Create: `entity/TuitionCharge.java`, `entity/ChargeStatus.java`, `entity/PaymentState.java`, `entity/CourseAccess.java`,
  `entity/Payment.java`, `entity/PaymentStatus.java`, `repository/TuitionChargeRepository.java`,
  `repository/PaymentRepository.java`, `service/BillingService.java`, `dto/ChargeDTO.java`, `dto/StatementDTO.java`
- Modify:
  - `service/EnrollmentsService.java` (`enroll`, `drop`)
  - `service/WaitlistService.java` (`enrollFromWaitlist`)
  - `service/SectionsService.java` (`delete`)
  - `service/UsersService.java` (`delete`)
  - `config/SiteContentInitializer.java`: add the backfill
- Test: `BillingChargesTest.java`

**Interfaces:**
- Consumes: `SiteContentService.get/put` (Task 2).
- Produces:
  - Enums:
    - `ChargeStatus { ACTIVE, VOID }`
    - `PaymentState { UNPAID, PAID }`
    - `CourseAccess { OPEN, CLOSED }`
    - `PaymentStatus { SUCCEEDED, DECLINED }`
  - `TuitionCharge`: table `tuition_charges`.
    - Fields: `studentId`, `enrollmentId`, `courseId`, `sectionId`, `semester`, `creditHours`, `ratePerCreditHour`
      (BigDecimal 10,2), `amount` (BigDecimal 10,2), `currency`, `status`, `paymentState`, `freeLecturesRemaining`
      (int, default 2), `access`, `createdAt`, `voidedAt`, `paidAt`.
    - `sectionId` is stored too, so the grace check doesn't need joins.
  - `Payment`: table `payments`. Fields: `studentId`, `amount`, `currency`, `status`, `declineReason`, `cardBrand`,
    `cardLast4`, `cardholderName`, `receiptNumber` (unique, nullable), `createdAt`.
  - `BillingService`:
    - `createChargeFor(Enrollments e)`:
      - Does nothing if an ACTIVE charge already exists for that enrollment.
      - Snapshots the current rate and the course's credit hours, then calls `settle(studentId)`.
    - `voidChargeFor(Long enrollmentId)`
    - `voidChargesForSection(Long sectionId)`
    - `BigDecimal balance(Long studentId)` = Σ ACTIVE charges − Σ SUCCEEDED payments
    - `settle(Long studentId)`: if `balance ≤ 0`, every ACTIVE UNPAID charge becomes `PAID`, `access=OPEN`,
      `paidAt=now`.
    - `boolean hasBillingRecords(Long studentId)`
    - `StatementDTO statement(Long studentId)`: `balance`, `credit`, `currency`, `charges[]` (ChargeDTO, VOID included),
      `payments[]`
    - `int backfillExistingEnrollments()`: one charge per ENROLLED enrollment without an ACTIVE one; returns the count.
  - Hooks:
    - `enroll` and `enrollFromWaitlist` → `createChargeFor`
    - `drop` → `voidChargeFor`
    - `SectionsService.delete` → `voidChargesForSection` before deleting
    - `UsersService.delete`: if `hasBillingRecords` → `IllegalStateException("This student has billing records; disable the account instead")`

- [ ] **Step 1: Write failing tests**
  - `enrollCreatesUnpaidChargeAtRateTimesHours`: 3 credit hours × 1500 = 4500.00 EGP; `freeLecturesRemaining==2`;
    `access==OPEN`.
  - `dropVoidsCharge`.
  - `reEnrollAfterDropCreatesNewActiveCharge`: 2 rows, 1 ACTIVE.
  - `promotionCreatesCharge`.
  - `rateChangeDoesNotAlterOldCharges`.
  - `sectionDeleteVoidsCharges`.
  - `deleteUserWithBillingRefused`.
  - `chargeCoveredByCreditIsPaidImmediately`: insert a SUCCEEDED payment of 4500 → enroll → charge `PAID`.
  - `backfillRunsOnceWithoutDuplicates`: call twice; the second returns 0.
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, then run the full suite** (`EnrollmentCharacterizationTest` and the waiting-list tests must stay
  green). Expect PASS.
- [ ] **Step 5: Commit** `feat(billing): per-credit-hour charges that follow enrollments`.

### Task 8: Simulated card payments and billing endpoints

**Files:**
- Create: `service/CardValidator.java`, `service/PaymentService.java`, `vo/PayVO.java`, `vo/BillingSettingsVO.java`,
  `dto/PaymentDTO.java`, `dto/AdminBillingDTO.java`, `controller/BillingController.java`,
  `controller/AdminBillingController.java`
- Test: `PaymentFeatureTest.java`, `CardValidatorTest.java`

**Interfaces:**
- Consumes: `BillingService.balance/settle/statement` (Task 7), `NotificationService` (Task 1).
- Produces:
  - `PayVO`: `cardholderName` (`@NotBlank`, ≤100), `cardNumber`, `expiry` (`MM/YY`), `cvc`, `expectedAmount`
    (BigDecimal).
  - `CardValidator.validate(PayVO) → CardCheck {String brand; String last4; String declineReason /* null = approve */}`.
    It throws `IllegalStateException` for:
    - a non-test number: `This is a demo: please use a test card`
    - a failed Luhn check: `Card number is invalid`
    - an expiry that isn't in the future: `Card has expired`
    - a CVC that isn't 3–4 digits: `CVC is invalid`
  - The brand comes from the first digit (4 = Visa, 5 = Mastercard). Spaces are stripped first.
  - `PaymentService.pay(Long studentId, PayVO)`:
    - Locks the student's `Users` row (`@Lock(PESSIMISTIC_WRITE)` finder).
    - balance ≤ 0 → 400 `You have nothing to pay`.
    - `expectedAmount` ≠ balance → 400 `Your balance changed. Please review it and pay again.`
    - A decline saves a DECLINED payment and throws `PaymentDeclinedException(reason)`; the handler maps it to **402**
      with that message.
    - Success saves a SUCCEEDED payment for the full balance, sets `receiptNumber` after save from the id, calls
      `settle`, and sends `PAYMENT_RECEIVED`:
      - title `"Payment received"`
      - message `"<amount> <currency> paid. Receipt <RCPT-…>."`
      - link `/student/payments`
    - Logs nothing about the card except brand and last 4.
  - Student endpoints:
    - `GET /api/student/billing` → `StatementDTO`
    - `POST /api/student/billing/pay` → `PaymentDTO`
    - `GET /api/student/billing/receipts/{receiptNumber}`: own only; otherwise 404
  - Admin endpoints:
    - `GET /api/admin/billing` → `AdminBillingDTO {rate, currency, currencyLocked, collected, outstanding, students[{studentId, name, email, creditHours, charged, paid, balance, courses[{courseCode, paymentState, freeLecturesRemaining, access}]}], recentPayments[]}`
    - `PUT /api/admin/billing/settings` (`BillingSettingsVO {ratePerCreditHour, currency}`), with the Global Constraints
      validation. A currency change once charges exist → 400 `Currency cannot change after charges exist`.
  - Modify `config/GlobalExceptionHandler.java`: add a `PaymentDeclinedException` (402) handler and a
    `CourseClosedException` (402) handler. The second is used in Task 10.

- [ ] **Step 1: Write failing tests**
  - `CardValidatorTest`: the three test cards, a non-test card, Luhn failure, past expiry, `13/30`, a 2-digit CVC.
  - `PaymentFeatureTest`:
    - `successPaysFullBalanceAndIssuesReceipt`: balance 0, receipt matches `RCPT-\d{4}-\d{6}`, charge `PAID`
    - `declinedCardIs402AndRecorded`
    - `insufficientFundsIs402`
    - `storedRowHasOnlyLast4`: no column contains `4242424242424242`
    - `secondPaymentForSameBalanceIsRefused`
    - `payWithStaleExpectedAmountIsRefused`
    - `zeroBalanceIs400`
    - `otherStudentsReceiptIs404`
    - `adminSettingsValidation`: rate 0 → 400; rate 100001 → 400; a currency change after charges → 400
    - `adminOverviewTotals`
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, then run the full suite.** Expect PASS.
- [ ] **Step 5: Commit** `feat(billing): demo card checkout, receipts and admin billing`.

### Task 9: Grace period counter

**Files:**
- Create: `service/GraceService.java`
- Modify:
  - `SmartCourseHubApplication.java`: `@EnableScheduling`
  - `repository/ClassSessionRepository.java`: a query for held sessions
  - `service/AttendanceService.java`: after `markAttendance` saves → `graceService.refreshSection(sectionId)`
  - `service/BillingService.java`: `statement` first calls `graceService.refreshStudent`
  - `application.properties`: `billing.grace.refresh-ms=300000`
- Test: `GracePeriodTest.java` (not `@Transactional`)

**Interfaces:**
- Consumes: `TuitionChargeRepository`, `NotificationService`.
- Produces:
  - `GraceService.refreshCharge(TuitionCharge c)`:
    - Only for ACTIVE UNPAID charges.
    - `held` = sessions of `c.sectionId` started after `c.createdAt` and started on or before `now`, plus sessions started
      after `c.createdAt` that have any attendance row. Count distinct sessions.
    - `remaining = max(0, 2 - held)`.
    - On 2→1 send `GRACE_WARNING`. On reaching 0 set `access=CLOSED` and send `COURSE_CLOSED`. Both use the exact Global
      Constraints texts with link `/student/payments`.
    - Notifications fire only on a value change, so each is sent once.
  - `refreshSection(Long sectionId)`, `refreshStudent(Long studentId)`
  - `@Scheduled(fixedDelayString="${billing.grace.refresh-ms:300000}", initialDelay=60000) refreshAll()`
  - Session start = `LocalDateTime.of(sessionDate, startTime)`, server local time.

- [ ] **Step 1: Write failing tests**
  - `newChargeHasTwoRemaining`
  - `oneHeldSessionLeavesOneAndWarnsOnce`: refresh twice → exactly 1 `GRACE_WARNING` with the exact text
  - `secondHeldSessionClosesAndNotifiesOnce`
  - `absentStudentStillUsesGrace`: attendance ABSENT, session in the past
  - `sessionBeforeChargeDoesNotCount`
  - `futureSessionDoesNotCountUntilAttendanceSaved`
  - `paidChargeNeverCloses`
  - `payingReopensClosedCourse`: uses `PaymentService.pay` → `access==OPEN`, `paymentState==PAID`
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, then run the full suite** (`AttendanceRegressionTest` and `WeeklySessionRegressionTest` must stay
  green). Expect PASS.
- [ ] **Step 5: Commit** `feat(billing): two-lecture grace period with warnings and auto-close`.

### Task 10: Closed-course enforcement

**Files:**
- Create: `service/CourseAccessGuard.java`, `CourseClosedException` (in `service/`)
- Modify:
  - `service/AssignmentsService.java` (`getByStudentId`, `getStudentGrades`)
  - `service/AttendanceService.java` (`getStudentAttendance`, `getStudentAttendanceSummary`, `markAttendance`)
  - `service/AcademicProgressService.java`
  - `service/EnrollmentsService.java` (`getActiveByStudentId` / `getByStudentId` mapping)
  - `dto/EnrollmentsDTO.java`
  - the instructor students list
- Test: `CourseClosedEnforcementTest.java`

**Interfaces:**
- Produces:
  - `CourseAccessGuard.closedSectionIds(Long studentId) → Set<Long>`
  - `CourseAccessGuard.isClosed(Long studentId, Long sectionId)`
  - Student assignments, grades, attendance list, attendance summary and academic progress leave out the closed sections.
  - `EnrollmentsDTO` adds `paymentState`, `access`, `freeLecturesRemaining` (null when there's no charge).
    `getEnrolledBySectionId` fills them too, so the instructor sheet can show "🔒 Unpaid".
  - `markAttendance`: a record for a closed student → `IllegalStateException("<student name>: This course is closed until you pay")`.
  - `CourseClosedException("This course is closed until you pay")` → 402. It is available to student actions on a closed
    course. There is no student submission endpoint today, so assignments are hidden instead.

- [ ] **Step 1: Write failing tests**
  - `closedCourseHiddenFromGradesAssignmentsAttendanceAndProgress`: the open course is still shown.
  - `markingClosedStudentIsRefused`.
  - `markingOthersStillWorks`.
  - `enrollmentsCarryPaymentFields`.
  - `paidStudentSeesEverything`.
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run, then run the full suite.** Expect PASS.
- [ ] **Step 5: Commit** `feat(billing): closed courses hide content and block attendance marking`.

### Task 11: Website: API helpers, dynamic branding, register fix

**Files:**
- Modify: `api/axiosClient.js`, `pages/LoginPage.js`, `pages/RegisterPage.js`, `pages/LoginPage.test.js`
- Create: `hooks/useSiteContent.js`, `pages/RegisterPage.test.js`

**Interfaces:**
- Produces:
  - In `axiosClient.js`, add one helper per endpoint from Tasks 1–10:
    - `publicAPI.getSiteContent`
    - `contentAPI.get/update`
    - `announcementsAPI.getActive/getAll/create/update/delete`
    - `notificationsAPI.list(limit)/markRead(id)/markAllRead`
    - `reviewsAPI.list(courseId)/save(courseId,{rating,comment})/remove(courseId)/adminDelete(id)`
    - `insightsAPI.get`
    - `billingAPI.statement/pay(body)/receipt(no)`
    - `adminBillingAPI.overview/updateSettings`
  - `useSiteContent() → { content, loading }`: `content` is `{...DEFAULT_CONTENT, ...fetched}` with per-key fallback.
    `DEFAULT_CONTENT` is exported with the exact Global Constraints text.
  - `RegisterPage` has no role select, always submits `role: 'STUDENT'`, and shows the admin-accounts line.

- [ ] **Step 1: Write failing tests**
  - `LoginPage.test.js`:
    - `showsFetchedHeading`
    - `fallsBackPerKeyWhenContentIncomplete`: the response has only `login.subtitle` → heading `Welcome Back!` plus the
      fetched subtitle
    - `fallsBackWhenRequestFails`
  - `RegisterPage.test.js`:
    - `hasNoRoleSelect`: `queryByLabelText(/I am a/)` is null
    - `submitsStudentRole`
    - `showsAdminAccountsLine`
- [ ] **Step 2: Run** `npx react-scripts test --watchAll=false src/pages/LoginPage src/pages/RegisterPage`. Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run all website tests.** Expect PASS.
- [ ] **Step 5: Commit** `feat(web): dynamic sign-in branding and student-only registration`.

### Task 12: Website: admin Site Content, Announcements and dashboard card

**Files:**
- Create: `pages/admin/SiteContentPage.js` (+test), `pages/admin/AnnouncementsPage.js` (+test),
  `components/AnnouncementsCard.js` (+test)
- Modify: `App.js` (routes `/admin/site-content`, `/admin/announcements`), `components/Navbar.js` (admin links),
  `AdminDashboard.js`, `InstructorDashboard.js`, `StudentDashboard.js` (render `<AnnouncementsCard />`)

**Interfaces:**
- SiteContentPage:
  - 10 labelled fields
  - a live preview panel built with the same markup as the login welcome panel
  - Save, then a success alert with the server message
- AnnouncementsPage:
  - a table (title, audience, ends, actions)
  - an Add/Edit modal (title, message, audience select, optional end date-time)
  - Delete with a confirm
- AnnouncementsCard renders nothing when the list is empty.

- [ ] **Step 1: Write failing tests**
  - `savesEditedHeading`
  - `previewUpdatesAsYouType`
  - `createsAnnouncementFromModal`
  - `deleteAsksForConfirmation`
  - `cardHiddenWhenNoAnnouncements`
  - `cardListsActiveAnnouncements`
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run all website tests.** Expect PASS.
- [ ] **Step 5: Commit** `feat(web): admin site content and announcements pages`.

### Task 13: Website: notification bell

**Files:**
- Create: `components/NotificationBell.js` (+test)
- Modify: `components/Navbar.js`: render the bell for any logged-in user

**Interfaces:**
- Polls `notificationsAPI.list(10)` on mount and every 60000 ms, and clears the interval on unmount.
- Badge shows `unreadCount`, or `9+` when above 9.
- The dropdown lists items, a "Mark all as read" button and an empty state `No notifications yet`.
- Clicking an item calls `markRead` and then navigates to its `link`.
- Polling errors are silent; the bell keeps its last state.

- [ ] **Step 1: Write failing tests** (jest fake timers)
  - `showsUnreadBadge`
  - `pollsEvery60s`
  - `markAllClearsBadge`
  - `clickNavigatesAndMarksRead`
  - `capsBadgeAt9Plus`
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run all website tests.** Expect PASS.
- [ ] **Step 5: Commit** `feat(web): notifications bell`.

### Task 14: Website: admin Insights page

**Files:**
- Create: `pages/admin/InsightsPage.js` (+test)
- Modify: `App.js` (`/admin/insights`), `Navbar.js`

**Interfaces:**
- Stat cards for the totals, then four tables in the `InsightsDTO` order.
- Fill is shown as a React-Bootstrap `ProgressBar` with its percent label.
- Each table has its own empty state.

- [ ] **Step 1: Write failing tests**
  - `rendersTotalsAndTables`
  - `emptyStates`
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run all website tests.** Expect PASS.
- [ ] **Step 5: Commit** `feat(web): admin insights page`.

### Task 15: Website: reviews

**Files:**
- Create: `components/StarRating.js` (+test)
- Modify: `pages/student/AvailableCoursesPage.js`, `pages/student/CourseDetailsModal.js` (+test),
  `pages/admin/CoursesPage.js` (+test)

**Interfaces:**
- `StarRating({value, onChange, readOnly})`: 5 buttons with `aria-label="N stars"`; read-only renders a text equivalent.
- Browse shows `★ 4.5 (2)` or `No reviews yet` per row and card.
- CourseDetailsModal Reviews section:
  - the average
  - the student's own form (stars + comment, Save, Delete) only when they are enrolled in the course
  - the list, newest first
- Admin Courses page: a "Reviews" button per course opens a modal with the list and a Delete per review.

- [ ] **Step 1: Write failing tests**
  - `starRatingSelects`
  - `browseShowsAverage`
  - `enrolledStudentSeesForm_otherDoesNot`
  - `savingReviewRefreshesList`
  - `adminDeletesReview`
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run all website tests.** Expect PASS.
- [ ] **Step 5: Commit** `feat(web): course reviews`.

### Task 16: Website: student payments, checkout, receipts, lock badges

**Files:**
- Create:
  - `components/cardUtils.js` (+test)
  - `components/CheckoutModal.js` (+test)
  - `pages/student/MyPaymentsPage.js` (+test)
  - `pages/student/ReceiptPage.js`
- Modify:
  - `App.js` (`/student/payments`, `/student/payments/receipts/:receiptNumber`)
  - `Navbar.js` (Payments link for students)
  - `pages/student/MyEnrollmentsPage.js`: payment badge
  - `pages/instructor/SectionDetailPage.js` (+test): 🔒 Unpaid row, excluded from the attendance save

**Interfaces:**
- `cardUtils`:
  - `formatCardNumber(s)`: groups of 4
  - `detectBrand(s)`
  - `luhnValid(s)`
  - `isTestCard(s)`
  - `expiryValid('MM/YY', now)`
  - `TEST_CARDS`
- `CheckoutModal({amount, currency, onPaid})`:
  - the demo banner with the exact text from the spec
  - fields: name, number, expiry, CVC
  - a non-test card shows `This is a demo: please use a test card` and sends no request
  - "Processing…" spinner, then a success screen with the receipt number and link, or the decline message on 402
  - sends `expectedAmount=amount`
- `MyPaymentsPage`:
  - balance or credit header and a Pay balance button (disabled at 0)
  - a statement table: course, hours, rate, amount, Paid/Unpaid, free lectures left, 🔒 Closed; VOID rows shown faded as
    "Dropped"
  - payment history with receipt links
- `ReceiptPage` is printable: a `window.print()` button and print CSS that hides the navbar.
- `MyEnrollmentsPage` badges:
  - `Paid`
  - `Unpaid – N free lectures left`
  - `🔒 Payment required` + a Pay button → `/student/payments`
- Instructor sheet: closed students show `🔒 Unpaid` with disabled status controls and are not sent in `markAttendance`.

- [ ] **Step 1: Write failing tests**
  - `cardUtils`:
    - `formatsInFours`
    - `luhn`
    - `onlyTestCardsAccepted`
    - `expiryInPastInvalid`
  - `CheckoutModal`:
    - `nonTestCardBlockedClientSide`: the API is not called
    - `successShowsReceipt`
    - `declineShowsMessage`
  - `MyPaymentsPage`:
    - `showsBalanceAndStatement`
    - `payButtonDisabledAtZero`
    - `closedCourseShowsLock`
  - `SectionDetailPage`:
    - `lockedStudentExcludedFromSave`
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run all website tests.** Expect PASS.
- [ ] **Step 5: Commit** `feat(web): payments, demo checkout, receipts and course lock badges`.

### Task 17: Website: admin Payments page

**Files:**
- Create: `pages/admin/PaymentsAdminPage.js` (+test)
- Modify: `App.js` (`/admin/payments`), `Navbar.js`

**Interfaces:**
- Settings form: the rate, plus a currency field that is disabled with an explanation when `currencyLocked`.
- Totals cards: collected and outstanding.
- A students table; rows expand to show the per-course Paid/Unpaid, lectures left and Closed.
- Recent payments with receipt numbers.

- [ ] **Step 1: Write failing tests**
  - `rendersTotalsAndStudents`
  - `currencyLockedExplains`
  - `savesRate`
  - `showsServerValidationError`
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run all website tests.** Expect PASS.
- [ ] **Step 5: Commit** `feat(web): admin payments page`.

### Task 18: UI polish, full verification, docs, push and PR

**Files:**
- Modify: `App.css` and pages with clear spacing or consistency problems (kept small; each listed in the PR); `README.md`;
  `CHANGELOG.md`
- Modify: the M6 regression suite cases RT-07/RT-08 (role picker removed) under `Milestone6_Final_Evidence/tools`, if they
  reference the picker

- [ ] **Step 1: Polish.**
  - Check every page at 390 / 768 / 1440 in the browser pane against an H2 `local` backend on a free port (not
    8081/3000), with the frontend on a free port.
  - Fix horizontal scroll, uneven card spacing, and inconsistent headings and buttons.
- [ ] **Step 2: Full suites.**
  - Run the backend `"$MVN" -o test` and the website `npx react-scripts test --watchAll=false`.
  - Run the production build `npm run build`.
  - Expect everything green; record the counts.
- [ ] **Step 3: Live walkthrough on H2.** Go through, with screenshots:
  - register (no role picker)
  - admin edits the heading → the login shows it
  - an announcement → the student's bell
  - enroll → Unpaid with 2 left
  - generate sessions with past dates → 1 left and the warning, then Closed and the lock badge
  - pay with 4242 → receipt and reopened
  - pay with …0002 → declined
  - a review and the average on Browse
  - Insights
  - the admin Payments page

  Save the screenshots to `student-course-hub-master/docs/screenshots/dynamic-site/`.
- [ ] **Step 4: Docs.**
  - README: new features, a demo-payments note, the test cards, the grace rule.
  - CHANGELOG entry.
- [ ] **Step 5: Commit, push, and open the PR.**
  - Push `feature-dynamic-site-and-new-features` to `origin`.
  - Open the PR with `"C:\Program Files\GitHub CLI\gh.exe" pr create --base milestone6-final-qa-and-handover`.
  - The PR body has a summary, test counts and the polish list, and ends with
    `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

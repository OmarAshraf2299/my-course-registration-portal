# Design: dynamic site content, notifications, admin insights, course reviews and tuition payments

Date: 2026-12-16 · Branch: `feature-dynamic-site-and-new-features` (from release `v1.0.0`) ·
Pull Request into `milestone6-final-qa-and-handover`

## 1. Intent

The team wants SmartCourseHub, which is already released as v1.0.0, to keep its current look but feel like a maintained,
living product:
- Administrators can change what people see without a code change: the welcome text and announcements.
- Three features that are useful day to day are added.
- The visible Create Account defect is fixed.
- The UI is polished where it clearly helps.

The work is delivered as one reviewable Pull Request, built in small commits.

## 2. Goals

1. **Fix Create Account.** The page offers only "Student". Instructor and Administrator are no longer selectable,
   because the server has refused them since Milestone 3 (BUG-01). Staff accounts stay admin-created.
2. **Dynamic site content.**
   - **Welcome panels:** the Sign In and Create Account branding panels (heading, subtitle and three feature lines each) are loaded from the backend. An administrator edits them on a new **Site Content** page.
   - **Announcements:** an administrator can create, edit and delete announcements, each with a title, a message, an
     audience (`ALL`, `STUDENT` or `INSTRUCTOR`) and an optional end date. Active announcements for the user's role appear on the
     Student, Instructor and Admin dashboards. Admins see all of them.
3. **Feature A: in-app notifications (bell).**
   - A 🔔 in the top bar shows the unread count, and a dropdown lists recent notifications.
   - A notification is created when:
     - a student is promoted from a waiting list
     - a grade is posted for one of the student's submissions
     - an announcement is published to the student's audience
   - The user can mark one or all as read. The count refreshes every 60 seconds and on navigation.
4. **Feature B: Admin Insights page.**
   - Live figures, computed from existing data:
     - totals (courses, sections, enrolled seats, capacity, overall fill rate)
     - full sections
     - longest waiting lists
     - fill rate per course
     - sections that are nearly full (≤ 5 seats)
   - It helps an admin decide where to add seats, and each row links to the existing Sections page.
5. **Feature D: course reviews.**
   - Rules:
     - A rating of 1–5 stars with an optional comment (≤ 1000 characters).
     - Only a student currently **ENROLLED** in any section of the course can create a review.
     - One review per student per course. The student can edit or delete their own review.
     - Admins can delete any review.
   - Where it shows:
     - The average rating and the number of reviews appear on Browse (per course) and in Course Details.
     - The Course Details window lists the reviews, newest first.
6. **Tuition payments (practice payments, realistic, charged per credit hour).**
   - **Fee rule:** fee = course credit hours × a rate per credit hour. An admin sets the rate and currency. The default is 1,500 EGP per
     credit hour, which is my call and editable.
   - **A charge is created when a student is enrolled,** whether directly or by waiting-list promotion. It records the credit hours and the
     rate at that moment, so a later rate change doesn't rewrite past charges.
   - **Dropping a course** voids its charge. If the charge was already paid, the student's balance becomes a credit that is
     used against future charges. It is shown as "Credit".
   - **My Payments (student):**
     - the balance due
     - a statement listing each course with its credit hours, rate and amount, plus the voided ones
     - payment history with receipts
     - a **Pay balance** button
   - **Checkout, made to feel real:**
     - **The form:** a card-style form with cardholder name, card number (formatted in groups of 4, brand detected from the
       number, Luhn check), expiry (MM/YY, must be in the future) and CVC (3–4 digits). A short "Processing…" step follows, then
       a success or decline screen.
     - **Banner:** "Demo payment: no real money is charged. Use a test card."
     - **Test cards:** only official test card numbers are accepted. `4242 4242 4242 4242` succeeds, `4000 0000 0000 0002` is
       declined ("Your card was declined"), and `4000 0000 0000 9995` is declined ("Insufficient funds"). Any other number is
       refused before it leaves the browser: "This is a demo: please use a test card". This keeps real card numbers out.
     - **What is stored:** the server stores only the brand and last 4 digits. The full card number and CVC are never stored
       or logged.
     - **Receipt:** each successful payment gets a receipt number like `RCPT-2026-000123` and a printable receipt page. A
       `PAYMENT_RECEIVED` notification is created, and declined attempts are recorded as DECLINED.
     - **Amount:** payment is always the full outstanding balance, with no partial payments.
   - **Admin → Payments:**
     - the rate per credit hour and currency (editable)
     - totals collected and outstanding
     - a table of students with credit hours, charged, paid and balance
     - recent payments, with a receipt view
     - per student and course: Paid / Unpaid, free lectures remaining, and Closed
   - **Grace period: 2 free lectures per course (decided by the team).**
     - Every new charge starts **Unpaid** with **2 free lectures remaining**, stored in the database.
     - **What counts as a lecture (team's choice, option A):** every class session held for that section after the charge
       was created, whether or not the student came. A session counts as held once its start date and time have passed, or
       as soon as the instructor saves attendance for it, whichever is first. Skipping class does not stretch the grace.
     - **After the 1st lecture:** the database shows 1 remaining, and the student gets a notification:
       "CSE-101: 1 free lecture remaining. Pay your fees or this course will be closed."
     - **After the 2nd lecture, still unpaid:** the course is **Closed** for that student, and they get
       "CSE-101 is closed until you pay."
     - **Paying** the full balance marks every charge Paid and reopens every closed course at once.
     - **Closed means:**
       - the student keeps their seat
       - My Courses shows a 🔒 "Payment required" badge with a Pay button
       - that course's grades and attendance are hidden from the student, and assignment submission is refused
         (402 "This course is closed until you pay")
       - on the instructor's attendance sheet the student shows "🔒 Unpaid" and can't be marked present
     - **Keeping the counter current:** a scheduled job runs every 5 minutes, and the same update runs straight away when an
       instructor saves attendance and whenever a student's billing is read. Each notification is sent once, on the change
       from 2→1 and from 1→0.
7. **UI polish.**
   - Keep the colours, fonts and components (React-Bootstrap + the existing CSS).
   - Fix spacing and consistency where pages differ.
   - Make sure every new screen works at 390 / 768 / 1440 px with no sideways scrolling.

## 3. Non-goals

- No redesign, new theme or new component library.
- No e-mail or push notifications, and no WebSockets.
- No history or trends in Insights. It is live figures only.
- No moderation queue for reviews. Reviews appear at once, and admins can only delete.
- No changes to enrollment, waiting-list or login rules beyond what is listed above. An unpaid balance does **not** block
  enrolling. It only closes a course's content after the 2-lecture grace period (goal 6).
- **No real payments.** There is no payment provider, no live keys, and no storage of full card numbers or CVCs. There are no partial payments, refunds to
  a card, instalments or late fees.

## 4. Anti-goals (failure even if it "works")

- Breaking any of the existing suites: 63 backend tests, 45 website tests, and the 36-case regression suite where it still applies.
- Letting a non-admin change site content or announcements, or letting a student review a course they don't take.
- The login page failing to render when the content endpoint is down. It must fall back to today's default text.
- Touching the user's real MySQL data during testing. All testing runs on the `local` H2 profile.
- Committing secrets.

## 5. Constraints

- **Stack stays the same:** React 19 (CRA) + Spring Boot 3.4.1 (Java 17 bytecode, run on JDK 21) + MySQL 8, with H2 in the `local` profile.
- **Schema:** tables are created by Hibernate (`ddl-auto=update` on MySQL, `create-drop` on H2). No migration tool is added.
- **Security:** follow `SecurityConfig` URL rules.
  - `/api/admin/**` → ADMIN
  - `/api/instructor/**` → ADMIN/INSTRUCTOR
  - `/api/student/**` → ADMIN/STUDENT
  - New public read-only content goes under `/api/public/**`, which is permitted without login.
  - BUG-05's `JwtFilter` behaviour is unchanged.
- **Responses** use the existing `ApiResponse` wrapper (`success`, `message`, `data`).
- **Windows run flag** `-Djdk.net.unixdomain.tmpdir=C:\Users\L.TAQWA\uds` is still needed to start the JVM.
- **Commits** are authored with the local Git identity and end with the Claude co-author line.

## 6. Approaches considered (and chosen)

| Part | Options | Chosen | Why |
|---|---|---|---|
| Editable content | (a) key/value `site_settings` + separate `announcements` table; (b) one generic content table | **(a)** | Welcome text is a fixed set of slots; announcements is a real list with an audience and an end date. Separate shapes give simpler validation and admin screens. |
| Notifications | (a) `notifications` table written on events + 60 s polling; (b) computed on the fly, no table; (c) WebSockets push | **(a)** | Needs an unread state, which (b) can't give. (c) is more machinery than a course system needs. |
| Insights | (a) live queries over existing tables; (b) daily snapshots | **(a)** | Always current and needs no new table. There's no history to show yet. |
| Reviews | Stars 1–5 + comment, enrolled students only, one per course | **as stated** | Chosen by the team. |
| Schema changes | (a) Hibernate auto-create, as in M4–M6; (b) add Flyway | **(a)** | Consistent with how the project already works. The user's MySQL gets the tables on the first start. |

## 7. Data model (new tables)

- **`site_settings`**
  - `setting_key` (PK, varchar 100), `setting_value` (varchar 2000), `updated_at`.
  - Keys: `login.heading`, `login.subtitle`, `login.feature1..3`, `register.heading`, `register.subtitle`,
    `register.feature1..3`.
  - Seeded at start-up with today's exact text, only for keys that don't exist yet (same pattern as `DataInitializer`).
- **`announcements`**
  - `id`, `title` (≤ 150, required), `message` (≤ 2000, required), `audience` (`ALL`/`STUDENT`/`INSTRUCTOR`), `ends_at`
    (nullable date-time), `created_by` (user id), `created_at`, `updated_at`.
  - "Active" means `ends_at` is null or in the future.
- **`notifications`**
  - `id`, `user_id`, `type` (`WAITLIST_PROMOTED`/`GRADE_POSTED`/`ANNOUNCEMENT`/`PAYMENT_RECEIVED`/`GRACE_WARNING`/`COURSE_CLOSED`), `title`, `message`, `link` (in-app path, e.g.
    `/student/my-courses`), `read_flag` (boolean), `created_at`.
  - Index on (`user_id`, `read_flag`).
- **`course_reviews`**
  - `id`, `course_id`, `student_id`, `rating` (1–5), `comment` (≤ 1000, nullable), `created_at`, `updated_at`.
  - Unique (`course_id`, `student_id`).

- **`tuition_charges`**
  - `id`, `student_id`, `enrollment_id` (not unique; at most one ACTIVE charge per enrollment, enforced in code), `course_id`, `semester`, `credit_hours`, `rate_per_credit_hour`
    (decimal 10,2), `amount` (decimal 10,2), `currency`, `status` (`ACTIVE`/`VOID`), `created_at`, `voided_at`.
  - Grace fields: `payment_state` (`UNPAID`/`PAID`), `free_lectures_remaining` (starts at 2), `access` (`OPEN`/`CLOSED`),
    `paid_at`. A session counts toward the grace only if it started after `created_at`.
- **`payments`**
  - `id`, `student_id`, `amount`, `currency`, `status` (`SUCCEEDED`/`DECLINED`), `decline_reason`, `card_brand`,
    `card_last4`, `cardholder_name`, `receipt_number` (unique, only for SUCCEEDED), `created_at`.
- **Balance** = sum of ACTIVE charges − sum of SUCCEEDED payments. A negative balance is shown as credit.
- **Settings keys** `billing.ratePerCreditHour` (default `1500`) and `billing.currency` (default `EGP`) live in `site_settings`.
  They are edited only on the Payments page, not on the Site Content page.

## 8. Endpoints

**Public (no login):**
- `GET /api/public/site-content` returns all settings as a map.

**Admin:**
- `GET /api/admin/site-content` and `PUT /api/admin/site-content`. The PUT takes a map, accepts only the known keys, and rejects values that are blank or too long.
- `GET|POST /api/admin/announcements` and `PUT|DELETE /api/admin/announcements/{id}`.
  - Creating an announcement (not editing one) writes one `ANNOUNCEMENT` notification per enabled user in the audience.
- `GET /api/admin/insights` returns a single object with the totals, full sections, top waiting lists, per-course fill
  and nearly-full sections.
- `DELETE /api/admin/reviews/{id}`.

**Any signed-in user:**
- `GET /api/announcements` returns the active announcements for the caller's role. Admins get all of them.
  - It is a new path, so add a `SecurityConfig` rule: authenticated.
- `GET /api/notifications?limit=20` returns the caller's newest notifications plus the `unreadCount`.
- `POST /api/notifications/{id}/read` and `POST /api/notifications/read-all`. A user can only touch their own notifications, otherwise 404.
- `GET /api/courses/{courseId}/reviews` returns the reviews (with student display name), the average and the count. The average and count are also added to
  the section DTO used by Browse, so Browse needs no extra calls.

**Student:**
- `POST /api/student/courses/{courseId}/review` creates or updates the student's own review. It returns 400 when the student isn't enrolled in the course or the rating is out of range.
- `DELETE /api/student/courses/{courseId}/review` deletes it.

**Payments:**
- `GET /api/student/billing` returns the balance, currency, rate, statement lines and payment history.
- `POST /api/student/billing/pay` takes `{cardholderName, cardNumber, expMonth, expYear, cvc}`.
  - The server re-validates (Luhn, expiry, test-card list), decides the outcome by test card, and records a payment row.
  - It returns 200 with the receipt on success, and 402 with the reason on a decline.
  - It returns 400 when the balance is ≤ 0 or the card details are invalid.
- `GET /api/student/billing/receipts/{receiptNumber}` returns a receipt. Students can only read their own receipts; admins can read any.
- `GET /api/admin/billing` returns the totals, per-student balances and recent payments.
- `PUT /api/admin/billing/settings` sets the rate (> 0, ≤ 100000) and the currency (3 letters).
- **Charges are created and voided** in the same place enrollment status changes: enroll, promotion and drop. They are created
  inside the same transaction, so a seat is never taken without a charge.

**Where notifications are written:** inside the same transaction as the event.
- `WaitlistService.promoteWaiting` (per promoted entry)
- the grading call behind `POST /api/instructor/grades`
- announcement creation

A failure to write a notification must not roll back the main action. Wrap it, log it and continue.

## 9. Screens

- **Sign In / Create Account:**
  - The branding text comes from `/api/public/site-content`, with the current text built in as a fallback.
  - Create Account shows no role picker. It always registers a student, with a small line: "Instructor and administrator accounts are created by
    an administrator."
- **Admin → Site Content** (new menu item): a form with the 10 fields, a live preview of the panel, and Save.
- **Admin → Announcements** (new menu item): a table with Add/Edit/Delete in a modal (title, message, audience, end date).
- **Dashboards (all three roles):** an "Announcements" card listing active announcements. It is hidden when there are none.
- **Top bar:** 🔔 with an unread badge, and a dropdown with up to 10 items, "Mark all as read", and each item linking to its `link`.
- **Admin → Insights** (new menu item): stat cards on top, then tables for full sections, top waiting lists, fill per course and
  nearly full.
- **Browse:** a ★ average and count per row and card, opening Course Details. **Course Details** gets a Reviews section: the student's
  own review form if eligible, then the list. Admins see a Delete button on each review.

## 10. Testing

- **Backend (MockMvc + H2, existing style):**
  - access rules for every new endpoint (anonymous / student / instructor / admin)
  - CRUD happy paths and validation errors
  - review eligibility (enrolled / not enrolled / dropped / duplicate)
  - notification creation on promotion, grading and announcements
  - mark-read ownership
  - the insights figures on a known dataset
  - public content fallback keys seeded
- **Payments (backend):**
  - charge on enroll and on promotion, void on drop, credit after paying then dropping
  - a rate change doesn't alter old charges
  - success and both decline cards
  - a non-test card is refused
  - Luhn, expiry and CVC validation
  - the stored row has only the last 4 digits
  - zero balance → 400
  - a student can't read another student's receipt
- **Grace period (backend):**
  - a new charge starts Unpaid with 2 remaining
  - one held session → 1 remaining plus exactly one GRACE_WARNING; a second → Closed plus exactly one COURSE_CLOSED
  - sessions before the charge was created, and sessions not yet started, don't count; absent students still use up the grace
  - a closed student can't see that course's grades or attendance, can't submit, and can't be marked present
  - paying reopens every closed course; a paid course never closes
  - the existing-enrollment backfill runs once and doesn't duplicate charges
- **Website (Jest/Testing Library):**
  - RegisterPage has no role picker
  - LoginPage renders API text and falls back on error
  - the bell shows the unread count
  - the Site Content, Announcements, Insights and reviews components render and submit
- **Before the PR:**
  - All suites pass.
  - A browser check at 390/768/1440 px on the new screens, with screenshots.
  - The M6 regression suite re-run. RT-07/08 (register) may need updating for the removed role picker. Update them, don't skip them.

## 11. Delivery

- Small commits, roughly one per part:
  - register fix
  - site content (backend → website)
  - announcements
  - notifications
  - insights
  - reviews
  - payments (backend, then checkout)
  - UI polish
  - docs (`api.md`, `usage.md`, `CHANGELOG`)
- Push the branch and open a PR into `milestone6-final-qa-and-handover` with `gh`. The PR description has a summary, screenshots and the test results.

## 12. Decisions made after the builder check (my calls unless marked)

1. **Re-enrolling after a drop.** The code reuses the old enrollment row. Re-enrolling creates a **new ACTIVE charge at the current
   rate**, just as a new registration would. The old VOID charge stays on the statement as history.
2. **Existing enrollments in the real MySQL database (decided by the team: charge them).** On first start, every current
   ENROLLED enrollment without an ACTIVE charge gets one: Unpaid, at the default rate, with 2 free lectures remaining. Only
   rows in the new tables are added; existing courses, users and enrollments are not changed.
3. **Deleting reviews as an admin.** The admin **Courses** page gets a "Reviews" button per course. It opens a modal that lists
   that course's reviews, each with a Delete button. Admins get no Browse route.
4. **Deleting a section.** This voids the ACTIVE charges of its enrolled students. Money already paid becomes credit.
   **Deleting a user** who has any charge or payment is refused (400: "This student has billing records; disable the
   account instead"). Users without billing records are deleted as today.
5. **Currency.** It can be changed only while no charges exist. After that it is locked, and the Payments page explains why.
   The rate can always change and applies to new charges only.
6. **Notifications and transactions.** Notifications are written **after the main action commits**, in their own
   transaction. If writing one fails, it is logged and skipped. A missed notification is acceptable; a notification for
   something that was rolled back is not.
7. **"Grade posted"** fires only for a student whose mark is **new or changed** and not empty in that save. Unchanged rows and
   auto-created empty rows send nothing.
8. **Smaller points:**
   - Audience `ALL` notifies students and instructors, not admins.
   - A student who drops a course can still delete their review but can't create or edit one.
   - `SecurityConfig` gets `/api/public/**` → permitAll.
   - The register form always sends `role: "STUDENT"`.

## 13. Left to the builder

- Exact component structure, file names, CSS class names and copy for empty states.
- Query implementation for insights (JPQL vs repository methods).
- Bell dropdown styling within the existing Navbar look.
- Which pages need spacing or consistency fixes, kept small and recorded in the PR description.

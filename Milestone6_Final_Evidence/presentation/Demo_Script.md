# SmartCourseHub: final presentation and live demo script

Total time is 13-15 minutes: about 11 minutes of slides and about 4 minutes of live demo, then questions.
The slides are in `SmartCourseHub_Final_Presentation.pptx`, and each slide's speaker notes give its time window.

## Timing plan

| Time | Slide | Topic |
|---|---|---|
| 0:00 - 0:45 | 1 | Title, team, results |
| 0:45 - 1:45 | 2 | Six milestones and the maintenance log |
| 1:45 - 2:45 | 3 | Baseline: what we inherited |
| 2:45 - 3:30 | 4 | The 11 issues |
| 3:30 - 4:30 | 5 | M3 corrective: BUG-01..03 |
| 4:30 - 5:30 | 6 | M4 adaptive: phones, no-MySQL mode |
| 5:30 - 6:15 | 7 | M4 perfective: search and filters |
| 6:15 - 7:30 | 8 | M5 waiting list |
| 7:30 - 8:15 | 9 | M5 preventive refactoring |
| 8:15 - 9:30 | 10 | M6 BUG-05 |
| 9:30 - 10:15 | 11 | Impact analysis |
| 10:15 - 11:00 | 12 | Testing |
| 11:00 - 15:00 | 13 | **Live demo** (below) |
| after demo | 14 - 15 | Lessons learned, handover, questions |

---

## Before the presentation (10 minutes earlier)

1. **Start the backend in the `local` profile.** It uses the built-in database, so the demo never touches real MySQL data
   and starts clean every time. In PowerShell:
   ```powershell
   cd "student-course-hub-master\server"
   $env:SPRING_PROFILES_ACTIVE = "local"
   $env:JWT_SECRET = "demoSecretForSmartCourseHubPresentation2026"
   java "-Djdk.net.unixdomain.tmpdir=C:\Users\L.TAQWA\uds" -jar target\smart-course-hub-0.0.1-SNAPSHOT.jar
   ```
   Build the jar once first from the release branch (`.\mvnw.cmd -DskipTests package`), so it includes the BUG-05 fix.
   An older jar in `target\` will not show demo step 5. You can also run it from IntelliJ: press ▶ on the
   `milestone6-final-qa-and-handover` branch with `local` in **Active profiles**.
2. **Start the website** in a second window:
   ```powershell
   cd "student-course-hub-master\client"
   npm start
   ```
3. **Open three browser windows**, side by side if the projector allows:
   - **Window A** (normal window) for Student A
   - **Window B** (a private/incognito window) for Student B
   - **Window C** (another browser, e.g. Edge if A/B are Chrome) for the administrator: `admin@smartcoursehub.com` / `admin123`

   They must be separate sessions, because the login is stored per browser profile.
4. **Prepare a full section** so the waiting list can be shown:
   1. In Window A, **Create an Account** for Student A and enroll in **CSE-101, Section A**.
   2. In Window C (admin), go to **Sections**, find CSE-101 Section A and **Edit** its capacity to **1**. It is now full.
   3. In Window B, **Create an Account** for Student B and stay on the Dashboard.
5. Keep `Milestone6_Final_Evidence/screenshots/` open in a file window as the backup.

---

## Live demo (about 4 minutes)

Say one sentence per step: what the user does, what the system does, and which milestone changed it.

### 1. Search and filters (M4 perfective), 30 s, Window B
- Open **Browse**. Type `cse-101` in lower case. *"Search now ignores case and spaces."*
- Choose a semester, then switch on **Only show sections with open seats**. The full CSE-101 Section A disappears.
  *"Before Milestone 4 a section with 1 seat looked the same as one with 30. Now there's a colour seat guide."*
- Switch the filter off again.

### 2. Join the waiting list (M5 feature), 40 s, Window B
- On the full CSE-101 Section A, click **Join Waiting List**. The message "You joined the waiting list. Your position is 1." appears.
- Open **Waiting List** in the menu. It shows *position 1 of 1*.
- Optional: click **Join** again to show the duplicate is refused.

### 3. Admin sees the queue (M5), 20 s, Window C
- **Sections** → CSE-101 Section A shows "1 waiting". Click **Waiting List** to see Student B at position 1.

### 4. Automatic promotion (M5), 40 s, Window A then Window B
- Window A: **My Courses** → **Drop** CSE-101 → confirm.
- Window B: refresh **Waiting List**. History now shows *Enrolled from waiting list*, and **My Courses** shows CSE-101.
  *"Same database transaction: the seat never stays empty and never overbooks. 20 parallel requests for 2 seats gave exactly 2."*

### 5. BUG-05: disabled account loses access at once (M6 corrective), 60 s, Window C then Window B
- Window C: **Users** → find Student B → **Disable**. The status badge changes to Inactive.
- Window B: click anything, e.g. **Browse**. Student B is sent to **Sign In** with
  *"Your session is no longer valid. Please sign in again."*
- Try to sign in as Student B. The message is *"Account is deactivated. Please contact administrator."*
- *"Before this fix, the same old login could still enroll in a course for up to 24 hours. Slide 10 shows the before and after."*
- Window C: **Enable** Student B again, which tidies up the demo.

### 6. Phone layout (M4 adaptive), 30 s, Window A
- Press **F12**, then the device toolbar (**Ctrl+Shift+M**), and choose a 390 px phone such as iPhone 12 Pro.
- **Browse** now shows cards, with the menu behind the ☰ button. There is no sideways scrolling.

---

## If something goes wrong

| Problem | What to do |
|---|---|
| Backend won't start ("loopback connection") | The `-Djdk.net.unixdomain.tmpdir=...` option is missing, or the folder `C:\Users\L.TAQWA\uds` doesn't exist. |
| "Port 8081 already in use" | Another backend is running. Stop it, or use the one that's running. |
| Website says "Could not load course sections" | An old login from another run is in the browser. Sign out and sign in again. (Since BUG-05 the website does this by itself.) |
| Anything else, or no time | Switch to the screenshots: RT-13 (filters), RT-19 (joined), RT-21 (promoted), RT-27 (admin queue), RT-28/29/30 (BUG-05), RT-35 (phone). |

## Likely questions

- **Why automatic promotion instead of an offer the student accepts?** It's simpler and fair (first eligible in line), and the guide doesn't ask for offers. Offers with a time limit are listed as a possible next step.
- **How do you know the refactoring changed nothing?** The 8 characterization tests were written against the old code and passed unchanged after it.
- **What isn't tested?** A Java 17 runtime, real phones and screen readers, and waiting-list locking under load on MySQL (it was tested on H2). The test report lists them.
- **Who did what?** See the contribution table in the final report (section 10).

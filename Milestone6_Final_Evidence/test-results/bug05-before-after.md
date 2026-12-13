# BUG-05 before / after (same steps, same script)

Script: tools/bug05-before-after.mjs. Both servers ran with the `local` profile (H2) on this machine.

### BEFORE - Milestone 5 server (tag milestone5) - http://localhost:8092

| Step | HTTP | Message |
|---|---|---|
| Student reads My Courses with the token from sign-in | 200 | Success |
| Admin deactivates the account | 200 | User deactivated successfully |
| Same old token: read My Courses | 200 | Success |
| Same old token: enroll in section 1 | 200 | Enrollment successful |
| Broken token ("old-token-from-another-secret") | 403 |  |
| Fresh sign-in of the deactivated account | 400 | Account is deactivated. Please contact administrator. |

### AFTER - Milestone 6 server (this branch) - http://localhost:8091

| Step | HTTP | Message |
|---|---|---|
| Student reads My Courses with the token from sign-in | 200 | Success |
| Admin deactivates the account | 200 | User deactivated successfully |
| Same old token: read My Courses | 401 | Your session is no longer valid. Please sign in again. |
| Same old token: enroll in section 1 | 401 | Your session is no longer valid. Please sign in again. |
| Broken token ("old-token-from-another-secret") | 401 | Your session is no longer valid. Please sign in again. |
| Fresh sign-in of the deactivated account | 400 | Account is deactivated. Please contact administrator. |


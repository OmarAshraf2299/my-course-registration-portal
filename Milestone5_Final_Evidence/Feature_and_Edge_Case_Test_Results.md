# Milestone 5 - Feature and Edge-Case Test Results

Run date: 2026-12-12, branch `milestone5-waiting-list-and-preventive`.

| Suite | Result | File |
| --- | --- | --- |
| Maven (all backend tests) | **57 / 57 passed** (32 existing + 8 characterization + 14 feature + 3 concurrency/rollback) | `test-results/maven-suite-summary.txt`, `test-results/surefire/` |
| React (Jest) | **43 / 43 passed**, 9 suites (33 existing + 10 new) | `test-results/react-suite-summary.txt` |
| Production build | Compiled successfully | - |
| Browser + API run (headless Chrome, real backend, H2 `local` profile) | **23 / 23 passed** | `screenshots/results.json`, `screenshots/*.png` |

## Waiting-list behaviour (defined in ADR-004)
- Join only when the section is **full**, you are **not in the course**, you are **not already waiting** there and your account is an **active student**.
- Queue order: first come, first served (entry id). Cancel and rejoin = end of the queue.
- When seats open (drop or capacity increase), seats are filled from the front: each entry is checked again;
  ineligible -> `SKIPPED` with a reason, eligible -> enrolled and `PROMOTED` with the note
  "A seat opened and you were enrolled automatically." Their other waiting places for that course are closed.
- Every step runs under a section row lock in one transaction; a failure rolls everything back.

## Acceptance criteria WL-01..WL-12 (from Milestone 2)
| ID | Criterion | Automated test | Browser / API evidence | Result |
| --- | --- | --- | --- | --- |
| WL-01 | Full section lets an eligible student join | `wl01JoinFullSection` | 01, 02 - "Your position is 1" | Pass |
| WL-02 | Free seat -> normal enrollment, not the queue | `wl02OpenSectionUsesNormalEnrollment` | API: HTTP 400 "Seats are still available..." | Pass |
| WL-03 | Duplicate / concurrent joins create one entry | `wl03DuplicateJoin`, `concurrentDuplicateJoinsCreateOneEntry` (10 threads) | API: HTTP 400, still 1 entry | Pass |
| WL-04 | Invalid, unauthorized, already-enrolled requests rejected | `wl04InvalidRequests` | 404 unknown section, 400 missing id, 403 anonymous / admin, 403 student on admin queue, 400 cancel other's entry | Pass |
| WL-05 | Student sees own position / status only | `wl05OwnStatusOnly`, React `MyWaitingListPage.test` | 03 - "position 1 of 2" | Pass |
| WL-06 | On withdrawal the earliest eligible student is enrolled | `wl06PromotionOnWithdrawal` | 05 drop, 06 My Courses, 07 history, 08 queue moves up | Pass |
| WL-07 | Ineligible entry skipped without blocking | `wl07IneligibleSkipped`, `wl07bOtherQueueReleased` | - | Pass |
| WL-08 | Concurrency cannot exceed capacity | `wl08NeverOverCapacity`, `concurrentEnrollmentsCannotExceedCapacity` (20 threads, 2 seats -> exactly 2) | API: 1/1 after promotion | Pass |
| WL-09 | Cancel; rejoin goes to the end | `wl09CancelAndRejoin` | 09 - "Left / closed" | Pass |
| WL-10 | Empty queue: withdrawal leaves a free seat | `wl10EmptyQueue` | 10 empty admin queue, 11 Enroll button back | Pass |
| WL-11 | Several free seats promote up to that number | `wl11CapacityIncreasePromotesSeveral` | API: capacity 1 -> 3 => PROMOTED, PROMOTED, WAITING | Pass |
| WL-12 | Promotion failure rolls back and reports a clear error | `promotionFailureRollsBackEverything` | - (fault injection only in tests) | Pass |

## Edge cases required by the guide
| Guide edge case | Where it is tested | Result |
| --- | --- | --- |
| Full course | WL-01, characterization `fullSectionIsRejectedWithOriginalMessage`, screenshot 01 | Pass |
| Withdrawal | WL-06, WL-10, screenshot 05 | Pass |
| Duplicate request | WL-03 (sequential and 10 concurrent), duplicate enrollment in characterization tests | Pass |
| Empty waiting list | WL-10, screenshots 10 and 11, React "empty waiting list explains how to join" | Pass |
| Invalid user / action | WL-04: unknown section, missing id, anonymous, admin and instructor tokens, deactivated student, cancelling someone else's or an inactive entry | Pass |

## Validation, limits and access control check (guide item 3)
| Check | Before M5 | After M5 |
| --- | --- | --- |
| Section capacity under concurrent requests | No lock - two requests could both see a free last seat | Row lock; 20-thread test gives exactly 2 of 2 |
| Request validation | `sectionId` `@NotNull` on enroll | Same on waiting-list join (`WaitlistJoinVO`) |
| Capacity edit below enrolled count | Refused | Still refused (same message, now via `EnrollmentPolicy`) |
| Role denial status code | 400 Bad Request | **403 Forbidden** (BUG-04) |
| Student id source | JWT | JWT only - never from the request body |
| Deactivated account | Login refused; existing token still usable | Waiting-list actions refused; skipped at promotion. Other endpoints unchanged (known limitation) |

## Browser screenshots (screenshots/)
00 before (M4: full section, only a "Full" badge) - 01 join button - 02 joined, position 1 - 03 My Waiting List 1 of 2 -
04 admin queue - 05 holder confirms drop - 06 promoted student's My Courses - 07 promoted history - 08 queue moved up -
09 left the list - 10 admin empty queue - 11 seat free, Enroll back - 12 phone 390 px join - 13 phone 390 px My Waiting List.

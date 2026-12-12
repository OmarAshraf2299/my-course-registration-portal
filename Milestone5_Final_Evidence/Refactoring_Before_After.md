# Preventive Refactoring (MR-06) - Before / After

**Goal:** remove duplicated enrollment rules and separate responsibilities **without changing behaviour**, before
the waiting list needed the same rules again.

## Method (behaviour preserved)
1. Wrote `EnrollmentCharacterizationTest` (8 tests) that pins today's behaviour: success message, every error message,
   HTTP status codes, re-use of a DROPPED row on re-enrollment, capacity on re-enrollment, ownership on drop,
   unknown/missing section, admin capacity reduction rule, seat counts in the section list.
2. Ran it on the **old** code (commit `9e1d1cd`): **8/8 passed** -> `test-results/characterization-before-refactor.txt`.
3. Refactored.
4. Ran it again on the **new** code: **8/8 passed** -> `test-results/characterization-after-refactor.txt`,
   plus the full suite (57/57).

## Before (`EnrollmentsService.enroll`, commit 9e1d1cd - shortened)
```java
Sections section = sectionsRepository.findById(sectionId).orElseThrow(...);   // no lock
if (enrollmentsRepository.existsByStudentIdAndCourseIdAndStatus(studentId, section.getCourseId(), "ENROLLED"))
    throw new IllegalStateException("You are already enrolled in a section for this course.");
Optional<Enrollments> existing = enrollmentsRepository.findByStudentIdAndSectionId(studentId, sectionId);
if (existing.isPresent()) {
    if (existing.get().getStatus().equals("ENROLLED")) throw ...;
    else if (existing.get().getStatus().equals("DROPPED")) {
        Long enrolledCount = enrollmentsRepository.countEnrolledBySection(sectionId);      // capacity check #1
        if (enrolledCount >= section.getCapacity()) throw new IllegalStateException("Section full. ...");
        ... save, return
    }
}
Long enrolledCount = enrollmentsRepository.countEnrolledBySection(sectionId);              // capacity check #2
if (enrolledCount >= section.getCapacity()) throw new IllegalStateException("Section full. ...");
... build, save, return
```
`SectionsService.update()` had capacity check #3 (`vO.getCapacity() < enrolledCount`).

## After
```java
Sections section = enrollmentPolicy.lockSection(sectionId);                 // + row lock (concurrency)
enrollmentPolicy.requireNotEnrolledInCourse(studentId, section.getCourseId());
Enrollments enrollment = enrollmentsRepository.findByStudentIdAndSectionId(studentId, sectionId)
        .orElseGet(() -> Enrollments.builder().studentId(studentId).sectionId(sectionId).build());
if (EnrollmentStatus.ENROLLED.equals(enrollment.getStatus())) throw ...;
enrollmentPolicy.requireFreeSeat(section);                                   // the only capacity rule
enrollment.setStatus(EnrollmentStatus.ENROLLED);
enrollment = enrollmentsRepository.save(enrollment);
waitlistService.releaseEntriesAfterDirectEnrollment(studentId, section.getCourseId());   // M5 feature hook
return enrollment.getId();
```
`EnrollmentPolicy` (new, one responsibility: "may this seat change happen?") is now used by `EnrollmentsService`,
`WaitlistService` (join and promotion eligibility) and `SectionsService` (capacity edits).

## Measured effect
| Metric | Before (9e1d1cd) | After (M5) |
| --- | --- | --- |
| `enroll()` length | 45 lines | 18 lines |
| `if` branches in `enroll()` | 6 | 1 |
| Inline capacity checks | 3 copies | 0 (one rule in `EnrollmentPolicy`) |
| `"ENROLLED"` / `"DROPPED"` string literals | 14 | 2 (the constant definitions) |
| Places that must change for a new enrollment rule (e.g. prerequisites) | enroll + re-enroll branch + every future caller | `EnrollmentPolicy` only |
| Characterization tests | 8/8 | 8/8 |

## Deliberate, documented behaviour additions (not part of the refactoring)
- Section row lock on seat-changing operations (fixes a possible race when two students take the last seat).
- `drop()` now triggers waiting-list promotion (MR-07).
- Role denial returns 403 instead of 400 (BUG-04).

The changed-module diagram is in `diagrams/changed-modules.svg` / `.png`.

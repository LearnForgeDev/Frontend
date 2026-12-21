# Homework

The shared header shows the assignment title and a labeled back control. A course entry returns to the originating course step.
Accessible names and titles retain the assignment, roster and course return
destinations, including the originating course item query parameters.

## Status and scope

School routes under `homework` connect a catalogue, teacher authoring, student
attempts and teacher review. Durable definitions, versions, authorization, attempts
and feedback belong to the backend. The workflow requires the companion versioned
homework contract; the frontend does not emulate missing backend capabilities.

## Catalogue

The school catalogue links each assignment to its detail page and shows its
question count, maximum points and deadline when supplied. School teaching access
controls creation. An assignment's manage permission controls its publication label.

The list opens in deadline order. Cards and the calendar share its search and
filters. List and cards can also sort by title, newest creation or, for teachers,
number of waiting submissions. The calendar groups work by local day and always
uses chronological order. Changing the month moves the date picker. Selecting a
marked day narrows the agenda and result count until filters reset, the day
is cleared, the view or month changes or that day has no matches. Missing and unreadable deadlines remain in separate groups at the
end. Illustrations are decorative, chosen locally from the title with a notebook
fallback. They do not define a subject or change the assignment.

Search matches the title or description without regard to case or surrounding
whitespace. The publication filter appears when the catalogue includes assignments
the user can manage. All assignments remain available under the default option.
Choosing a publication state shows only manageable assignments in that state.
Teachers can combine search and publication status with a group from the current
school. A group matches manageable assignments that explicitly name that group
in their audience. School-wide and individually assigned work remain in the
unfiltered catalogue. Group names refresh when the teacher returns to the tab.
They load separately from assignments, so a failed group request offers its own
retry. All filters reset when the school or account changes.

The catalogue distinguishes initial loading, a successful empty list and filters
with no matches. A failed refresh shows retry and retains the last loaded list in
the current account and school. Teachers open an assignment to review its
submissions or open the shared **На проверку** queue.

## Assignment details

The summary shows the current version, the deadline in local time, question count,
total points, passing score and attempt limit. A missing deadline or attempt limit
is explicit. Only managers see the publication state, editing and confirmed deletion.
Students can start or resume their own work subject to the existing publication rules.

The list counts attempts, including drafts, so one student can appear more than once.
Each row keeps the version that student used, its status and any score. A dash means
there is no score yet. Zero is a recorded score. Opening a row keeps the course
context. A failed read offers a refresh of both the definition and the attempts.

## Review queue

Teachers and owners see submitted and in-review work for the active school, oldest
submission first. The backend checks the same school permission as the review page.
The catalogue reads this same queue only with teaching access. Counts refer to
waiting submissions, independent of publication. A failed refresh offers its own
retry and leaves the catalogue usable. The header opens the school queue. An
assignment count opens the queue filtered by its public ID, with a way back to
all work. The review back action preserves that filter.

The queue opens in the active school without a share token. Each row opens the
actual attempt, and the review back button returns to the queue.
The queue refreshes on entry, focus and reconnection, and periodically while visible.

Redux scopes the queue to the current account and school. A failed refresh offers
retry and keeps the last results unless the backend returns 401 or 403, which
clears them.

Assignment deadlines remain visible in the catalogue. Deadline reminders are
deferred until the shared notification service can handle them.

## Authoring and audiences

New and existing assignments warn before leaving with unsaved settings, audience
changes or question edits. Opening a question alone is safe. Settings and access
are compared with the last saved values. Reverting them clears their warning.
A failed write keeps the form protected. Successful creation opens the saved
draft directly. Saving one section leaves any other edited section protected.

The same navigation warning applies to pending student answers and private
review edits. Canceling keeps the editor and school in place. Confirming allows
navigation without saving or submitting. Refresh and tab close rely on the
browser's own warning, which browsers may suppress. This adds no persistent
backup for assignment settings, audiences, questions or teacher reviews.

Teachers compose ordered questions with checklist, single choice, short text,
rich-text response or file upload answers. Each question starts with one maximum
point; fractional points and partial credit are supported. New assignments default
to a passing threshold equal to the sum of question points. The editor recomputes
that value while the auto policy is enabled. A teacher can disable it and enter an
explicit threshold, including zero. Existing assignments retain their saved policy;
publication freezes the resulting numeric threshold into the immutable version.
Required questions, deadline and maximum attempts retain the backend rules.

Question prompts and long answers use the shared versioned Lexical format plus a
plain-text fallback. Choice keys and teacher hints are teacher-only backend fields.
The hint icon opens a nonmodal anchored panel with separate teacher and student
inputs. Its arrow follows the icon when the panel shifts or opens above it near a
viewport edge. A student sees only a nonempty student hint. Frontend hiding does not
replace backend projection or resource authorization.

Homework audiences are explicit school students and groups. Empty user/group lists
mean school-wide access. A course audience does not grant access to its referenced
homework or files. Source homework deletion is refused while attempts or course
references exist.
Opening homework from a course retains its stable item ID through attempts and the
return link, so the course can restore the student's original place in the path.
An attempt opened from a course returns directly to that course and item through
its circular back control. Without course context, it returns to the assignment
and preserves the current query parameters.

## Immutable versions and publication

A published definition is immutable. Editing creates or resumes one mutable draft;
publishing fixes its exact version. Only online Draft/Returned attempts with valid
per-tab leases block publication. A tab heartbeats every 15 seconds; leases expire
on the backend after 45 seconds. SignalR invalidates data and REST remains authoritative;
periodic reads and online/focus refresh recover missed notifications.
Assignment-detail invalidation refreshes both the version/publication state and the
student attempt roster, so new submissions and reviews appear without reloading.
The catalogue refreshes on entry, browser focus and reconnection while retaining
unsaved authoring input; an earlier successful read is not permanent freshness.

A queued version prevents new attempts but permits existing attempts to resume.
Teachers can cancel the fixed queue to edit again. Offline drafts keep their
original definition and can resume after a newer version publishes. Attempt screens
explain the pinned version and publication queue without switching the student's
questions or answer identities.

A teacher can arm a selected online blocker's 60-second forced finish. The server
owns the immutable deadline; disconnecting or canceling publication does not stop
it. The first server-time sample accounts for real client clock skew. Later samples
advance a monotonic clock and cannot rewind it, even when a newer DTO was delayed
in transit. A separate deadline timer freezes text
controls between display ticks, and input handlers recheck the current deadline.
At the deadline, writes and upload
completion stop, and the backend submits persisted work once with missing answers
worth zero. A local unsaved answer must never be presented as submitted.
Teacher attempt rows retain the absolute deadline and countdown after publication
or queue cancellation. The armed deadline is shown only for Draft/Returned attempts,
using that attempt's server-time sample, and disappears after submission or review.

## Attempts and recovery

Starting resumes an editable attempt before creating another; start and submit are
idempotent. Normal submission immediately freezes answer controls before saving and
submitting the final snapshot. Drafts are scoped by
account, school, attempt, immutable version, question and tab. Redux owns current
business records/drafts; local snapshots provide recovery. Logout replaces the
account store. Scope identifiers keep delayed reads from appearing in another school.
Detail and roster reads share a per-attempt server-time check, so a delayed history
response cannot replace a newer pinned attempt, review draft or assessment status.

Autosave serializes writes. A successful older save clears only its exact draft
and advances the revision of newer edits. Revision conflicts preserve local text
and require an explicit server reload. Separate tab snapshots do not overwrite one
another. When several local snapshots differ, the latest is restored and the others
remain available as a plain-text download. Storage failure is shown separately.

## Files, grading and feedback

Question images use the authorized homework upload bucket and attachment endpoint.
The limit is ten images per question, each up to 10 MB. File-answer questions use
their attempt/question-specific presign, transfer and completion operations, with
five files up to 20 MB each. Only completed uploads count as attached work.
Each answer presign includes the actual byte count, question ID and checksum.
Expired or undersized reservations follow the single [file upload retry](files.md)
and retain the same attempt, question and tab. A storage quota refusal leaves
the attempt intact and shows how to free space or request more capacity.

Reviewers can leave a comment on each answer and drag directly on a PNG, JPEG or
WebP answer photo to draw a numbered rectangle. A drag opens that rectangle's
comment field. A tap can select an existing rectangle. Teachers can also focus
the photo and press Enter or Space to add a rectangle, then adjust its coordinates.
Each annotation has a stable UUID and answer-file UUID; backend ownership, MIME,
bounds and nonempty-text checks remain authoritative. Other attachments support
download and ordinary answer comments. Authorized image bytes are loaded through
the homework endpoints; object URLs are canceled/revoked on replacement or unmount.

Teacher review drafts remain private until a final Checked or Returned operation
atomically releases scores, comments and annotations. Draft scores may be empty;
a finished check grades every question within zero and its maximum points.
Submission/review revisions protect against stale reviewers. Released submission
snapshots remain readable when a student revises the current answers.

A course homework item completes only after a Checked passing attempt at its pinned
version's threshold. Historical passes survive later publication. The frontend
never manually completes a homework item.

## Verification and limits

Homework hooks use the signed-in account's active school. Tests set that school
on the account and use the same identity in the user context. The assignment
URL identifies the homework and attempt without a school parameter.

Focused checks cover question/review validation, version/tab recovery, scope
isolation, delayed saves, answer revisions, private reviews and authorized uploads.
Browser scenarios exercise real teacher/student publication, submission, review and
forced finish against the pinned companion backend in CI. The review journey checks
that answer comments and photo-region feedback reach the student after release.

See [application state](application.md), [files](files.md), [courses](courses.md)
and [lesson editing](lessons-editor.md) when changing shared contracts.

# Courses

## Status and scope

The course catalogue and detail use the shared responsive workspace padding.
The article reader keeps its own content spacing. During in-app course navigation,
the workspace shows the Courses heading while the screen loads or the app checks
its shared link. The course title and actions appear when available.

Courses provide a flat ordered path of article, file, scheduled-class and homework
blocks. Teachers select existing resources, customize each block title/description,
reorder or remove blocks, choose completion conditions or make blocks optional and set an availability
window. A resource may appear more than once. The path is strictly linear: a learner
can open a block only after all earlier required blocks are complete. Optional
blocks have no completion condition, do not affect the denominator and never delay
later blocks. Sections and branching are outside this model.

## Catalogue and editor

The catalogue lists course names, descriptions and block counts in one list.
Search matches names and descriptions and reports the number of matching courses.
Assigned learners still see their own confirmed progress.

The course editor opens in the workspace with separate General, Program and Access
views. Switching views keeps the same draft. The Program view shows the ordered
outline next to the selected block's settings on wide screens. On narrow screens,
selecting a block moves focus to its settings below the outline. Move arrows support
keyboard and touch, while desktop drag and drop changes the same block order. The
outline animates reorders when reduced motion is off. Reordering preserves the
identity and earned progress of each occurrence. Cancel and navigation through
the workspace shell ask before discarding an edited draft. Back and Forward restore
the current entry while the same dialog is open. Continuing keeps the draft intact,
and discarding resumes the requested history move. Neither direction can dismiss a
save in progress. Selecting the current school keeps the editor open. Reloading or
closing the document uses the browser's confirmation while the form is dirty or saving.

Teachers and owners can open the schedule creation form or homework editor directly
from the block picker. Article creation is available on supported devices. Each editor
opens in a separate tab scoped to the course’s school. A blocked tab shows a warning
and keeps the search intact. After a scheduled class or series is created, course
editors in the same account and school reread the available options. A notification
during an earlier read queues one more refresh. Teachers can also use «Обновить список»
without losing the draft, search or selection. Returning focus to the course tab
refreshes classes and articles after opening their editor. The homework list
refreshes through the homework hook.

The class picker uses the [schedule overview](scheduling.md#data-and-dependencies).
The server orders classes by occurrence start, earliest first by default.
Switching direction requests only the schedule. The picker shows each local start
date and time separately from the title, and search matches either. Sorting keeps
the search and selected occurrence by its stable ID. A new direction takes effect
only when the server responds successfully. Refreshes keep the confirmed order.
A temporary failure preserves the previous list and offers a retry in the requested
direction. If refreshing all editor options fails, changing the date order stays
disabled until a full retry succeeds. A schedule-only response cannot clear a
warning about other resources. Denied access clears the editor options.
Sorting never moves program blocks.

A call block links one stable occurrence ID. Homework must have
an active published version. The teacher selects the source to add it. Creation and
publication do not save the course or add a block automatically. The file picker excludes
article-content files identified by a linked file ID, an article filename or the
article storage prefix. Those resources are available as articles. A failed
background refresh keeps authorized options visible with a retry action.

## Ownership and access

The backend owns course records, audience, item identity and learner progress. The
public course hook owns supported client operations; Redux owns loaded course
business state. Forms, open dialogs and authorized material preview URLs stay local.
Changing account or school clears the active course scope and rejects late responses.

The backend-provided `canManage` capability governs editing. The frontend does
not infer that capability from course authorship or replace backend authorization. Course audience can be school-wide, selected students or
selected groups. Managers edit the audience in course settings and see individual
completion and approvals in Progress. Saving student selections preserves other
valid user assignments. Removing the last student never implicitly opens the course
to the whole school.

Source lessons, schedule events and homework keep their independent access rules.
Adding a block does not broaden source permissions. Article documents appear as
articles in the course editor. The file picker excludes linked article documents,
objects in lesson storage and legacy `lesson::` filenames. The homework picker lists
accessible assignments with an active published version, including an older active
version while a replacement is queued. Removing a block or deleting a course never
deletes the source resource.

## Program and progress

Every occurrence has its own item UUID. Repeated lesson references retain separate
positions and progress. Lesson links carry that item identity back into the course
reader. Materials load through the authorized course-item file endpoint; image/PDF
previews and downloads use temporary browser URLs that are revoked on replacement
or exit. Scheduled-class blocks open the existing schedule event by its public UUID.
Homework blocks open the shared homework workflow with course/item return context.
Returning from homework keeps the originating item UUID in the URL. Once the
program loads, that occurrence receives focus and scrolls into view. Progress
refreshes do not repeat the jump; absent or removed item IDs leave focus alone.

Availability starts inclusively and ends exclusively, in UTC. Forms display local
browser time. Managers may inspect dated content; learner actions are disabled
outside the window and the backend remains responsible for authorization.

New steps default to file opening, one minute of reading, the scheduled call end
or homework approval. Teachers can change these conditions before saving.

Teachers choose each block's completion condition. Files complete after a successful
authorized opening. Lessons complete after the configured accumulated time with the
lesson open in a tab, including background-tab time. Teachers enter whole minutes;
the API stores seconds. Leaving the reader stops counting, and reopening resumes
from persisted time. There is no activity or visibility detection. If another tab or a reset invalidates
the current time session, reporting opens a new session automatically. The server
keeps accumulated time unless the teacher resets it.

Homework can complete after submission or after approval. Approval keeps the existing
rule: a Checked attempt meeting that attempt version's passing score. Historical
passes survive later publication. Calls use Jitsi through the existing scheduled
event. A call can complete at its scheduled end, at a teacher-selected timestamp,
or after manual teacher confirmation for that learner. Manual confirmation and
reset controls live in the teacher's progress view. Learners cannot manually check
automatic or teacher-approved blocks complete.

The backend owns unlock decisions, automatic completion, accumulated time and
teacher approvals. Course navigation checks the latest access before opening a
resource; direct course lesson reads also validate the item. Progress polls while
the course is open so time-based call completion appears without a reload.

Course resource labels use «Статьи» and «Файлы»; identifiers and source APIs retain
their existing names. Course cards and headers omit student counts. Enrollment and progress management
remain available. The shared header returns a reader to the course and a course viewer to the catalogue.

Unknown or malformed item types remain visible and retain their original payload
when other parts of the course change. They are not converted into lesson blocks.

## Saving and failures

Closing a changed course form opens a confirmation dialog. Continuing, pressing
Escape or clicking the confirmation backdrop keeps the draft open. Discarding closes
the editor, and an unchanged form closes immediately. Closing is disabled while saving.

Saves span metadata, item and audience operations. New courses stay restricted to
the author until their program is saved. Existing audience reductions happen before
program edits; additions happen only after success. Partial failures retain form
input and known created course/item identities for retry. An uncertain creation
response blocks retry until the user reloads, preventing automatic duplication.
Its recovery notice remains visible when the user edits other form fields.
Unexpected concurrently added/deleted program items require reopening the editor.

When an existing block's content, source or completion settings change, saving asks
the teacher whether to keep or reset earned completion for changed blocks. Continuing
to edit cancels that save. The chosen policy travels with each update; a reset clears
that block's stored completion and time. The reset policy applies only to changed blocks. Unchanged blocks keep their
progress even when the teacher resets other edited blocks in the same save. Retrying
a partial save does not reset a block already saved, including normalized titles
and equivalent timestamp formats returned by the backend.

Read failures differ from empty results. Temporary refresh failures may retain
previously authorized data with a warning. A source lesson or its content file returning
403/404 clears that block's cached document and shows a retryable error. It preserves
the authorized course and progress, so automatic course refresh does not repeatedly
reload the denied source. A later visit or explicit retry checks source access again.
Course-endpoint denial, including the activity check before reading an article,
or an expired session removes protected course, roster,
progress and lesson state and advances an access epoch. Reads started before
that denial and writes/material downloads carrying an older epoch cannot restore
protected data, report success or navigate. Pending writes still settle before their
operation locks clear. A fresh authorized read can restore access normally.
After course access denial, the reader waits for explicit retry, focus or another
visit before reloading the course. Clearing denied state does not trigger a reread.
Failed progress writes do not appear persisted.
Refreshing or returning to the course rereads backend progress after homework review.

## Verification

Focused tests cover mixed reference mapping, duplicate identities, safe multi-stage
saves, uncertainty, audience preservation, scoped Redux reads and editor recovery.
Component tests exercise mixed program actions, block authoring controls and
call selection across server ordering changes. The browser check uses two
same-title classes to verify the API request and selection by occurrence ID.
Focused progression checks cover locked actions, completion-rule authoring,
keep/reset confirmation and tab-time accumulation. Browser scenarios cover real
teacher/student mixed paths, persisted independent
progress, source preservation and warmed-access revocation. They require the
companion backend revision and run in CI; adding them is not a claim of execution.
See [course acceptance scenarios](../e2e/courses.md) and [testing policy](../guides/testing.md).

Related modules: [lessons](lessons-editor.md), [students](students-invitations.md),
[files](files.md), [scheduling](scheduling.md) and [homework](homework.md).

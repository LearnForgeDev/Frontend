# Students and invitations

## Status and scope

Implemented at `students` inside a school: student listing, links to direct chat and
invitation creation/listing/editing/rotation/revocation and group management.
The route requires teaching capability.

## Behavior and rules

The roster displays names, contact information and group labels from backend data. On phones, groups sit below the student’s name and email so the message button stays visible.
Opening chat uses the student's public ID; an unresolved ID disables the action.
Loading, empty roster and failed loading are distinct states. If group loading fails, the roster remains available and offers a retry beside its filters.

The roster opens first. The roster and invitations use the shared workspace padding.
Invitations are a separate tab and the shared header opens invite creation.
Name/email search combines with one searchable group filter.
Multiple group selections match any selected group. “Без группы” matches confirmed
empty membership only. Names accompany the group colors in both the picker and
roster. Teachers and owners set school-wide group colors from the managed palette.
Existing groups display a stable default based on their public ID. Edits send
color only when the teacher changes it. Omitting color preserves the value stored
when the backend applies the edit.

Teachers and owners can create and rename school groups and replace their member
lists. The button next to the group filter opens group management. The pencil
beside each group in the filter opens the same editor directly for its name,
color and members. “Без группы” is a filter only. Opening the editor leaves
student search and selected group IDs intact. The roster reflects the saved
membership, so a student can stop matching an active filter.
A student's group label opens a menu to add or remove that student from
individual groups. A roster change sends the group's other members as last read
and leaves the student's other groups alone. The backend accepts active school
members with tenant records. Changes refresh the roster group labels.
When a saved change removes a student from the filtered roster, the menu closes
and focus returns to student search.
Groups use stable IDs, so renaming one preserves
its resource assignments. A create retry uses the original ID and can recover a
confirmed write. Deleting requires an empty group with no linked resources.

An invitation carries a role, expiration and use limit. The creation form locks
these settings and blocks repeat submissions while a request is pending.
Changing any setting clears the link, QR code, copy action and previous error.
The user must create a new invitation to share a link with the new settings.
Previously issued links stay valid until revoked, rotated, expired or exhausted.
A failed request preserves the settings and leaves no previous link to copy.

Generated links point to `/onboarding?invite=...` with an encoded token.
The UI distinguishes revoked, expired, exhausted and active invitations.
Editing an existing invitation requires an integer limit not
below uses already consumed and an expiration within the configured future window.
Rotation replaces the link and revocation invalidates it. Successful writes refresh
the school-scoped invitation list. The creation dialog shows links and QR codes
only for submissions made since it opened. Reopening keeps creation disabled
until an earlier write and refresh finish.
The list offers only the latest replacement for an active invitation
in the current school. Switching schools clears that result. Rotations and
revocations run in order within each school, even across list remounts.

The invitations tab compares role, status, usage, expiry and joined users in a
table. Narrow layouts stack the same fields within each row. Joining history
opens independently and stays available for revoked links. If a link has uses
but no recorded names, the history panel explains that earlier entries are
unavailable. Only unused links show that nobody has joined. Edits open inline for
non-revoked invitations. Cancelling discards the draft, a failed save keeps the
form open with its values, and a confirmed save closes it. Rotation and
revocation require confirmation.

## Data and dependencies

The backend owns invitation validity, role authorization and atomic consumption.
Client-side status is a presentation of known data, not permission to join.
Student and invitation records are school-scoped. Joining updates identity/membership through [onboarding](onboarding.md).
The server also checks student or teacher capacity on confirmation. When the school
has no available seats, the user can ask the owner to increase the relevant quota.

## Failure handling and limitations

Expired links, exhausted limits and disallowed role changes must remain failures.
Confirming revocation discards the matching replacement immediately. A failed
request or stale refresh cannot restore it. If the invitation is still active,
the user can rotate again. The list carries no token version, so it cannot detect
a rotation from another session.
The final available use must not be granted to multiple concurrent requests.
Role-specific invitation rights must be verified on the backend; `canTeach` alone
does not authorize every invitation operation.
Group reads and edit checks attempt the request when the browser reports offline.
If group reads fail, the panel offers retry. Failed writes keep form inputs.
Group writes update the originating school's account-scoped cache. Before an edit
or roster toggle, the browser cancels any older directory refresh and starts a
new read. If the group is missing or its name, displayed color or membership has
changed, the browser skips the write. The editor keeps the draft until closed.
Reopen it to edit the latest group. The roster menu shows the refreshed selection
for an explicit retry.

The backend locks each group during a write. It accepts a replacement name and
member list without checking the version the teacher saw. If two teachers finish
their reads before either saves, both writes can succeed and the second can undo
the first. Preventing this requires an atomic check on the backend.
The backend rejects foreign members and deletion of groups in use. Student
editing and removal remain separate workflows.

[Homework](homework.md) reuses the school roster and existing group read contracts
to choose an assignment audience. Selecting those entries grants homework access;
it does not create a student or group, or grant access to a containing course.

## Verification

Invitation unit tests cover creation settings, pending and failed requests,
copying the current link, return paths and update validation. Browser invitation tests cover
management, rotation/removal, concurrent last-use consumption, expiration and
teacher restrictions. Additional browser journeys cover invitation lifecycle through
the UI and role restrictions. Core checks cover student-management route access.
Roster tests cover direct group editing, filter retention, membership changes,
overlapping directory reads, preservation of an unchanged color, retry and focus
recovery after filtering. The browser test checks group membership after a rename
and a reload.
Invitation link tests cover URL and QR code visibility after reopening, failed
refreshes, overlapping writes and school changes.

## When changing this feature

Recheck [onboarding](onboarding.md), [school capabilities](schools-access.md),
[chat links](chat.md), [course audiences](courses.md) and [event attendees](scheduling.md).

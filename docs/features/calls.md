# Calls

## Admission

[Scheduling](scheduling.md) and [chat](chat.md) open a logical room in the selected
school. A teacher or owner can create an invitation before connecting. The backend
issues a separate media room name and signed credentials for each conference.
Links carry the logical room and an opaque school locator. They never carry the
media credentials. The backend rechecks membership when issuing each token.

A scheduled call can open without a share link. After joining, the call page
adds the link to the address without restarting Jitsi. Each tab keeps one client
for the current admission. A failed link request can be retried during the call.

Students wait outside Jitsi while the backend reports that no teacher is present.
The visible page checks every five seconds until the teacher joins or the student
cancels. Students enter with camera and microphone off. Other access failures offer
retry and close. A failed client load, fatal conference error or join timeout allows
retry with fresh authorization.

The browser confirms a teacher or owner session only after Jitsi reports a join.
It renews presence every 15 seconds and releases it on leave or cleanup. After
45 seconds without renewal a confirmed session expires. The teacher gets a warning
on a failed renewal and can reconnect after expiry. Each tab has its own presence.
The backend rejects new student tokens without a confirmed host, even if an invite
or a previous meeting already populated the room.

Joined students check the conference identifier every 15 seconds. If the last
host leaves or the class moves to a fresh conference, LearnForge disposes of the
old client and requests admission again. Students wait or join the replacement
with devices off. An ended room returns them to Today. A failed status read
shows a warning and retries on the next check.

## Controls

[Call-Manager](https://github.com/LearnForgeDev/Call-Manager) configures the
native Jitsi toolbar, disables the prejoin screen and hides the option to grant
moderator status. Jitsi arranges controls for each screen size and handles
participant management, including mute and removal. Keep `desktop`, `reactions`
and `hangup` available for screen sharing, GIFs and meeting closure.

On supported browsers Jitsi disables the screen-sharing button and shortcut
when the signed `context.features['screen-sharing']` claim is `'false'`. The
backend must send an explicit value on every token because Jitsi allows
sharing when this claim is missing. Teachers, owners and approved students
receive `'true'`. LearnForge passes the JWT through without overriding the
toolbar or starting screen capture.

LearnForge keeps the title, fullscreen and school invitations in the shared
header. School quick chat stays off the call page. Fullscreen keeps actions and
dialogs inside the call.

- Students request screen sharing from the header. New requests, student
  status reads and moderator request lists include the media conference ID
  from the joined URL. The API rejects requests for an earlier conference in
  the same logical room. Teachers and owners
  see pending requests above the video and can approve or reject them. A response
  includes the host session and original request timestamp. Approval requires
  a reconnect for a new signed permission. The student starts sharing explicitly.
  Students can retry rejected requests. A read failure offers retry and never
  grants permission. Fresh conferences start without old approvals.
- Leaving through Jitsi releases only that participant's session. When Jitsi
  offers the moderator an option to end the meeting, LearnForge intercepts
  that action to close admission first. If the backend confirms closure, the
  client asks Jitsi to disconnect everyone. A failed write leaves the meeting
  open so the moderator can try again.

## Invitations

Opening a call invitation starts with no selected recipients. If school membership
changes while the dialog is open, it keeps only selections still on the list.
Select all applies to current recipients without a confirmed send. Closing the
dialog or leaving the conference discards the selection.

A batch stays open until every selected direct message is acknowledged.
A mixed or failed batch marks each result, disables confirmed recipients and
leaves unconfirmed recipients selected for manual retry. A connection cleanup
error after acknowledgment does not undo a successful send. If an acknowledgment
was lost, the message may still have arrived. Check the conversation before
retrying because sending has no server-side deduplication key.

## School settings

The [school owner](schools-access.md) opens Video calls from School settings
and can enable GIFs for all school calls. The default is off. Calls read the policy for the active account and
school and refresh it every 30 seconds. A failed read disables the picker.
Ordinary reactions remain available.

Jitsi's native Reactions menu handles GIF search, selection and delivery.
Configure a public GIPHY web SDK key in the deployment build variable
`NEXT_PUBLIC_GIPHY_SDK_KEY`. It is visible to browsers. The client requests
G-rated results. Without the key, the school can save its preference and sees
an explanation that GIFs are unavailable.

## Verification and limits

The teacher client reports its join to the API. After a lost connection the
API may still issue credentials until the presence lease expires. Call-Manager
also checks each new Jitsi join in Prosody. A student with an earlier token
needs a connected teacher or owner in that exact conference. A disconnected
teacher, focus or recorder cannot open the room. Existing participants and
resumed sessions follow Jitsi's lifecycle. The frontend polls room status to
return students to waiting when the last moderator leaves.
The meeting service must support moderator affiliation, board collaboration,
toolbar click notifications, runtime config changes and conference termination.
Jitsi must allow GIPHY and third-party requests for the native picker. The
school setting governs the embedded client. Independent clients and arbitrary
messages are outside that UI policy.

Use the matching backend migration and [call scenarios](../e2e/schedule-and-calls.md).
Mocked client tests check commands, events, recovery and policy changes. The
browser approval scenario uses two accounts and a simulated Jitsi client to
inspect the signed permission delivered on reconnect. Verify the native toolbar,
media enforcement, audio/video, moderation, reaction delivery and device release
with two users in an approved media environment.

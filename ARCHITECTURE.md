# LearnForge system architecture

LearnForge is a school workspace for teachers, students, and school owners.
One frontend application connects teaching content, scheduling, messages, and
meetings to backend services. The frontend contains both server rendering and
browser interaction. The backend owns durable records and authorization.

## System context

| Component | Responsibility |
| --- | --- |
| Browser application | Forms, navigation, session restoration, local drafts, and interaction with school resources |
| Frontend server | Initial HTML, route redirects and HTTP status, browser assets, and configured backend forwarding |
| Application backend | Accounts, memberships, school resources, accepted writes, provisioning, and meeting access |
| Object storage | Uploaded file bytes, separate from backend metadata and access rules |
| Subscription payments | The backend owns order recovery, provider verification, mock confirmation by a TOTP-authenticated platform administrator and the schedule of paid limits |
| Chat hubs | Realtime message delivery and change notifications |
| Conference service | Conference rooms and media through an embedded browser client |

The frontend is one deployable application with shared infrastructure and product
modules. Pages compose feature interfaces, hooks coordinate operations, and endpoint
modules describe backend contracts. Shared UI and themes support the product modules.

## Product modules

| Module | Responsibility and dependencies |
| --- | --- |
| Identity and school access | Login, restoration, memberships, school selection, onboarding, and the school workspace |
| Students and invitations | School rosters and invitation entry, subject to membership capabilities |
| Lessons | Lesson metadata, rich documents, publication, and local draft recovery |
| Courses | Strict ordered programs, audiences, teacher-configured completion and progress, with references to teaching resources |
| Scheduling | Events, participants, and meeting entry; Today and Profile derive their event summaries from this data |
| Files | Authorized upload, listing, preview, download, and deletion for lessons and attachments |
| Chat | Group and direct conversations, history, drafts, attachments, and call invitations |
| Calls | Backend-authorized entry into the embedded conference service |
| Mock payments | Optional demo catalogue and browser-local receipts |
| Platform administration | School provisioning decisions through a separate administrative session |

The [feature map](docs/features/README.md) describes connected workflows and gaps.
Courses reference files, lessons, scheduled calls and homework. The backend owns
step unlocking and completion. Required predecessors gate later course steps;
optional steps never block progress. Content references retain their independent
permissions and lifecycle. Deleting a course preserves its source resources.

## Rendering and navigation

Next.js renders public login, registration, and error pages as HTML. The entry
routes `/` and `/auth` share the session-check screen with protected routes.
After restoration the browser chooses the app or login, preserving valid return
links. Private school records load only after session confirmation.

The server starts with no browser identity. It neither reads browser storage nor
restores credentials during rendering. Each render has its own query client and
Emotion style cache, so requests share neither account query data nor style state.
The browser's first render matches that initial state before restoration starts.

Product URLs share one catch-all Next.js page. Next.js owns browser history;
React Router matches the nested product routes and layouts. Internal transitions
within that page are shallow and retain client state without fetching server props.
Choosing a different school is an explicit exception: the school-selection hook
persists the confirmed membership and starts full-page navigation, replacing the
running browser application's transient scope.
Full document requests receive the HTTP status for the matched route. Route state,
query parameters, fragments, and relative navigation pass through the routing bridge.
Frontend page responses disable framing and MIME sniffing. The backend and object
storage own the response policy for the resources they serve.

Forms register unsaved changes with the current routing bridge. The bridge asks
once before changing paths or query parameters and tracks the position of each
app history entry so a canceled Back or Forward restores the original entry.
A workspace with a custom discard dialog can defer a history move. The bridge
restores the current entry and supplies a retry for the workspace to run after
discard. Shell actions and successful saves keep their own navigation flow.
Fragment changes alone keep the editor mounted. School selection confirms before
changing scope and releases the guards for the approved transition. Only dirty
forms request the browser's native warning on document unload.

The bridge uses the declarative React Router contract: navigation dispatch returns
`void`; Next.js completion remains owned by the bridge. Tests use the same contract
through `MemoryRouter` or static rendering. The erased navigation overload follows
the [React Router guidance](https://reactrouter.com/api/hooks/useNavigate#return-type-augmentation).
Introducing a data router requires revisiting that contract rather than hiding an
asynchronous navigation result.

Schools owns the account-keyed local storage selection. Each open workspace tab
keeps its confirmed school when another tab updates that preference. Route guards
validate that selection against live memberships before mounting services. Shared
detail addresses carry an opaque resource token. The backend verifies the current
reader's access and returns the owning school before the frontend switches scope.
Capability guards limit teaching screens. Failed membership reads remain distinct from a confirmed empty school list.
The [mock checkout](docs/features/payments.md) and its local access checks are
available only in explicitly enabled demo builds. Normal builds ignore demo
receipts and keep the existing school and backend access rules.
Browser-only editors and external clients load when their owning feature is active.

The authenticated shell keeps navigation, the page header and scrollable content
mounted across workspace routes. Lazy sections load inside the main region.
Authentication remains outside the workspace and school access gates each service.
A service registers its title, back destination and actions through `useHeader`.
It can opt into padding and can hide the temporary section heading, as the course
builder does. Page-specific state and permission checks remain in the service.

Profile and school selection remain accessible from desktop and mobile navigation.
A workspace with an unsaved form can defer navigation initiated by the shell.
The workspace owns confirmation and runs the requested action after discard.

## State ownership

| State | Current owner |
| --- | --- |
| Durable accounts, memberships, and business records | Backend services |
| Browser identity, roles and decoded token expiry | Global auth store |
| Optional [registration email](docs/features/account-security.md) verification | Account security keeps temporary, account-bound progress across the session remount |
| Confirmed active school | School selection hook, backed by account-keyed local storage |
| Session restoration, current credentials, and recovery status | Session query and user context, backed by the persisted browser session |
| Loaded lessons, events, files, and conversations | Query caches observed through feature hooks |
| Courses, program items, audiences, progress and authorized reader content | Account/school-scoped Redux domain state behind public course hooks |
| Homework definitions, pinned attempts, histories, working drafts and review queue | Account/school-scoped Redux domain state behind public homework hooks |
| [Subscription](docs/features/subscriptions.md), usage, quotes and orders | School-scoped RTK Query entries in the account store behind subscription hooks |
| Unsaved lesson documents | Browser storage, scoped by account, school, and lesson |
| Conversation drafts | In-memory chat state scoped to the conversation |
| Mock payment receipts | Demo builds only, browser storage keyed by school and service |
| Forms, open dialogs, focus, and view selection | Local component and hook state |
| Navigation and history | Next.js, with nested route matching through React Router |

The current implementation combines query caches, global state, contexts, and local
persistence. The session restore imports the legacy active-school field into school storage. Session query
scope is replaced when the account changes, and session-aware endpoint caches clear
on identity changes. Local lesson drafts remain associated with their original owner.

## State migration boundary

Courses and homework use Redux behind public feature hooks. Their request-local
provider lives inside the account-keyed session boundary and owns scoped records
and unsaved business drafts. Feature hooks orchestrate typed endpoint
operations and reducer updates. Components receive data and operations; reducers
perform no I/O. The [application state boundary](docs/features/application.md)
describes this migration without duplicating records in query caches.
Other modules retain the legacy owners in the table until explicitly migrated.

## API and authentication

Feature hooks coordinate reads and writes through endpoint modules. Shared HTTP
clients apply the backend origin, cookies, timeouts, error handling, and credential
refresh. Browser requests use a configured backend origin or the frontend's
same-origin forwarding paths. The backend decides whether a write is accepted.

The [account security](docs/features/account-security.md) dialog collects a
first password only after fresh proof. The account-bound action survives
provider navigation. The password stays out of navigation state, shared stores
and browser storage. The methods cache receives the backend's updated list.

The persisted browser session contains access and refresh credentials. Cold-start
restoration confirms saved credentials with the backend after browser mount.
Public forms remain available during pending or failed restoration. Invalid or
rejected credentials lead to a signed-out state; temporary failures retain retry
and account-exit actions.

Protected requests check the decoded JWT expiry, share pending refresh work, and
retry a rejected request once after refresh. Decoding an expiry does not establish
signature validity, membership, or backend permission. Responses associated with a
previous account cannot install that account's identity into a replacement session
or clear the new credentials. The HTTP client rejects late responses and
clears stale in-memory account state. Invitation acceptance uses bearer
authentication and omits cookies to isolate response-side cookie writes. For school
creation it can first pass a successful receipt to the submitting account's
[onboarding](docs/features/onboarding.md) recovery storage.

Logout clears the browser session and active account scope, then opens login through
full-page navigation. Open tabs release the old account's state and live connections
when the shared session is removed or replaced. A stale request cannot clear a
different account's persisted session. Server-side logout and credential storage
still depend on the [authentication contract](docs/features/auth-session.md#logout).
School capabilities derive from memberships, while individual
domains can apply narrower rights. Platform administration uses separate backend
administrative authentication rather than the ordinary user's school role.

Account-level pages must choose school-scoped reads from confirmed memberships.
Shared schedule reads accept an explicit school, including an empty value that
disables fetching; school-route callers use the confirmed selection. Profile event
creation installs the chosen school before reusing the existing scheduling form.

## Lessons, files, and drafts

A lesson combines backend metadata with a stored JSON document. The browser loads
both before mounting its Lexical editor. Editor extensions handle formatting,
media, formulas, and graphs. External graph and media services have availability
separate from document persistence.

Local drafts are recovery snapshots, separate from published lesson content. A draft
retains the source storage key. Publication supplies that expected key, allowing the
backend to reject an overwrite when the source changed. A completed save clears only
the corresponding draft snapshot, preserving newer edits.

File upload separates authorization, byte transfer, and registration. The backend
issues a presigned storage URL, the browser transfers bytes, and backend completion
establishes the usable file record. Metadata and access remain with the backend;
object storage owns the bytes. Previews and downloads obtain authorized content.

## Realtime and meetings

Scheduling signals successful creation through a browser channel scoped to the
account and school. The course editor rereads authorized options through its own
hook. The channel carries no event data and does not change the course draft.

Chat history comes from backend endpoints. SignalR hubs deliver messages and notify
the browser when history needs refreshing. Connections follow the selected school
and conversation. The full chat page and quick chat share a member query scoped
by account and school. Conversation drafts are in memory. Durable account-scoped
offline history is not implemented.

Schedule and chat links carry room references to the calls module. The backend
returns meeting access before the browser creates an embedded conference client.
A room reference or invitation alone does not grant access. Call-Manager configures
the native Jitsi toolbar, moderator menu and prejoin behavior. Jitsi handles media
and GIF delivery. The frontend manages the embedded client's lifecycle, applies
the school GIF policy and coordinates navigation and meeting closure.
Teacher join and leave events update backend presence. New student credentials
require an active teacher or owner. Call-Manager checks for a connected moderator
in the same room on each new student join. The backend signs screen-sharing permission
into each token and stores the school GIF policy. Only owners can change it. See
[calls](docs/features/calls.md) for session expiry and media-service limits.

## Deployment boundaries

The deployable artifact contains a Next.js server, browser assets, and public files.
A static file host alone cannot provide the server-rendered application. The server is
configured for a process manager behind a reverse proxy. Backend, object
storage, chat transport, and conference services remain external to that artifact.

Configured backend rewrites are fixed at build time. They forward API, administrative,
and realtime traffic to the selected backend; changing that target requires a new
artifact. Browser-visible configuration contains public service addresses, while
server deployment settings identify the frontend process and proxy upstream.

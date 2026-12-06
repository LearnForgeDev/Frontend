# Business feature map

Use this map to find the owner of a business rule before changing code. Status
describes connected frontend behavior, not feature completeness or a passing test run.
School routes below start at `/app`. The workspace restores the signed-in account’s selected school.

| Feature | Scope and route | Status |
| --- | --- | --- |
| [Authentication and session](auth-session.md) | Login, registration, restore, logout; `/auth/*` | Implemented |
| [Account security](account-security.md) | Provider sign-in, verified email and enrolled methods; `/auth/*`, `/app/profile` | Requires backend configuration |
| [Schools and access](schools-access.md) | Membership, school switching, navigation, guards; `/app`, `/app/schools` | Implemented |
| [Subscriptions](subscriptions.md) | Owner settings, school quota usage, server quotes and checkout at `/app/subscription` | Checkout requires payment configuration |
| [Portable school links](school-links.md) | Authorized resource links across schools | Implemented |
| [Onboarding](onboarding.md) | Request a school, wait for provisioning, join by invitation; `/onboarding/*` | Implemented |
| [Students and invitations](students-invitations.md) | Student roster, groups and invitation lifecycle; `students` | Implemented |
| [Lessons and editor](lessons-editor.md) | Lesson catalogue, rich document, publishing and drafts; `lessons/*` | Implemented; mobile editing restricted |
| [Courses](courses.md) | Programs, audience, lesson access and progress; `courses/*` | Partial; architecture discussion deferred |
| [Scheduling](scheduling.md) | Events, attendees, calendar and meeting entry; `schedule` | Implemented |
| [Mock payments](payments.md) | School service catalogue, test checkout and access gates; `payments` | Opt-in demo builds only |
| [Today](today.md) | Current-day summary and shortcuts; `today` | Implemented |
| [Files and materials](files.md) | Upload, listing, download, preview and delete; `files` | Implemented; preview formats limited |
| [Chat](chat.md) | Branch/direct messages, attachments and call invitations; `chats` | Connected; local-first retention/update UX required |
| [Calls](calls.md) | Teacher-first admission, media controls, moderation and reactions; `calls` | Connected to the meeting service |
| [School settings](schools-access.md) | School-wide call GIF policy for owners; `settings` | Implemented |
| [Profile](profile.md) | Identity, school roles, upcoming event, security and logout; `/app/profile` | Implemented |
| [Platform administration](platform-administration.md) | Provisioning and separate admin login on the backend; frontend page removed | Backend-owned |
| [Homework](homework.md) | Versioned authoring, attempts, handwritten review; `homework/*` | Connected; companion backend contract required |

## Shared foundations

- [Architecture](../../ARCHITECTURE.md): dependency boundaries and state ownership.
- [Application state](application.md): account-scoped Redux migration and recovery ownership.
- [React component guide](../guides/react-components.md): how to implement UI.
- [Testing](../guides/testing.md): configured checks and limitations.
- [AGENTS.md](../../AGENTS.md): knowledge handoff and working rules.
- [Naming](../guides/naming.md): discover implementation by convention.
- [Feature template](../templates/feature.md): add a new business capability.

## Boundaries of the current product

The route configuration defines which screens are connected.
The old school overview/layout and old admin dashboard files are not
independent current routes. A service registry entry does not expose a route.

Standalone whiteboard collaboration, standalone quizzes and marketplace workflows
are not connected. In-call whiteboard access depends on Jitsi. Whiteboard archival
has no connected frontend workflow.

The [E2E catalogue](../e2e/README.md) is an acceptance-scenario reference; use its
[coverage map](../e2e/coverage.md) to distinguish executable tests from desired checks.

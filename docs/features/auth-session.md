# Authentication and current user

The account-keyed session boundary also replaces the [application domain store](application.md).
Homework entities and offline snapshots remain scoped to their original account
and school; replacing the session must not install an old request's data in the new store.

## Status and scope

Login, registration, restoration and logout are connected. The required architecture
below is not fully implemented yet. Normal authentication is separate from
[platform administration](platform-administration.md). See [account security](account-security.md)
for provider sign-in, email codes, and changes to enrolled methods. A guest
sign-in result cannot replace a different account installed while it was pending.

## Required public contract

The auth slice holds only information about the current authenticated user. Selected
school, memberships and other feature data belong to their own domains. Credentials
must be managed through the auth boundary without exposing them to UI consumers.

The public auth hook exposes the current user and supported operations, including
login, registration, session restoration, user updates where supported, and logout.
Components must not access a store, endpoint, provider context or browser identity
record directly. Operations call typed endpoints and update the single Redux state.
Use [naming conventions](../guides/naming.md) to discover that boundary.

Auth identity roles use the backend's public school GUID as a string `schoolId`;
`userId` remains numeric and the role is a supported numeric enum value. Login,
refresh and session restoration validate this shape and preserve nonempty role lists.
The current-user store derives its role type from that identity contract. Numeric or
malformed school IDs are rejected rather than treated as legacy alternatives.

## Session restoration and JWT expiry

1. Read the persisted credentials through the auth operation layer.
2. Decode the JWT payload and require a finite numeric `exp` claim.
3. Accept its lifetime only when `exp * 1000 > Date.now()`. Equality means expired;
   do not trust a separately stored expiry value instead of decoding the token.
4. Refresh an expired token before using it. Normalize/check the refreshed identity
   and expiry before making it the current user.
5. Treat missing/malformed credentials and rejected authentication as signed out.
   Retain a useful retry path for temporary network failures.

The server renders a session check at `/` and `/auth`. Only the browser can read the
saved session in local storage. Once restoration finishes, the router replaces the
entry URL with the validated internal `returnTo` or `/app` for a confirmed session.
Guests and users with rejected credentials reach login with the query and fragment
intact. With JavaScript disabled, the entry page forwards to login with the query.

Entry and protected routes offer an immediate way to discard a slow restore and
sign in with another account. Switching accounts at entry preserves a valid return
destination. Temporary failures keep the saved credentials and offer retry.
Direct login and registration remain available during restoration or failure.
The server never reads browser credentials or starts authentication.

Login and registration redirect an already confirmed user only while the current
JWT has a valid decoded lifetime. Auth records that expiry in memory when installing
credentials, updates it on token rotation and clears it on logout. The redirect hook
reads this metadata without consulting browser storage or requesting the backend.
Visiting login after expiry opens the form even offline or with cached private data;
that visit alone does not discard a potentially usable refresh token. The separately
persisted `exp` field does not decide whether the form is accessible.

Decoding does not verify a JWT signature, revocation or membership. A locally
unexpired token is not permission to bypass backend authorization. Protected UI
must not briefly expose unconfirmed account data during startup.

Login and registration validate input, preserve a valid in-app return path through
switching forms and reject external return URLs. Query/hash matter for invitations
and meeting links.
Both forms submit named native input values, including autofill or input entered
before hydration attaches change listeners. Submission first reconciles those values
with form state, then validates and sends them. Validation and request failures keep
the entered values available for correction and retry; public forms do not wait for
a hydration gate to accept input.
Both native forms use POST so named credentials are not appended to the URL if
submission happens before JavaScript handles the event.
Each login or registration submission sends a separate request. If someone
leaves the form and submits it again while the first request is pending, the new
submission can only use its own response for sign-in and email verification.

When email enrollment is available, registration offers a separate optional
email field. The username remains the public name. Registration sends only
the username and password fields to the account creation endpoint. The optional
address goes to [account security](account-security.md) after the session is
installed. Verification, skipping and delivery failure all preserve the validated
return destination. The account already exists at that point. A user who skips
verification can sign in with their username and password and add email in
Profile. If another tab changed accounts while password sign-in or registration
was pending, the client discards the late result and skips email enrollment.
This protects the in-memory session and browser storage. The browser may
already have applied a session cookie from the server response.

A refresh for the same account preserves the school already selected in that tab.
The saved account preference is read when a session first opens. A protected
request in a stale tab clears its in-memory identity and account caches.
Credentials installed by another account in a different tab remain intact.
A [school request](onboarding.md) may preserve its confirmed receipt under the
original account even when the response is rejected for the current session.

## Passwords and browser saving

Registration requires at least 12 Unicode code points, including a Unicode letter and
a Unicode decimal digit. The frontend checks before sending; the backend owns
enforcement for all clients. Registration lists the three requirements below the
password field and updates the character count and each requirement as the user
types. The checklist and validation use the same policy. A rejected password keeps
the entered values and directs the user to the checklist. While both fields have
text, the confirmation field shows whether the passwords match exactly. Editing
either value updates the result, and clearing either hides it. A mismatch blocks
submission and appears only under the confirmation field. Passwords are not trimmed
or transformed. Login accepts existing passwords without applying the new-account policy.

After hydration, Enter in the username field focuses the password field without
validation or an API request, even if a password is already filled or visible.
Enter during input composition does not move focus or start authentication.
The login button and Enter in the password field capture the current native form
values and start the API request without dispatching native submission. An explicit
form-submit event uses the same value capture and validation.
Username/current-password autocomplete remains available, and failed or pending
requests retain the same visible fields and input. Only a confirmed, normalized
authentication response requests password saving through the browser Credential
Management API. Unsupported or rejected browser storage never blocks authentication.
Browser and extension save prompts remain controlled by their own heuristics; this
flow avoids sending an unverified native submission signal, but native prompt behavior
still needs a manual check in the affected browser.

Login and registration each send their own POST without sharing cached responses.
Only one form submission can be pending in the browser's current account scope,
including while switching forms. Switching forms keeps the pending result active.
Successful registration with an email returns to the verification screen.
A response is ignored if the stored account owner
changes during the submission. Only an accepted response offers the browser the
submitted credentials for password saving.

## MCP sign-in and consent

The backend owns `/api/oauth/authorize`, validates the OAuth request and provides
the POST form, hidden request parameters and antiforgery token. A standalone
React entry shares the web login layout, theme, heading and fields without
starting the app router, restoring browser credentials or changing the web session.
JavaScript is required for this consent screen. If the bundle cannot load, restart
the connection from the requesting application after restoring access.

The server recognizes an existing website JWT cookie but still requires consent.
Signing in for MCP alone does not create or replace a website session.
Otherwise the form asks for credentials. On failure it shows the backend error
and restores the username, never the password. Enter in a credential field moves
focus rather than approving the request. The screen identifies the client and
discloses read access, explains continued access when requested, and offers write
access only when requested and explicitly checked. Denial skips field validation.
The browser posts the decision directly to the authorization endpoint. OpenIddict
and the backend own granted scopes, PKCE, redirects and token issuance.

## Logout

Logout clears persisted identity/credentials and account-scoped business state,
prevents in-flight work from restoring that identity, and then performs full-page
navigation to login. Replacing a route inside the running app does not meet the
full-page reload requirement.

The shared logout operation now performs this full-page navigation. Onboarding and
waiting screens offer it directly. Cleanup removes session credentials and replaces
account query scope; account-scoped lesson drafts remain available to their owner.
Discarding a pending restore cancels its observer and rejects its late identity.
The root rendering-error screen also offers logout/login alongside full-page retry,
so a failed section import does not remove the session escape. If restoration has
not finished, this action discards only the snapshot present when rendering failed.

Other open tabs drop their mounted account state and close its live connections
when they observe logout or that another account owns the stored session. When a
new owner is present, normal restoration must confirm it before showing its data.
An old tab's session cleanup preserves the replacement account's saved session.
Refreshing the same account in another tab keeps its open workspace.

Production browser diagnostics ignore the URL debug flag. The current backend
contract still sends reusable credentials in JSON, which the browser persists to
restore a session. Production logout currently ends the frontend session only.
Server-side logout and removal of JavaScript-readable credentials require a
release endpoint that clears the authentication cookie and revokes refresh grants,
plus a cookie-only refresh contract.

Authentication responses can update the shared HttpOnly JWT cookie even when the
frontend discards their result. The backend prefers that cookie when authenticating
requests. Overlapping authentication in two tabs can therefore leave the stored
account and the server credential out of sync. The backend session contract needs to
bind protected requests and live connections to the confirmed account. Verify login
and refresh overlap in two browser tabs when that contract changes.

## Existing implementation gap

The existing `UserProvider` runs restoration and exposes user/set/clear and recovery
status through a context. Entry and protected routes handle loading and recovery.
The provider always renders its child routes.
It was already in the application; it is not a newly introduced business feature.
Identity currently also appears in query/global state. A separate account-keyed
local storage entry persists the school selection through a session refresh.
The session record is migrated on restore. Identity ownership still needs consolidation.
That migration needs its own agreed scope under the
[state migration boundary](../../ARCHITECTURE.md#state-migration-boundary).
An unrelated authentication fix must preserve the current state lifecycle rather
than start a partial migration.

Refresh-aware requests now share pending refresh work and retry a rejected request
once after a backend 401. Refresh rate-limit responses have bounded retry handling.
Protected requests decode the JWT's finite numeric expiry instead of trusting stored
`exp`. A rejected refresh, invalid refreshed identity or repeated protected 401 clears
the session only while that request still owns the credentials. Transient failures
retain credentials for retry; ordinary resource 403 does not sign the user out.
The invitation POST uses Fetch with cookies omitted in both directions. The
request uses the current bearer JWT after refresh. A successful response updates
the saved identity only for the submitting account. Other requests continue to
use the existing session cookie and refresh flow. For invitations, a repeated join-school 401 after
successful refresh rejects the invitation operation while retaining the confirmed
session. Its refresh still runs normally and rejected refresh credentials still sign
the user out. The [invitation preview](onboarding.md) returns 404 for unavailable
tokens and retains the normal protected-request 401 behavior.
The frontend discards protected results and invitation responses when their starting
account no longer owns the client session.
Startup confirms an untrusted stored record through refresh, including a legacy
record containing only a refresh token. An already confirmed identity with a valid
decoded JWT may be reused when account query scope changes within the running app.
The remaining context/query/global ownership paths still need the agreed migration.

## Verification

Existing tests cover malformed stored sessions, startup rejection, refresh races,
account cache isolation, offline form failures and authentication return paths.
Focused unit checks cover public rendering during restore, immediate escape, retry,
late restore rejection, full-page logout and definitive refresh invalidation.
Browser checks also exercise expired local credentials, backend 401 recovery and
late responses after logout. Full browser verification belongs in CI.
Required coverage must additionally establish decoded JWT expiry boundaries,
current-user-only auth ownership, hook-only access and full-page logout with complete
account cleanup. See [auth acceptance scenarios](../e2e/auth-and-session.md).

## Related features

Recheck [school access](schools-access.md), [onboarding](onboarding.md) and stale
responses when changing session behavior. Do not allow an old session to reappear
once logout or another account has taken ownership.

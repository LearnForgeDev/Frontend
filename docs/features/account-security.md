# Account security

LearnForge accepts a username and password, a linked Yandex ID or VK ID, and a
one-time code sent to a verified email on an existing account. A first-time
provider user chooses a LearnForge username and explicitly creates an account.
That account starts without a password. Existing users connect providers from
their signed-in profile. Providers are matched by the backend's stable provider
identifier. A provider email cannot link or recover a LearnForge account.

Both login and registration offer code sign-in for existing accounts when
the backend allows it. New password accounts can optionally enroll an email
during [registration](auth-session.md). The browser starts a protected address
change for the newly created account, proves it with the submitted password
and requests the first code. The backend links the address only after successful
verification. The cooldown applies to this first code too.

The registration step survives the session remount in memory. It retains only
the account ID, progress and opaque action and challenge data. It clears on
account change, skip, completion or reload. Skipping stops subsequent setup
requests but cannot recall a message already requested. Failure or reload
leaves the password account usable. Profile offers another verification attempt.

The profile Security section lists linked methods. Users can connect and remove
providers, verify a new email, or remove or replace their verified address. The
backend requires fresh proof using an enrolled method for each change and
preserves the last available sign-in method. The former address still works until the
replacement is verified. Code send acknowledgments on the sign-in form are
uniform. The send cooldown applies to this browser and address. The backend
limits each browser and network before the shared address ceiling. The form
follows its retry hints and allows a new code after the wait if guesses run out.

The backend owns method availability, identity matching, provider credentials,
code delivery, and all credential changes. The frontend shows the methods the
backend makes available, uses the existing session installer, and preserves safe
in-app invitation and meeting return paths. The provider redirects through the
backend to a completion route that also works for signed-in users. The browser
stores only short-lived navigation context, including a tab-scoped flow ID that
cannot complete a different tab's provider callback. Security changes also bind
the authenticated account to the restored browser account. Protected requests
use the normal session refresh path. Codes and provider tokens are excluded.

The server-side provider configuration and mail relay must pass an approved
staging smoke test before enrollment opens. The browser can recover from a
cancelled or expired provider flow by returning to sign-in or the profile. A
failed email confirmation keeps the form available for another attempt. An
exhausted code can be replaced when the resend cooldown ends. Profile callbacks
complete only after the same account has been restored. Separate HttpOnly
cookies bind each start and completion to its flow. Two tabs can start
together in a fresh browser, and a second callback can arrive while the
first tab is still choosing a username.
Guest verification, signup, and OAuth completion requests abort when the user
leaves their view.

Email challenges and guest provider flows remember the account ID present at
the start, or the absence of an account. Email resends keep this original
owner and stop before sending if another tab changes it. Provider flows keep
this ID through the redirect and optional signup. If the stored owner changes,
the frontend stops the old flow and asks the user to start again. It cannot revoke a request
already accepted by the server or prevent a response from setting a cookie.

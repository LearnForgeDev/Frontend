# Account security

LearnForge accepts a username and password, a linked Yandex ID or VK ID, and a
one-time code sent to a verified email on an existing account. A first-time
provider user chooses a LearnForge username and explicitly creates an account.
That account starts without a password. Existing users connect providers from
their signed-in profile. Providers are matched by the backend's stable provider
identifier. A provider email cannot link or recover a LearnForge account.

Login, registration, provider linking and identity confirmation use the same
filled [Yandex ID](https://yandex.ru/dev/id/doc/ru/codes/buttons-design) and
[VK ID OneTap](https://github.com/VKCOM/vkid-web-sdk/blob/master/src/widgets/oneTap/template.ts)
buttons. LearnForge serves the original artwork with the application. No provider
script or network request is needed to display the buttons. The VK mark comes
from `@vkid/sdk` 2.6.12 under the [SDK license](../../public/vkid-license.txt).

Two available choices use short labels in one row when both fit. A single
provider or a narrow layout gets a full-width button. Accessible names include the
visible label and the purpose for signup, linking and confirmation. Unlinking
stays a separate account action. Pending operations disable the provider buttons.
Provider buttons never submit password forms. The email dialog handles Enter
and submission independently. The server-rendered password forms keep their
headings and invitation links when JavaScript is unavailable.
Method availability and the existing authentication proofs still govern access.

Signed-in users can open Profile → Security before joining a school. A user
without a password can add one for their existing LearnForge username. The
backend must support the `setPassword` action. A linked provider or verified
email confirms that action before the form asks for a password and exact
confirmation. Both fields use the [registration rules](auth-session.md#passwords-and-browser-saving)
and stay in the form until submission or dismissal. The provider redirect
carries only the account and action references in the tab's flow state.

The backend binds the write to the account and confirmed action. A successful
response updates the account's methods and keeps linked identities intact.
If no connected method can confirm a change, the profile explains the
interruption and disables new changes until proof is available again.
If another tab has already set a password, the profile refreshes its methods
and reports the conflict. An expired action requires a fresh confirmation.
This flow cannot remove, reset or replace a password.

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

# Account security

LearnForge accepts a username and password, a linked Yandex ID or VK ID, and a
one-time code sent to a verified email on an existing account. A first-time
provider user chooses a LearnForge username and explicitly creates an account.
That account starts without a password. Existing users connect providers from
their signed-in profile. Providers are matched by the backend's stable provider
identifier. A provider email cannot link or recover a LearnForge account.

The profile Security section lists linked methods. Users can connect and remove
providers, verify a new email, or remove or replace their verified address. The
backend requires fresh proof using an enrolled method for each change and
preserves the last available sign-in method. The former address still works until the
replacement is verified. Code send acknowledgments on the sign-in form are
uniform. Resend follows the backend send cooldown and retry hints. Users can
request a new code once the send cooldown allows it when guesses run out.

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
complete only after the same account has been restored. If another tab's
provider callback supersedes the first completion, the first tab can restart.
Guest verification, signup, and OAuth completion requests abort when the user
leaves their view.

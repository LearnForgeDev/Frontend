# Onboarding and school provisioning

## Status and scope

Implemented: `/onboarding`, invitation acceptance and
`/onboarding/waiting/:requestPublicId`. Provisioning decisions belong to the separate
[platform administration](platform-administration.md) workflow.

## Behavior and rules

A user can request a school or follow an invitation. Request creation records the
memberships known before the request and the returned request public ID, then opens
the waiting page. The pointer is associated with the user; another account must not
inherit an earlier user's waiting route. The requesting account must still own
the tab and stored session after the baseline read. If a switch happens after
submission, a confirmed request ID remains recoverable under the original
account. A late response cannot open the waiting page in another session.

The school selection and invitation screens offer account access through
[Profile](profile.md). The waiting screen also offers direct logout, which clears
the current session and opens login with a full-page navigation. Pending or failed
session restoration offers login recovery before protected onboarding content is shown.

Polling continues only for appropriate nonterminal states and stops on errors.
An unavailable request offers a way back. Approval alone does not prove the school
is usable: the waiting flow polls memberships until the approved school is visible,
then clears the matching pointer and redirects to that school's Today page.

The setup form validates a pasted invitation link and opens its confirmation
screen. Existing `/onboarding?invite=...` links open that screen directly after
sign-in. The authenticated preview returns the school's name and ID without
consuming a use. The join request runs only after explicit confirmation.

The join request sends the submitting account's bearer token and omits cookies
so a delayed response cannot replace the browser's authentication cookie.
Joining installs the normalized returned identity only when it belongs to the
submitting account and that account still owns both the tab and stored session.
Logout or replacement during the join or membership refresh prevents a late
school selection or redirect. A valid join refreshes memberships.
It opens the previewed school if the membership is present, or the school list
if membership reads fail or the school is missing. Leaving the confirmation
screen does not cancel an already submitted join. The membership refresh still
runs, and the current page stays in place.

## Data and dependencies

Backend request status and memberships are authoritative. A local pointer is only a
navigation hint. Use returned request IDs rather than inferring one from a school
name. Invitation tokens travel in the onboarding URL and survive authentication.

Selection and request states stay directly below the setup steps with bounded spacing,
including on tall screens. Cards use the base theme radius. The waiting page contains
request status and school access options only; the dinosaur game has been removed.

## Failure handling and limitations

Keep request input on failure, distinguish unavailable requests from transient
failures and avoid uncontrolled polling. An approval/provisioning delay is not a
frontend permission to create membership locally. Never persist invitation or auth
secrets in knowledge docs or screenshots intended for sharing.

An invalid, expired, exhausted or revoked link has no confirmation action. A
temporary preview failure offers retry. The backend rechecks the token at join
time, since validity can change after preview.
When joining returns HTTP 409 with `school_quota_exceeded`, identify the full
student or teacher quota and direct the user to the owner. Keep confirmation
available and preserve the current identity and school.

A rejected, expired or revoked invitation can return 401 even after the account's
refresh succeeds. Keep the authenticated session, show the invitation failure and
allow another link to be submitted. Rejected refresh credentials still end the
session; this invitation exception does not change other protected operations.

## Verification

- Unit checks cover request-pointer ownership and status polling.
- Onboarding browser flow covers a real request, responsive bounds, compact spacing and absence of the removed game.
- Auth/onboarding tests cover pointers, unavailable requests and return paths.
- Invitation tests cover joining and limits.

Additional browser journeys now exercise approval/rejection in an independent
administrative context and confirm provisioned membership for the applicant. See [acceptance scenarios](../e2e/onboarding-and-schools.md).

## When changing this feature

Recheck [auth return paths](auth-session.md), [invitations](students-invitations.md),
[school selection](schools-access.md) and the administrator's request contract.

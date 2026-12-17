# Schools, access and navigation

## Status and scope

Implemented: school selection, `/app` entry, the shared app shell and school route
guards. Roles belong to each membership, not one global role for the whole account.

## Behavior and rules

The school navigation names teaching documents `Статьи` and uploaded resources
`Файлы`. Route identities and capability requirements remain unchanged.

`/app` loads memberships and selects the stored active school if it remains available,
otherwise a teaching membership or the first accessible school. No schools leads to onboarding. A loading/error response
is not treated as an authoritative empty membership list.

Definitively rejected refresh credentials sign the user out and return protected
school routes to login. Failed refresh caused by a temporary service problem retains
retry and logout recovery; it does not confirm new membership or an empty school list.
Public login is outside the session restoration gate, so failed startup cannot trap
the user on the school list.
Client mutations start even when the browser reports offline and settle with the
transport result. They do not wait indefinitely in an offline queue with forms stuck
pending. Unknown accepted-write outcomes still require the owning feature's recovery.

| Membership | Access school | Teach | Manage school |
| --- | --- | --- | --- |
| Student | Yes | No | No |
| Teacher | Yes | Yes | No |
| Owner | Yes | Yes | Yes |

Multiple roles combine capabilities. The school guard checks the selected school
against confirmed memberships. Unknown legacy IDs redirect to the school list.
Only `canManageSchool` exposes school settings in the sidebar and mobile menu
and opens [subscription management](subscriptions.md). Owner access in a different
school grants no access here. The floating chat widget stays off the payment screen
so it cannot cover the payment controls. The chat route remains available.
Returning from checkout never switches the active school. A mismatched
school ID blocks order lookup and shows a dismissible warning.
Failed membership reads provide a retry. The student-management route requires
`canTeach`. Other domain actions may use narrower backend permissions, such as
course-specific `canManage`.

Only [mock payment builds](payments.md) hide unpaid services from navigation and
gate direct links after membership validation. School selection, Today and the
demo catalogue stay available in those builds.

Every workspace page registers its title, optional back action and available page
actions in the shared header. Back returns to the originating resource or section,
including the current course step and the mobile conversation list. The header
updates when the route or permissions change. The workspace fills the space between
the header and the mobile navigation. Services receive edge-to-edge content by
default and can opt into a responsive outer gutter. Forms, cards and editing
surfaces own their internal spacing.
The sidebar and mobile navigation stay mounted while a school page loads in-app.
The Courses section keeps its heading visible while waiting for the page header.

Navigation within `/app` keeps the sidebar, header and main content container
mounted. While a section loads, the header shows its section name when available
and the main content area shows the loading status. Back and action controls
appear when the destination page registers them. The header is hidden when it
has no title. A section waiting for school access keeps the same workspace chrome
around its pending or retry state.

The desktop sidebar shows a `Свернуть меню` label alongside the collapse arrow.
It can collapse to labeled icon actions while keeping navigation and school
switching available. Collapse state lasts while the app shell is mounted;
it is not persisted. Sidebar width and workspace position transition together
when collapsing or expanding and respect reduced-motion preferences. Profile lives
in the sidebar footer and becomes an avatar-only action with an accessible label
and tooltip when collapsed. Navigation scrolls independently of school switching
and footer controls. The whole sidebar can scroll in very short windows.

Mobile keeps its bottom navigation. Its More drawer provides school switching and
profile access, including account pages without memberships. The More control exposes
whether its labelled dialog is open; selecting a destination closes it immediately,
while its exit animation may finish after navigation. Reopening profile from another
page uses a newly opened dialog rather than an action in the exiting one. Accounts without
memberships do not show an empty school switcher and can add a school from
[Profile](profile.md).

Service pages use addresses such as `/app/lessons` and `/app/courses`.
Each account remembers its confirmed school in its own local storage entry. The
first session after upgrade imports the account's previous selection. Account pages
prefer a teaching membership if the remembered school is unavailable.

Selecting the checked school in either switcher closes the menu and keeps the
current route and edits. The school list's explicit `Продолжить работу` action
still opens Today. Both entry points validate membership before a switch.
If a form has unsaved changes, cancellation leaves the URL, active school and
stored preference untouched. Confirmation allows a single switch without a
second prompt. A switch persists the new ID before full-page navigation to Today,
replacing the running application's transient state. When browser storage is
unavailable, the switch takes effect in memory for the current session.
Forged or roleless choices are ignored;
backend authorization remains authoritative after reload. A school change in
another tab is picked up on the next page load. Open tabs keep their current
school and any in-progress work, including during same-account token refresh.

## Data and dependencies

School APIs, cached records and mutations retain the selected school's scope.
A detail address carries a server-issued `share` token for its specific article,
course/step, assignment/attempt, event, direct chat recipient or live call. The backend checks membership
and read access on issue and resolution. A signed-in recipient with access switches
to the originating school, and the address remains usable when copied again.
The resolver rejects a token paired with a different target. Course origins,
navigation state, search and fragments survive canonicalization.
The [homework review queue](homework.md#review-queue)
uses the active school directly and does not request a detail share token.

The existing teaching capability opens [student group management](students-invitations.md).
Group writes require teacher or owner membership in the target school.

Legacy workspace and admin-school links validate their explicit membership before
redirecting to the clean path. Do not add routes
to disconnected old layouts merely because their files remain in the repository.
Platform provisioning is [backend administration](platform-administration.md); the
frontend school endpoint boundary contains only ordinary school operations.

## Failure handling and limitations

Handle revoked membership, stale selected school and failed membership loads explicitly.
Do not fall back to a different school's data when a resource cannot be loaded.

## School call settings

The owner opens Video calls from School settings. Other members who open
`/app/settings` directly return to Today. The selected school’s owner can
allow participants to send GIFs in all [calls](calls.md) at that school. The backend
must authorize writes. A failed read offers retry and keeps editing unavailable.
A failed save refreshes the confirmed value before another change. No browser
preference substitutes for the shared policy. The page links back to the school subscription.

## Verification

Unit checks cover role capabilities. Browser checks cover school roles, section
loading and a foreign school ID. Additional browser journeys now use a real second school to check switching roles,
foreign resource denial and navigation. This is not a guarantee of every isolation path. [Navigation scenarios](../e2e/navigation-and-access.md)
describe additional desired checks.

A component test delays the Files route and checks that the sidebar, header and
main elements survive loading, the sidebar stays collapsed, and actions follow
the active page.

## When changing this feature

Review every affected [module](README.md), especially [session isolation](auth-session.md),
[students](students-invitations.md) and [course access](courses.md).

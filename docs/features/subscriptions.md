# School subscriptions

School settings open at `/app/subscription`. The current school's owner can
read and change the subscription. Other roles cannot open the route or see
the navigation item. The server independently checks school ownership.

## Limits

The backend owns plan definitions, effective limits, usage and expiry. Free
and expired schools use the free limits. An owner can teach without consuming
an additional teacher seat. Show the previous end date for an expired plan
and the current end date for an active plan in the viewer's time zone.
Groups are unlimited and have no control.

The editor starts from active limits or the paid plan's defaults. Prefer
the current catalog entry, otherwise the first available paid plan. Each
lower bound is the larger of the catalog minimum and usage, rounded up
to a catalog step from that minimum. Disk usage includes committed files
plus reserved bytes, using decimal GB. Apply the same rule to dragging,
typing, stepping, initial values and reset. If usage exceeds any maximum
or no plan is available, show current usage and limits alone.

The server checks usage again for the quote, checkout and payment.
Consume each checkout conflict once. Requote the corrected selection and
apply any newer floor returned by that quote. Older checkout errors must
never lower the next minimum. Existing resources keep their normal access rules. Invitations
and file uploads can fail independently of subscription access. See
[invitations](students-invitations.md), [files](files.md) and
[homework](homework.md) for reservation and quota handling.

[Files](files.md) reads current usage and limits for owners without checking
pending orders or initiating checkout. A separate quota-only backend grant
would be needed to display the same figures to teachers.

## Price and payment

Catalog rates explain per-row costs. Only the server quote for the current
selection can enable payment. Amounts use minor currency units. Controls
debounce quote requests, discard stale results and preserve edits on errors.
A zero quote cannot start checkout.

The browser sends the server quote ID and a new UUID on purchase. Retries
of the same selection reuse that UUID. A changed quote returns 409 with
the replacement terms. Show the new amount and require another click before
checkout. The backend enforces one unfinished order per school.

Refresh school state on an uncertain checkout or a competing tab. On reload,
use the pending order ID even without return parameters. A return link must
match the selected school. Ignore a foreign return ID without hiding a local
pending order. Keep the confirmed result visible when refreshing removes
that order from the pending list. Resolve the order and refresh school state when
settlement changes it. Only follow HTTPS confirmation links on yoomoney.ru
in the matching provider mode. A declining or canceled payment leaves the
current plan intact. A payment under review blocks further purchases. Show
the order number for support and never ask the owner to pay again.

Matching terms extend the last paid period. Different limits start after
the prepaid term. Display each scheduled change alongside the current quotas.
The server applies the limits when their period starts and rechecks usage
before capture. The school retains existing data after a downgrade.

## Modes and dependencies

The [companion backend](https://github.com/LearnForgeDev/Backend-General/pull/56)
defaults to unavailable. Plan details, usage and estimates remain visible.
Existing orders can still be checked. Live checkout requires migrations,
an explicit server setting, credentials, the trusted return origin and
notifications. The browser never receives merchant secrets.

Mock orders and YooKassa test-shop orders are labelled «Тестовая оплата».
For a pending mock order, the owner sees that administrator confirmation is
required and can refresh the status. Confirmation is performed by a TOTP-authenticated
administrator in the backend's private `/Admin/Payments` page. The school subscription
is refreshed when the owner checks the order again, including after a page reload.
The status action checks the displayed pending order even if the return URL points
to an older order for the same school.
Hosted test payments still use provider confirmation. Use isolated databases
for both modes. The separate [service demo](payments.md) uses browser storage
and cannot change a school's subscription.

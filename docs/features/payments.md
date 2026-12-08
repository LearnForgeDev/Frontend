# Mock payments

The service catalogue at `/app/payments` lists the paid school workspaces and their
status. School owners can confirm a test payment. The flow collects no payment
details and makes no charge or payment API call.

## Access rules

Each school starts with its services locked. Articles, Courses, Homework,
Schedule and calls, Chats, Files and Students each have a separate receipt.
Schedule includes joining calls and creating call invitations from chat.
The Files service covers the file workspace. Resource previews and attachments
remain part of their owning paid workflow.

The current school must have a confirmed membership before its catalogue or a
paid workspace opens. Direct and shared links open the payment view for the
resolved school when the service is locked. The service mounts after payment.
Existing school roles and backend resource permissions still apply.

Today, Profile, school selection and the catalogue remain available. Paid
sections appear in navigation after purchase. Today and Profile omit locked
service widgets, reads and actions. Quick chat mounts only with the Chats receipt.

## Persistence and failures

The browser stores one demo receipt per school and service. Local members of the
same school can use it in the same browser profile. A purchase survives refresh,
and other open tabs update through browser storage events. Separate school keys
keep purchases independent, and individual receipt writes allow simultaneous
purchases of different services.

Unavailable or invalid storage keeps the service locked. Failed receipt writes
show an error and allow retry. The mock grants no server-side entitlement.
Browser data removal clears the local receipts, and purchases do not sync across
devices or browser profiles.

## Verification

Focused route tests cover access via a shared link, persistence after remount,
service and school isolation, owner-only checkout and retry after a refused
storage write. Existing browser workflows seed paid schools when they are testing
a different feature.

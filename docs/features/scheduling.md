# Scheduling and event participation

## Status and scope

Implemented at `schedule`: calendar/agenda navigation, event creation/update/delete,
attendee selection, event deep links and entry into embedded calls. Teachers and
owners get teaching actions; backend authorization still decides each write.

## Behavior and rules

The schedule fills the available workspace beside the navigation without an outer
page gutter, maximum-width cap or card frame. The shared page header owns the period and desktop view selector. The sticky desktop mini-month sidebar changes the same selected date as the week
grid. Its month arrows browse without changing the displayed period until a date
is chosen. On small screens the date picker opens from the calendar button and all
three views remain reachable. The workspace scrolls below the header and above
mobile navigation. The calendar fills the width beside the mini-month sidebar and
has no separate scrollbar.

Day lists the selected day's events. Events lists the selected week once per event, with one empty state when the week has no events. Week shows
seven timeline columns on desktop and seven dated list groups below the
medium breakpoint, including empty dates. All three controls remain available at
320px and 444px without horizontal clipping.

Desktop Week initially scrolls to 08:00 local time. Users can scroll back to
midnight and open or create events in any of the 24 slots. Changing weeks keeps
the scroll position. Only midnight splits an event across days. Overlapping visible blocks use separate columns. A
narrow block shows the title and start time, with the full interval available in
its accessible name and tooltip. The initial narrow view is Day. Day
navigation advances one date; Week and Events advance seven dates. Today returns to
the current local date and appears only when the displayed day or Monday-to-Sunday
week excludes that date. Its visibility updates at local midnight. Period labels
include the actual day and week boundaries.

Selecting an event in any view opens its details dialog with the description,
attendees, calendar export and meeting controls. Teachers and owners can edit or
request deletion from the dialog. The selection uses the event ID and follows the
current school's event data. Closing the dialog returns to the same calendar view.
Calendar dates use regular weight. Date headings capitalize only the first letter,
keeping Russian month names and year suffixes lowercase.

Creation defaults to the selected date and keeps the form's full time choices. The
Day list replaces its former timeline; desktop Week retains hour-slot creation.
The final hour defaults its end to 23:59 so the one-date form starts with a valid
interval instead of crossing midnight.
The create action uses the selected date. Teachers can also open the create form from Today.

Event forms require a title, date and valid start/end time with start before end.
Local form time is converted to UTC for transport and formatted locally for display.
The form uses one date and cannot directly create a cross-midnight range.
Editing only the title, description or audience keeps the original instants,
including repeated clock hours and meetings that span local midnight.

Teachers and owners can schedule 2–52 lessons, including the first, daily,
weekly, every two weeks or monthly. The editor sends a single creation request
with the frequency, interval and inclusive UTC start of the final lesson. The
backend stores the rule atomically and supplies each occurrence ID and room.
One-off creation omits the rule. Editing or deleting a lesson targets only that
occurrence by its stable ID. A detached lesson retains its ID.

The server repeats the original UTC time. Local time can shift when clocks change.
Monthly series use the original UTC day, clamped to the last day of shorter months.
The count controls the end date and has no billing effect.

A failed request keeps the form editable. No automatic creation retry runs.
If the response was lost, check the calendar before trying again because the
server may already have saved the series. A response confirming only a single
lesson when repeats were requested triggers a warning.

A successful single creation or completed series sends one refresh signal to open
[course editors](courses.md) for the same account and school. Browsers without
cross-tab messaging can still save events and refresh the picker manually.

Attendance is explicit: choose students or choose an event without students. An
empty untouched selection must not silently invite the school. Existing event
attendees remain available while editing even if not present in the simple roster.

Event details URLs include the event ID and a school-verified share token. The calendar
opens details immediately and adds the URL parameters once the link is ready. If link
creation fails, the dialog remains usable and offers a retry. Incoming links check
school access and wait for event loading before reporting an unavailable event.
If the week fails to load or lacks a linked occurrence, the calendar requests its
stable ID directly and opens the returned local date. A missing or cancelled
meeting stays unavailable. A failed request offers retry.
Calendar navigation allows past days and supports returning to Today.

Deletion opens a confirmation dialog. Cancel keeps the event; successful deletion
closes the dialog, while failure leaves retry/cancel available.

Joining navigates to the school's `calls` route with room/title parameters. The call
page obtains authorization separately. Students can open the waiting screen during the join window and enter only after a teacher or owner connects. Starting an event now first moves
the event interval while preserving duration and attendees, then enters the room.

## Data and dependencies

Event records are scoped to the school and use the declared backend contract.
The same event data feeds [Today](today.md) and [Profile](profile.md). Server dates
are authoritative instants; view selection and form input are local UI state.
Room names in a URL are references, not a grant of meeting access.

All three calendar views request the selected week from local Monday midnight
to the next Monday midnight, exclusive. UTC query bounds follow local clock
changes. Cache keys include account, school and range or occurrence ID. Writes
invalidate every range and linked occurrence in that school.

Today, Profile, the dashboard and the course picker request the next 365 days
of repeats from local midnight with `includeAllNonRecurring=true`. This keeps all
one-off and detached lessons available. Later virtual occurrences remain available
by navigating to their week or opening a direct link. A request over the server's
50,000-result limit shows a load error.
The [course picker](courses.md#catalogue-and-editor) can request
`descending=true` to show the latest starts first. The server orders expanded
occurrences by UTC start. Other schedule readers keep the default ascending order.
See the [backend schedule contract](https://github.com/LearnForgeDev/Backend-General/blob/862c0ba91eceb53b67050c58d68b050559e6996d/docs/schedule.md).

The shared schedule reader accepts an explicit school scope for account-level pages;
otherwise it uses the existing route/active-school scope. An explicit empty scope
disables the query. Profile chooses its school from confirmed memberships and sets
that same active scope before opening the existing event form.

## Failure handling and limitations

Do not interpret a failed event query as an empty schedule. Keep forms available
after failed writes and allow explicit retry/cancel. Edit and delete dialogs keep
the event selected when opened, even if the shared link is dismissed or refreshing
the week fails. An uncached week requested offline shows an error with retry.
Preserve attendee choices when changing an event. Server-side participation/time-window rules must be checked
against the backend, not inferred from a frontend join button.

## Verification

- Schedule rules, time/audit boundaries and form/access validation.
- Attendee selection, offline delete and deep-link recovery.
- Browser creation against the schedule API, including a weekly series across a
  clock change, cancellation of its middle occurrence and a future shared link.
- Permissions and mobile navigation.
- Day/week/agenda composition, overlap positioning and period boundaries.
- Browser scenarios cover all seven narrow-week dates, untruncated controls and direct
  event details on desktop and at 320px and 444px.

## When changing this feature

Review [Today clocks](today.md), [calls](calls.md), student IDs and timezone/DST
boundaries. See [schedule/call scenarios](../e2e/schedule-and-calls.md).

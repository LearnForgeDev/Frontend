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
The current form uses one date, so it cannot directly create a cross-midnight range.

When creating a lesson, the teacher or owner can schedule 2–52 occurrences,
including the first, daily, weekly, every two weeks or monthly. Each occurrence
uses the original local times, title, description and attendees with a unique
room. A missing day of the month falls back to the last day of that month.
Later months use the original day again. Only the scheduled dates need valid local times. Editing and deletion apply individually.

The API accepts one event at a time. The editor validates all dates before
sending, then saves them in order in the original account and school. On failure
the open form keeps the confirmed count and room IDs. Continue reads the schedule
first to reconcile a lost response and skips saved rooms. Closing the form leaves
saved events in place and discards the retry state. The API has no atomic batch
or idempotency guarantee for requests still in flight.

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

The shared schedule reader accepts an explicit school scope for account-level pages;
otherwise it uses the existing route/active-school scope. An explicit empty scope
disables the query. Profile chooses its school from confirmed memberships and sets
that same active scope before opening the existing event form.

## Failure handling and limitations

Do not interpret a failed event query as an empty schedule. Keep forms available
after failed writes and allow explicit retry/cancel. Preserve attendee choices when
changing an event. Server-side participation/time-window rules must be checked
against the backend, not inferred from a frontend join button.

## Verification

- Schedule rules, time/audit boundaries and form/access validation.
- Attendee selection, offline delete and deep-link recovery.
- Core browser creation, permissions and mobile navigation.
- Day/week/agenda composition, overlap positioning and period boundaries.
- Browser scenarios cover all seven narrow-week dates, untruncated controls and direct
  event details on desktop and at 320px and 444px.

## When changing this feature

Review [Today clocks](today.md), [calls](calls.md), student IDs and timezone/DST
boundaries. See [schedule/call scenarios](../e2e/schedule-and-calls.md).

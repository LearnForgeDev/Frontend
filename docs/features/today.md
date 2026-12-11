# Today dashboard

## Status and scope

Implemented at `today`: a school-scoped summary of today's events, upcoming event,
recent lessons and role-dependent shortcuts. It composes other modules rather than
owning another copy of their business data.

## Behavior and rules

Article shortcuts and recent-resource headings use `Статьи`, matching the
article catalogue. Scheduled teaching sessions still use `занятия`.

The page combines current memberships, schedule and lessons. Teaching shortcuts
depend on school capabilities. The owner summary requests students only when school
management is available. The loaded count links to the current school's student roster.
The upcoming event's calendar action navigates to the schedule's event link.
Creating a lesson uses the existing lesson-creation flow and opens that editor.
Students see actionable deadline reminders from [homework](homework.md) above the
daily schedule. Each reminder opens its assignment. Retry for reminders is separate
from the schedule and lesson states.

Today includes events overlapping the local day. Events that cross midnight are
handled by interval overlap rather than matching only their start date. An event
that ends at the day boundary is not still part of the new day.
The upcoming/current event and day label must update at event/day boundaries even
when no network response arrives.

The calendar widget previews today's current or next class and occupied intervals.
Selecting the preview opens today's Day view in the full schedule, where users can
switch to Week and select individual events. The preview expands to include early and
late classes. When clocks move back, the two occurrences share the repeated time range
on the grid in chronological order. A block crossing the clock change retains its
duration relative to that range. Join, create and retry remain separate controls.

## Data and dependencies

[Scheduling](scheduling.md), [lessons](lessons-editor.md), [homework](homework.md),
[school access](schools-access.md) and [students](students-invitations.md) own the source data. The dashboard derives
display values and keeps a clock; it must not introduce independent persisted copies.

## Failure handling and limitations

Schedule, lessons and owner-summary loading/error states are independent. A failed
summary query must not hide all other useful data. Do not present a failed student
query's fallback count as confirmed backend data.

## Verification

Scheduling audit tests check midnight,
overlapping events and end-time updates. Core browser tests
check Today section loading. Additional navigation journeys cover role-dependent
summaries, empty schools, event/lesson navigation and isolated schedule failure.

## When changing this feature

Recheck scheduling boundary calculations and capability-dependent fetches/actions.
Reuse domain hooks rather than implementing a second lesson or event write path.

import { expect, it } from 'vitest';
import { buildRecurrence } from './recurrence.utils';

it.each([
  ['daily', 'Day', 1, '2027-01-02'],
  ['weekly', 'Week', 1, '2027-01-14'],
  ['biweekly', 'Week', 2, '2027-01-28'],
  ['monthly', 'Month', 1, '2027-02-28'],
] as const)('maps three %s lessons to one inclusive server rule', (choice, frequency, interval, date) => {
  expect(buildRecurrence('2026-12-31T23:30:00Z', choice, 3)).toEqual({
    isRecurring: true,
    recurrenceFrequency: frequency,
    recurrenceInterval: interval,
    recurrenceEndUtc: date + 'T23:30:00.000Z',
  });
});

it.each([
  ['2028-01-31', 2, '2028-02-29'],
  ['2027-01-31', 3, '2027-03-31'],
  ['2027-01-31', 52, '2031-04-30'],
] as const)('keeps the original UTC day for %s and %i monthly lessons', (date, count, last) => {
  expect(buildRecurrence(date + 'T02:30:00Z', 'monthly', count)?.recurrenceEndUtc).toBe(last + 'T02:30:00.000Z');
});

it.each([1, 2.5, 53, NaN])('rejects invalid counts of %s', count => {
  expect(buildRecurrence('2027-01-01T10:00:00Z', 'daily', count)).toBeNull();
});

it('rejects invalid frequencies and dates outside the server range', () => {
  expect(buildRecurrence('2027-01-01T10:00:00Z', 'unknown', 2)).toBeNull();
  expect(buildRecurrence('9999-12-31T10:00:00Z', 'daily', 2)).toBeNull();
});

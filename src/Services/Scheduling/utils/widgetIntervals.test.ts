import { describe, expect, it, vi } from 'vitest';
import type { ScheduleEvent } from '../Scheduling.type';
import { widgetIntervals } from './widgetIntervals.utils';

function make(id: string, from: Date, to: Date): ScheduleEvent {
  return {
    id, start: from.toISOString(), end: to.toISOString(), title: id, description: null, hostUserPublicId: '', room: '', attendees: [],
  };
}

describe('calendar widget time strips', () => {
  it('clips an overnight class and splits a shared hour at actual event boundaries', () => {
    const day = new Date(2026, 10, 30);
    const first = make('1', new Date(2026, 10, 29, 23), new Date(2026, 10, 30, 10, 30));
    const second = make('2', new Date(2026, 10, 30, 10), new Date(2026, 10, 30, 11));
    const finished = make('3', new Date(2026, 10, 29, 23), day);
    expect(widgetIntervals([second, finished, first], day)).toEqual([
      { start: 0, end: 10, events: [first] }, { start: 10, end: 10.5, events: [first, second] }, { start: 10.5, end: 11, events: [second] },
    ]);
  });

  it('keeps both occurrences of a repeated hour in order and lets a class span the rollback', () => {
    vi.stubEnv('TZ', 'America/New_York');
    try {
      const day = new Date(2026, 10, 1);
      const first = make('first', new Date('2026-11-01T01:00:00-04:00'), new Date('2026-11-01T01:30:00-04:00'));
      const across = make('across', new Date('2026-11-01T01:45:00-04:00'), new Date('2026-11-01T01:15:00-05:00'));
      const second = make('second', new Date('2026-11-01T01:00:00-05:00'), new Date('2026-11-01T01:30:00-05:00'));
      expect(widgetIntervals([first, across, second], day)).toEqual([
        { start: 1, end: 1.25, events: [first] },
        { start: 1.375, end: 1.5, events: [across] },
        { start: 1.5, end: 1.625, events: [across, second] },
        { start: 1.625, end: 1.75, events: [second] },
      ]);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

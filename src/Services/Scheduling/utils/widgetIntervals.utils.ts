import type { ScheduleEvent } from '../Scheduling.type';
import { getAgendaEvents } from './agenda.utils';

const HOUR_MS = 3_600_000;

function clockHour(time: number) {
  const date = new Date(time);
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600 + date.getMilliseconds() / HOUR_MS;
}

function timeAxis(start: number, end: number) {
  const initialOffset = new Date(start).getTimezoneOffset();
  const repeated = (new Date(end - 1).getTimezoneOffset() - initialOffset) * 60_000;
  if (repeated <= 0) {
    return (time: number) => time === end ? 24 : clockHour(time);
  }

  let before = start;
  let after = end - 1;
  while (after - before > 1) {
    const middle = Math.floor((before + after) / 2);
    if (new Date(middle).getTimezoneOffset() === initialOffset) {
      before = middle;
    } else {
      after = middle;
    }
  }

  const firstOccurrence = after - repeated;
  const repeatedHour = clockHour(after);
  return (time: number) => {
    if (time === end) {
      return 24;
    }
    if (time >= firstOccurrence && time < after + repeated) {
      return repeatedHour + (time - firstOccurrence) / (2 * HOUR_MS);
    }
    return clockHour(time);
  };
}

export function widgetIntervals(events: ScheduleEvent[], day: Date) {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime();
  const intervals = getAgendaEvents(events, day).map(event => ({
    event, from: Math.max(start, Date.parse(event.start)), to: Math.min(end, Date.parse(event.end)),
  }));
  const edges = Array.from(new Set(intervals.flatMap(interval => [interval.from, interval.to]))).sort((a, b) => a - b);
  const localHour = timeAxis(start, end);
  return edges.slice(0, -1).flatMap((from, i) => {
    const to = edges[i + 1];
    const active = intervals.filter(item => item.from <= from && item.to > from).map(item => item.event);
    return active.length ? [{ start: localHour(from), end: localHour(to), events: active }] : [];
  });
}

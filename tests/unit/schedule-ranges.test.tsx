import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useScheduleEvents } from '@/Services/Scheduling/hooks/useScheduleEvents/useScheduleEvents';
import { getScheduleOverviewRange } from '@/Services/Scheduling/utils/time.utils';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/Endpoints', () => import('@/Endpoints/schedule'));
vi.mock('@/Endpoints/factory/factory', () => ({
  createQueryFnWithRefresh: () => ({ get }),
}));

const sunday = new Date(2027, 0, 3, 10);
const monday = new Date(2027, 0, 4, 10);
const lesson = {
  id: 'lesson', schoolPublicId: 'school', title: 'Урок', description: null, attendees: [],
  startUtc: monday.toISOString(), endUtc: new Date(2027, 0, 4, 11).toISOString(), room: 'room', hostUserPublicId: 'teacher',
};

function setup(eventId?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const hook = renderHook(({ school, date }) => useScheduleEvents(school, date, eventId), {
    initialProps: { school: 'school', date: sunday },
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  return { ...hook, client };
}

beforeEach(() => {
  get.mockReset().mockResolvedValue({ status: 200, data: [] });
});
afterEach(cleanup);

it('loads 365 days of repeats from local midnight with no cutoff on individual lessons', () => {
  const today = new Date(2028, 1, 29, 17, 15);
  const midnight = new Date(2028, 1, 29);
  expect(getScheduleOverviewRange(today)).toEqual({
    fromUtc: midnight.toISOString(),
    toUtc: new Date(midnight.getTime() + 365 * 86400000).toISOString(),
    includeAllNonRecurring: true,
  });
});

it('loads each local Monday-to-Monday range once per school, including across New Year', async () => {
  const { result, rerender } = setup();
  await waitFor(() => expect(result.current.isLinkReady).toBe(true));
  expect(get).toHaveBeenCalledWith('/api/ApiSchedule/school/events', { params: {
    fromUtc: new Date(2026, 11, 28).toISOString(), toUtc: new Date(2027, 0, 4).toISOString(),
  } });
  rerender({ school: 'school', date: new Date(2026, 11, 31) });
  expect(get).toHaveBeenCalledTimes(1);
  rerender({ school: 'school', date: monday });
  await waitFor(() => expect(result.current.isLinkReady).toBe(true));
  expect(get).toHaveBeenLastCalledWith('/api/ApiSchedule/school/events', { params: {
    fromUtc: new Date(2027, 0, 4).toISOString(), toUtc: new Date(2027, 0, 11).toISOString(),
  } });
  rerender({ school: 'other', date: monday });
  await waitFor(() => expect(result.current.isLinkReady).toBe(true));
  expect(get).toHaveBeenLastCalledWith('/api/ApiSchedule/other/events', expect.anything());
  rerender({ school: '', date: monday });
  expect(get).toHaveBeenCalledTimes(3);
});

it('resolves a missing link by its occurrence ID and uses the destination week without duplicating it', async () => {
  get.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ status: 200, data: lesson })
    .mockResolvedValueOnce({ data: [{ ...lesson, title: 'Новое название' }] });
  const { result, rerender } = setup(lesson.id);
  await waitFor(() => expect(result.current.isLinkReady).toBe(true));
  expect(get).toHaveBeenLastCalledWith('/api/ApiSchedule/school/events/lesson', expect.anything());
  expect(result.current.events).toMatchObject([{ id: lesson.id, start: lesson.startUtc }]);
  rerender({ school: 'school', date: monday });
  await waitFor(() => expect(result.current.events).toMatchObject([{ title: 'Новое название' }]));
  expect(get).toHaveBeenCalledTimes(3);
});

it('uses a listed event without a second request', async () => {
  const listed = { ...lesson, startUtc: sunday.toISOString(), endUtc: new Date(2027, 0, 3, 11).toISOString() };
  get.mockResolvedValueOnce({ data: [listed] });
  const { result } = setup(lesson.id);
  await waitFor(() => expect(result.current.events).toMatchObject([{ id: lesson.id }]));
  expect(get).toHaveBeenCalledTimes(1);
});

it('surfaces offline failures for an uncached week and a direct link', async () => {
  onlineManager.setOnline(false);
  try {
    get.mockRejectedValue(new Error('offline'));
    const { result } = setup(lesson.id);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.isLinkReady).toBe(false);
  } finally {
    onlineManager.setOnline(true);
  }
});

it.each([{ status: 404 }, { status: 200, data: { ...lesson, schoolPublicId: 'other' } },
  { status: 200, data: { ...lesson, id: 'other' } }])('does not open an unavailable or mismatched occurrence %j', async response => {
  get.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce(response);
  const { result } = setup(lesson.id);
  await waitFor(() => expect(result.current.isLinkReady).toBe(true));
  expect(get).toHaveBeenCalledTimes(2);
  expect(result.current.events).toEqual([]);
});

it('retries a failed occurrence lookup and clears its result immediately when switching schools', async () => {
  get.mockResolvedValueOnce({ data: [] }).mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ status: 200, data: lesson }).mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ status: 404 });
  const { result, rerender } = setup(lesson.id);
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.isLinkReady).toBe(false);
  act(() => result.current.refetch());
  await waitFor(() => expect(result.current.events).toMatchObject([{ id: lesson.id }]));
  rerender({ school: 'other', date: sunday });
  expect(result.current.events).toEqual([]);
  await waitFor(() => expect(result.current.isLinkReady).toBe(true));
  expect(get).toHaveBeenLastCalledWith('/api/ApiSchedule/other/events/lesson', expect.anything());
  expect(result.current.events).toEqual([]);
});

it('opens a linked occurrence even when the displayed week exceeds the calendar limit', async () => {
  get.mockRejectedValueOnce(new Error('Too many occurrences')).mockResolvedValueOnce({ status: 200, data: lesson });
  const { result } = setup(lesson.id);
  await waitFor(() => expect(result.current.isLinkReady).toBe(true));
  expect(result.current.events).toMatchObject([{ id: lesson.id, start: lesson.startUtc }]);
  expect(result.current.isError).toBe(true);
});

it('does not resurrect a cancelled occurrence from the original link lookup', async () => {
  get.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ status: 200, data: lesson })
    .mockResolvedValueOnce({ data: [lesson] }).mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ status: 404 });
  const { result, rerender, client } = setup(lesson.id);
  await waitFor(() => expect(result.current.isLinkReady).toBe(true));
  rerender({ school: 'school', date: monday });
  await waitFor(() => expect(result.current.isLinkReady).toBe(true));
  await act(async () => {
    await client.invalidateQueries({ queryKey: ['schedule-events', 'school'] });
  });
  await waitFor(() => expect(result.current.events).toEqual([]));
  await waitFor(() => expect(result.current.isLinkReady).toBe(true));
  expect(get).toHaveBeenLastCalledWith('/api/ApiSchedule/school/events/lesson', expect.anything());
  expect(result.current.events).toEqual([]);
});

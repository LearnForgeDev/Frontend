import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useScheduleMutations } from '@/Services/Scheduling/hooks/useScheduleMutations/useScheduleMutations';
import { openScheduleChannel } from '@/Services/Scheduling/utils/schedule.channel';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useCourseResourceCreation } from './useCourseResourceCreation';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  createEvent: vi.fn().mockResolvedValue({}),
  warning: vi.fn(),
  canTeach: true,
  isPhone: false,
  account: { auth: { user: { userPublicId: 'teacher', activeSchoolPublicId: 'school' } } },
}));
vi.mock('@/Endpoints', () => ({ scheduleEndpoints: { createEvent: mocks.createEvent }, scheduleEventDtoToEvent: vi.fn() }));
vi.mock('@/Assets/device.utils', () => ({ getIsPhoneDevice: () => mocks.isPhone }));
vi.mock('@/Services/AppShell/hooks/useCurrentSchool', () => ({
  useCurrentSchool: () => ({ capabilities: { canTeach: mocks.canTeach }, schoolPublicId: 'school' }),
}));
vi.mock('@/Services/Lessons/hooks/useCreateLessonFlow/useCreateLessonFlow', () => ({
  useCreateLessonFlow: ({ onSuccess }: { onSuccess: (id: string) => void }) => ({
    isCreating: false,
    handleCreateLesson: () => mocks.create(onSuccess),
  }),
}));
vi.mock('@/Storage/useGlobalContext/useGlobalContext', () => ({
  useGlobalContext: Object.assign((selector: (value: typeof mocks.account) => unknown) => selector(mocks.account), {
    getState: () => mocks.account,
  }),
}));
vi.mock('@/Storage/useToastStore', () => ({ useToast: () => ({ warning: mocks.warning }) }));

beforeEach(() => {
  mocks.canTeach = true;
  mocks.isPhone = false;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('keeps the course open while loading the article editor and refreshes the picker on return', async () => {
  const tab = { close: vi.fn(), location: { replace: vi.fn() }, document: { title: '', body: { textContent: '' } }, opener: window };
  const open = vi.fn(() => tab);
  vi.stubGlobal('open', open);
  const refresh = vi.fn();
  mocks.create.mockImplementationOnce(async (success: (id: string) => void) => success('article/42'));
  const { result, unmount } = renderHook(() => useCourseResourceCreation('school', refresh));
  await act(async () => {
    await result.current.onCreateArticle?.();
  });
  expect(open).toHaveBeenCalledWith('about:blank', '_blank');
  expect(tab.opener).toBeNull();
  expect(tab.location.replace).toHaveBeenCalledWith('/app/schools/school/lessons/article%2F42?edit=true');
  expect(tab.close).not.toHaveBeenCalled();
  expect(refresh).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event('focus'));
  expect(refresh).toHaveBeenCalledTimes(2);
  unmount();
  window.dispatchEvent(new Event('focus'));
  expect(refresh).toHaveBeenCalledTimes(2);
});

it('does not create an article if the browser blocks the editor tab', async () => {
  vi.stubGlobal('open', vi.fn(() => null));
  const { result } = renderHook(() => useCourseResourceCreation('school', vi.fn()));
  await act(async () => {
    await result.current.onCreateArticle?.();
  });
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.warning).toHaveBeenCalled();
});

it('prevents a repeated creation while the first is running and closes the unused tab on failure', async () => {
  const tab = { close: vi.fn(), document: { title: '', body: { textContent: '' } }, opener: window };
  const open = vi.fn(() => tab);
  vi.stubGlobal('open', open);
  mocks.create.mockResolvedValueOnce(undefined);
  const { result } = renderHook(() => useCourseResourceCreation('school', vi.fn()));
  await act(async () => {
    await Promise.all([result.current.onCreateArticle?.(), result.current.onCreateArticle?.()]);
  });
  expect(open).toHaveBeenCalledOnce();
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(tab.close).toHaveBeenCalledOnce();
});

it.each([[false, false], [true, true]])('keeps the article shortcut unavailable for the gated roles or devices', (canTeach, isPhone) => {
  mocks.canTeach = canTeach;
  mocks.isPhone = isPhone;
  const { result } = renderHook(() => useCourseResourceCreation('school', vi.fn()));
  expect(result.current.onCreateArticle).toBeUndefined();
});

it('opens school-scoped call and homework forms on teaching devices and refreshes the schedule on return', () => {
  mocks.isPhone = true;
  const tab = { opener: window };
  const open = vi.fn(() => tab);
  vi.stubGlobal('open', open);
  const refresh = vi.fn();
  const { result } = renderHook(() => useCourseResourceCreation('school', refresh));
  expect(result.current.onOpenCreator?.(3)).toBe(true);
  expect(open).toHaveBeenCalledWith('/app/schools/school/homework/new', '_blank');
  expect(tab.opener).toBeNull();
  act(() => {
    expect(result.current.onOpenCreator?.(1)).toBe(true);
  });
  expect(open).toHaveBeenLastCalledWith('/app/schools/school/schedule?create=1', '_blank');
  expect(refresh).not.toHaveBeenCalled();
  window.dispatchEvent(new Event('focus'));
  expect(refresh).toHaveBeenCalledOnce();
});

it('does not expose creation outside the active teacher scope and reports blocked tabs', () => {
  vi.stubGlobal('open', vi.fn(() => null));
  const { result, rerender } = renderHook(school => useCourseResourceCreation(school, vi.fn()), { initialProps: 'other' });
  expect(result.current.onOpenCreator).toBeUndefined();
  mocks.canTeach = false;
  rerender('school');
  expect(result.current.onOpenCreator).toBeUndefined();
  mocks.canTeach = true;
  rerender('school');
  expect(result.current.onOpenCreator?.(1)).toBe(false);
  expect(mocks.warning).toHaveBeenCalledOnce();
});

it('refreshes only the matching course editor after a single event and a completed series without a focus change', async () => {
  const refresh = vi.fn();
  const closed = vi.fn();
  renderHook(() => useCourseResourceCreation('school', refresh));
  renderHook(() => useCourseResourceCreation('school', closed)).unmount();
  for (const [user, school] of [['other', 'school'], ['teacher', 'other']]) {
    const channel = openScheduleChannel(user, school);
    channel?.postMessage(null);
    channel?.close();
  }
  const client = new QueryClient();
  const { result } = renderHook(() => useScheduleMutations(), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  const input = {
    title: 'Физика', description: null, attendeeUserPublicIds: [],
    startUtc: '2027-01-01T10:00:00Z', endUtc: '2027-01-01T11:00:00Z',
  };
  await act(async () => {
    await result.current.createEvent.mutateAsync(input);
  });
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  await act(async () => {
    await result.current.createSeries.mutateAsync({
      events: [input, { ...input, startUtc: '2027-01-08T10:00:00Z', endUtc: '2027-01-08T11:00:00Z' }],
      confirmed: 0, retry: false, onProgress: vi.fn(),
    });
  });
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(2));
  expect(mocks.createEvent).toHaveBeenCalledTimes(3);
  expect(closed).not.toHaveBeenCalled();
});

it('keeps manual refresh available when cross-tab messaging is disabled', () => {
  vi.stubGlobal('BroadcastChannel', undefined);
  const refresh = vi.fn();
  const { result } = renderHook(() => useCourseResourceCreation('school', refresh));
  result.current.onRefreshEvents();
  expect(refresh).toHaveBeenCalledOnce();
});

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useCourseResourceCreation } from './useCourseResourceCreation';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  warning: vi.fn(),
  canTeach: true,
  isPhone: false,
  account: { auth: { user: { userPublicId: 'teacher', activeSchoolPublicId: 'school' } } },
}));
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

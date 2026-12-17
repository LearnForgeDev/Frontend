import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useUnsavedChanges } from '@/Assets/Hooks/useUnsavedChanges';
import { createCourseForm } from '@/Services/Courses/hooks/courseFormReducer';
import { useCourseDismissal } from '@/Services/Courses/hooks/useCourseDismissal';
import NextRouterBridge from './NextRouterBridge';

const router = vi.hoisted(() => {
  const listeners = new Map<string, Set<() => void>>();
  return {
    asPath: '/app/schools/school/today?view=day#now',
    events: {
      on: (name: string, callback: () => void) => {
        const handlers = listeners.get(name) ?? new Set();
        handlers.add(callback);
        listeners.set(name, handlers);
      },
      off: (name: string, callback: () => void) => listeners.get(name)?.delete(callback),
      emit: (name: string) => listeners.get(name)?.forEach(callback => callback()),
    },
    push: vi.fn(),
    replace: vi.fn(),
  };
});

vi.mock('next/router', () => ({ useRouter: () => router }));

function CurrentRoute({ dirty }: { dirty: boolean }) {
  useUnsavedChanges(dirty);
  const location = useLocation();
  const navigate = useNavigate();
  return <>
    <output data-testid="location">{JSON.stringify(location)}</output>
    <button onClick={() => navigate('../schedule?event=one#details', {
      relative: 'path',
      state: { lessonId: 'lesson' },
      preventScrollReset: true,
    })}>schedule</button>
    <button onClick={() => navigate('/auth/register', { replace: true })}>register</button>
    <button onClick={() => navigate(-1)}>back</button>
  </>;
}

function TestApplication({ initialPath = router.asPath, dirty = false }: { initialPath?: string; dirty?: boolean }) {
  return <NextRouterBridge initialPath={initialPath}>
    <Routes><Route path="*" element={<CurrentRoute dirty={dirty} />} /></Routes>
  </NextRouterBridge>;
}

describe('NextRouterBridge', () => {
  afterEach(cleanup);
  beforeEach(() => {
    router.asPath = '/app/schools/school/today?view=day#now';
    window.history.replaceState({ key: 'first', options: { learnForgeState: { from: 'home' } } }, '', router.asPath);
    router.push.mockReset();
    router.replace.mockReset();
  });

  it('keeps the server request URL deterministic before browser hash and history are available', () => {
    const html = renderToString(<TestApplication initialPath="/auth/login?returnTo=%2Fapp" />);
    expect(html).toContain('/auth/login');
    expect(html).toContain('returnTo=%2Fapp');
    expect(html).not.toContain('#now');
    expect(html).not.toContain('home');
  });

  it('uses Next navigation for relative paths, query, fragment, state and scroll options', () => {
    render(<TestApplication />);
    expect(screen.getByTestId('location').textContent).toContain('"from":"home"');
    fireEvent.click(screen.getByRole('button', { name: 'schedule' }));
    expect(router.push).toHaveBeenCalledWith('/app/schools/school/schedule?event=one#details', undefined, {
      learnForgeState: { lessonId: 'lesson' },
      learnForgeIndex: 1,
      scroll: false,
      shallow: true,
    });
    fireEvent.click(screen.getByRole('button', { name: 'register' }));
    expect(router.replace).toHaveBeenCalledWith('/auth/register', undefined, { learnForgeState: undefined, learnForgeIndex: 0, scroll: false, shallow: true });
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole('button', { name: 'back' }));
    expect(go).toHaveBeenCalledWith(-1);
  });

  it('protects push, replace and document unload until the page is clean', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const view = render(<TestApplication dirty />);
    fireEvent.click(screen.getByRole('button', { name: 'schedule' }));
    fireEvent.click(screen.getByRole('button', { name: 'register' }));
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false);
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'register' }));
    expect(router.replace).toHaveBeenCalledOnce();
    expect(confirm).toHaveBeenCalledTimes(3);
    view.rerender(<TestApplication />);
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'schedule' }));
    expect(router.push).toHaveBeenCalledOnce();
    expect(confirm).toHaveBeenCalledTimes(3);
  });

  it.each([0, 3])('restores a canceled traversal from index 2 to %i without a second prompt', destination => {
    const initial = { key: 'current', options: { learnForgeIndex: 2 } };
    window.history.replaceState(initial, '', router.asPath);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => undefined);
    render(<TestApplication dirty />);
    const target = { key: 'other', options: { learnForgeIndex: destination } };
    act(() => {
      window.history.replaceState(target, '', '/app/schedule');
      window.dispatchEvent(new PopStateEvent('popstate', { state: target }));
    });
    expect(go).toHaveBeenCalledWith(2 - destination);
    expect(screen.getByTestId('location').textContent).toContain('"key":"current"');
    act(() => {
      window.history.replaceState(initial, '', router.asPath);
      window.dispatchEvent(new PopStateEvent('popstate', { state: initial }));
    });
    expect(confirm).toHaveBeenCalledOnce();
    confirm.mockReturnValue(true);
    act(() => {
      router.asPath = '/app/schedule';
      window.history.replaceState(target, '', router.asPath);
      window.dispatchEvent(new PopStateEvent('popstate', { state: target }));
    });
    expect(screen.getByTestId('location').textContent).toContain('"key":"other"');
    expect(go).toHaveBeenCalledOnce();
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it.each([-1, 1])('defers a course history move by %i until discard and blocks it while saving', direction => {
    router.asPath = '/app/courses';
    const initial = { key: 'course', options: { learnForgeIndex: 2 } };
    window.history.replaceState(initial, '', router.asPath);
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => undefined);
    const close = vi.fn();
    const form = createCourseForm();
    const { result, rerender, unmount } = renderHook(
      ({ title, saving }) => useCourseDismissal({ ...form, title }, saving, close),
      {
        initialProps: { title: '', saving: false },
        wrapper: ({ children }) => <NextRouterBridge initialPath={router.asPath}>{children}</NextRouterBridge>,
      },
    );
    const traverse = () => {
      const target = { key: 'today', options: { learnForgeIndex: 2 + direction } };
      act(() => {
        window.history.replaceState(target, '', '/app/today');
        window.dispatchEvent(new PopStateEvent('popstate', { state: target }));
      });
    };
    const restore = () => {
      expect(go).toHaveBeenLastCalledWith(-direction);
      act(() => {
        window.history.replaceState(initial, '', router.asPath);
        window.dispatchEvent(new PopStateEvent('popstate', { state: initial }));
      });
    };

    rerender({ title: 'Черновик', saving: false });
    traverse();
    restore();
    expect(result.current.needsConfirmation).toBe(true);
    act(() => result.current.keepEditing());
    expect(result.current.needsConfirmation).toBe(false);
    expect(go).toHaveBeenCalledOnce();
    rerender({ title: 'Черновик', saving: true });
    traverse();
    restore();
    expect(result.current.needsConfirmation).toBe(false);
    expect(close).not.toHaveBeenCalled();

    rerender({ title: 'Черновик', saving: false });
    traverse();
    restore();
    act(() => result.current.discard());
    expect(close).toHaveBeenCalledOnce();
    expect(go).toHaveBeenLastCalledWith(direction);
    expect(go).toHaveBeenCalledTimes(4);
    unmount();
  });

  it('restores the Next history entry state on back, forward and fragment navigation', () => {
    render(<TestApplication />);
    act(() => {
      router.asPath = '/app/schools/school/schedule?event=two#event';
      window.history.replaceState({ key: 'restored', options: { learnForgeState: { lessonId: 'restored' } } }, '', router.asPath);
      window.dispatchEvent(new PopStateEvent('popstate'));
      router.events.emit('routeChangeComplete');
      router.events.emit('hashChangeComplete');
    });
    expect(screen.getByTestId('location').textContent).toContain('"lessonId":"restored"');
    expect(screen.getByTestId('location').textContent).toContain('"search":"?event=two"');
    expect(screen.getByTestId('location').textContent).toContain('"hash":"#event"');
    expect(screen.getByTestId('location').textContent).toContain('"key":"restored"');
  });
});

import type { HomeworkReviewQueueItem } from '@/Endpoints/Homework/homework.type';
import WorkspaceFrame from '@/Services/AppShell/components/WorkspaceFrame/WorkspaceFrame';
import HomeworkReviewQueuePage from '@/Services/Homework/HomeworkReviewQueuePage';
import { useHomeworkReviewQueue } from '@/Services/Homework/hooks/useHomeworkReviewQueue';
import { HOMEWORK_TEST_TIME } from '@/Services/Homework/homework.testUtils';
import { createApplicationStore } from '@/Storage/Application/application.store';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ reviewQueue: vi.fn() }));
vi.mock('@/Endpoints/Homework/homework', () => ({ homeworkEndpoints: mocks }));
vi.mock('@/Services/Schools/hooks/useSchoolId', () => ({ useSchoolId: () => 'school' }));
vi.mock('@/Services/Auth/hooks/useUser', () => ({ useUser: () => ({ user: { userPublicId: 'teacher-1' } }) }));

function renderQueue(path = '/app/homework/review-queue') {
  return render(<Provider store={createApplicationStore()}>
    <MemoryRouter initialEntries={[path]}><WorkspaceFrame><HomeworkReviewQueuePage /></WorkspaceFrame></MemoryRouter>
  </Provider>);
}

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe('Homework review queue', () => {
  const work: HomeworkReviewQueueItem = {
    homeworkPublicId: 'homework-1', homeworkTitle: 'Графики', attemptPublicId: 'attempt-1',
    studentName: 'Анна', submittedAtUtc: HOMEWORK_TEST_TIME, status: 2,
  };

  it('only loads and exposes waiting submissions while teacher access is enabled', async () => {
    const store = createApplicationStore();
    mocks.reviewQueue.mockResolvedValueOnce([work]).mockReturnValueOnce(new Promise(() => {}));
    const { result, rerender } = renderHook((enabled: boolean) => useHomeworkReviewQueue(enabled), {
      initialProps: false,
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });
    await result.current.refresh();
    expect(mocks.reviewQueue).not.toHaveBeenCalled();

    rerender(true);
    await waitFor(() => expect(result.current.items).toEqual([work]));
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    const signal = mocks.reviewQueue.mock.calls[1][1];
    rerender(false);
    expect(signal.aborted).toBe(true);
    expect(result.current.items).toEqual([]);
    expect(result.current.status).toBe('idle');
    window.dispatchEvent(new Event('online'));
    expect(mocks.reviewQueue).toHaveBeenCalledTimes(2);
  });

  it('keeps the selected assignment in queue order and carries its filter into reviews', async () => {
    const selected = { ...work, homeworkPublicId: 'id+1&2' };
    mocks.reviewQueue.mockResolvedValueOnce([
      selected,
      { ...work, studentName: 'Вера', attemptPublicId: 'attempt-2' },
      { ...selected, studentName: 'Олег', attemptPublicId: 'attempt-3' },
    ]);
    renderQueue('/app/homework/review-queue?homework=id%2B1%262');
    const list = await screen.findByRole('list', { name: 'Работы на проверку' });
    const links = within(list).getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0].textContent).toContain('Анна');
    expect(links[1].textContent).toContain('Олег');
    expect(links[0].getAttribute('href')).toBe('/app/homework/id%2B1%262/attempts/attempt-1/review?from=review-queue&homework=id%2B1%262');
    fireEvent.click(screen.getByRole('link', { name: 'Все работы на проверку' }));
    expect(await screen.findByText('Вера')).toBeTruthy();
  });

  it('keeps a completed assignment separate from other waiting submissions', async () => {
    mocks.reviewQueue.mockResolvedValueOnce([work]);
    renderQueue('/app/homework/review-queue?homework=completed');
    expect(await screen.findByRole('heading', { name: 'По этому заданию нет работ на проверку' })).toBeTruthy();
    expect(screen.queryByText('Анна')).toBeNull();
    expect(screen.getByRole('link', { name: 'Все работы на проверку' }).getAttribute('href')).toBe('/app/homework/review-queue');
  });

  it.each([401, 403])('clears cached student work when a refresh returns %i', async status => {
    mocks.reviewQueue.mockResolvedValueOnce([work]).mockRejectedValueOnce({ isAxiosError: true, response: { status } });
    renderQueue();
    expect(await screen.findByText('Анна')).toBeTruthy();

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Анна')).toBeNull();
  });

  it('cancels a pending queue request on unmount', () => {
    mocks.reviewQueue.mockReturnValueOnce(new Promise(() => {}));
    const { unmount } = renderQueue();
    const signal = mocks.reviewQueue.mock.calls[0][1];
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it('recovers from a read failure and links directly to the waiting submission', async () => {
    mocks.reviewQueue.mockRejectedValueOnce(new Error('Connection interrupted')).mockResolvedValueOnce([work]);
    renderQueue();
    expect(screen.getByRole('progressbar', { name: 'Загрузка работ на проверку' })).toBeTruthy();
    expect((await screen.findByRole('alert')).textContent).toContain('Не удалось обновить очередь проверки.');

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));

    const list = await screen.findByRole('list', { name: 'Работы на проверку' });
    const row = within(list).getByRole('link', { name: /Анна.*Графики/ });
    expect(row.getAttribute('href')).toBe('/app/homework/homework-1/attempts/attempt-1/review?from=review-queue');
    expect(within(row).getByText('Проверяется')).toBeTruthy();
    expect(row.querySelector('time')?.getAttribute('datetime')).toBe(HOMEWORK_TEST_TIME);
    expect(mocks.reviewQueue).toHaveBeenLastCalledWith('school', expect.any(AbortSignal));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('distinguishes an empty queue from a pending load', async () => {
    mocks.reviewQueue.mockResolvedValueOnce([]);
    renderQueue();
    expect(await screen.findByRole('heading', { name: 'Нет работ на проверку' })).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});

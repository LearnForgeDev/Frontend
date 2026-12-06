import type { HomeworkReviewQueueItem } from '@/Endpoints/Homework/homework.type';
import WorkspaceFrame from '@/Services/AppShell/components/WorkspaceFrame/WorkspaceFrame';
import HomeworkReviewQueuePage from '@/Services/Homework/HomeworkReviewQueuePage';
import { HOMEWORK_TEST_TIME } from '@/Services/Homework/homework.testUtils';
import { createApplicationStore } from '@/Storage/Application/application.store';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ reviewQueue: vi.fn() }));
vi.mock('@/Endpoints/Homework/homework', () => ({ homeworkEndpoints: mocks }));
vi.mock('@/Services/Schools/hooks/useSchoolId', () => ({ useSchoolId: () => 'school' }));
vi.mock('@/Services/Auth/hooks/useUser', () => ({ useUser: () => ({ user: { userPublicId: 'teacher-1' } }) }));

function renderQueue() {
  return render(<Provider store={createApplicationStore()}>
    <MemoryRouter><WorkspaceFrame><HomeworkReviewQueuePage /></WorkspaceFrame></MemoryRouter>
  </Provider>);
}

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe('Homework review queue', () => {
  const work: HomeworkReviewQueueItem = {
    homeworkPublicId: 'homework-1', homeworkTitle: 'Графики', attemptPublicId: 'attempt-1',
    studentName: 'Анна', submittedAtUtc: HOMEWORK_TEST_TIME, status: 2,
  };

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

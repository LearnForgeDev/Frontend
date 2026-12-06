import type { HomeworkReminder, HomeworkReviewQueueItem } from '@/Endpoints/Homework/homework.type';
import WorkspaceFrame from '@/Services/AppShell/components/WorkspaceFrame/WorkspaceFrame';
import HomeworkReviewQueuePage from '@/Services/Homework/HomeworkReviewQueuePage';
import HomeworkReminders from '@/Services/Homework/components/HomeworkReminders/HomeworkReminders';
import { HOMEWORK_TEST_TIME, homeworkAttempt } from '@/Services/Homework/homework.testUtils';
import { createApplicationStore } from '@/Storage/Application/application.store';
import { homeworkActions } from '@/Storage/Homework/homework.slice';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ reviewQueue: vi.fn(), reminders: vi.fn() }));
vi.mock('@/Endpoints/Homework/homework', () => ({ homeworkEndpoints: mocks }));
vi.mock('@/Services/Schools/hooks/useSchoolId', () => ({ useSchoolId: () => 'school' }));
vi.mock('@/Services/Auth/hooks/useUser', () => ({ useUser: () => ({ user: { userPublicId: 'student-1' } }) }));

function renderFeed(element: ReactNode) {
  const store = createApplicationStore();
  render(<Provider store={store}>
    <MemoryRouter><WorkspaceFrame>{element}</WorkspaceFrame></MemoryRouter>
  </Provider>);
  return store;
}

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe('Homework review queue', () => {
  it('recovers from a read failure and links directly to the waiting submission', async () => {
    const work: HomeworkReviewQueueItem = {
      homeworkPublicId: 'homework-1', homeworkTitle: 'Графики', attemptPublicId: 'attempt-1',
      studentName: 'Анна', submittedAtUtc: HOMEWORK_TEST_TIME, status: 2,
    };
    mocks.reviewQueue.mockRejectedValueOnce(new Error('Connection interrupted')).mockResolvedValueOnce([work]);
    renderFeed(<HomeworkReviewQueuePage />);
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
    renderFeed(<HomeworkReviewQueuePage />);
    expect(await screen.findByRole('heading', { name: 'Нет работ на проверку' })).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});

describe('Homework reminders', () => {
  it('links to the due assignment and hides its cached reminder after the current student submits', async () => {
    const reminder: HomeworkReminder = {
      homeworkPublicId: 'homework-1', homeworkTitle: 'Графики', deadlineUtc: HOMEWORK_TEST_TIME,
    };
    mocks.reminders.mockResolvedValueOnce([reminder]);
    const store = renderFeed(<HomeworkReminders />);
    const region = await screen.findByRole('region', { name: 'Напоминания о домашних заданиях' });
    const link = within(region).getByRole('link', { name: 'Графики' });
    expect(link.getAttribute('href')).toBe('/app/homework/homework-1');
    expect(region.querySelector('time')?.getAttribute('datetime')).toBe(reminder.deadlineUtc);

    const scope = 'student-1:school';
    const ownDraft = homeworkAttempt();
    const otherSubmission = homeworkAttempt({
      publicId: 'other-attempt', student: { publicId: 'student-2', name: 'Иван', avatarUrl: null },
      status: 2, submittedAt: HOMEWORK_TEST_TIME,
    });
    act(() => {
      store.dispatch(homeworkActions.attemptReceived({ scope, attempt: ownDraft }));
      store.dispatch(homeworkActions.attemptReceived({ scope, attempt: otherSubmission }));
    });
    expect(screen.getByRole('link', { name: 'Графики' })).toBeTruthy();

    act(() => {
      store.dispatch(homeworkActions.attemptReceived({
        scope, attempt: { ...ownDraft, status: 2, submittedAt: HOMEWORK_TEST_TIME, submissionNumber: 1 },
      }));
    });
    expect(screen.queryByRole('region', { name: 'Напоминания о домашних заданиях' })).toBeNull();
    expect(mocks.reminders).toHaveBeenCalledOnce();
  });
});

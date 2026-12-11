import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import type { ScheduleEvent } from '@/Services/Scheduling/Scheduling.type';
import TodayPageContent from './TodayPageContent';
import { useTodayPage } from './hooks/useTodayPage/useTodayPage';

vi.mock('./hooks/useTodayPage/useTodayPage', () => ({ useTodayPage: vi.fn() }));
vi.mock('@/Services/Scheduling/components/JoinButton/JoinButton', () => ({
  JoinButton: () => <button type="button">Присоединиться</button>,
}));

const now = new Date(2026, 11, 5, 10);
const event: ScheduleEvent = {
  id: 'class', title: 'Математика', description: null, room: 'room',
  start: new Date(2026, 11, 5, 11).toISOString(),
  end: new Date(2026, 11, 5, 12).toISOString(),
  hostUserPublicId: 'teacher', attendees: [],
};

function ScheduleLocation() {
  const { pathname, state } = useLocation();
  return <output>{JSON.stringify({ pathname, state })}</output>;
}

function renderToday(overrides: Partial<ReturnType<typeof useTodayPage>> = {}) {
  vi.mocked(useTodayPage).mockReturnValue({
    now, dateLabel: 'Суббота, 5 декабря', userName: 'Учитель',
    canTeach: true, hasSchedule: true, hasLessons: true, showSchoolSummary: true, studentCount: 1, upcomingEvent: null,
    isSchoolSummaryLoading: false, isSchoolSummaryError: false, isCreatingLesson: false,
    isScheduleLoading: false, isScheduleError: false, isLessonsLoading: false, isLessonsError: false,
    events: [], recentLessons: [], retrySchedule: vi.fn(),
    createLesson: vi.fn(), scheduleLesson: vi.fn(), openEvent: vi.fn(), openLessons: vi.fn(), openLesson: vi.fn(),
    ...overrides,
  });
  render(
    <MemoryRouter initialEntries={['/app/today']}>
      <Routes>
        <Route path="/app/today" element={<TodayPageContent />} />
        <Route path="/app/schedule" element={<ScheduleLocation />} />
        <Route path="/app/students" element={<h1>Ученики</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(cleanup);

it('opens today in the full calendar when the preview body is clicked', () => {
  renderToday({ events: [event, { ...event, id: 'overlap' }] });
  expect(screen.queryByRole('button', { name: 'Неделя' })).toBeNull();
  const preview = screen.getByRole('link', { name: 'Расписание на сегодня' });
  expect(within(preview).queryByRole('button')).toBeNull();
  fireEvent.click(within(preview).getByText(event.title));
  expect(JSON.parse(screen.getByRole('status').textContent ?? '')).toEqual({
    pathname: '/app/schedule', state: { calendarDate: now.getTime(), calendarView: 'day' },
  });
});

it('opens the roster from the student count', () => {
  renderToday();
  fireEvent.click(screen.getByRole('link', { name: /1\s*учеников/i }));
  expect(screen.getByRole('heading', { name: 'Ученики' })).toBeTruthy();
});

it('keeps schedule retry separate from the preview link', () => {
  const retrySchedule = vi.fn();
  renderToday({ isScheduleError: true, retrySchedule });
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
  expect(retrySchedule).toHaveBeenCalledOnce();
  expect(screen.getByRole('link', { name: 'Расписание на сегодня' })).toBeTruthy();
});

it('offers the catalogue when no dashboard service has been paid for', () => {
  renderToday({ hasSchedule: false, hasLessons: false, showSchoolSummary: false, upcomingEvent: event });
  expect(screen.getByRole('link', { name: 'Оплата сервисов' }).getAttribute('href')).toBe('/app/payments');
  expect(screen.queryByRole('link', { name: 'Расписание на сегодня' })).toBeNull();
  expect(screen.queryByText(event.title)).toBeNull();
  expect(screen.queryByTestId('today-lesson-create')).toBeNull();
});

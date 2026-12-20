import { createElement } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { ThemeProvider } from '@mui/material';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import WorkspaceFrame from '@/Services/AppShell/components/WorkspaceFrame/WorkspaceFrame';
import { theme } from '@/Assets/theme';
import type { ScheduleEvent } from '@/Services/Scheduling/Scheduling.type';
import SchedulePage from '@/Services/Scheduling/SchedulePage';
import { formatSchedulePeriod } from '@/Services/Scheduling/utils/period.utils';
import { getWeekDays } from '@/Services/Scheduling/utils/layout.utils';
import { formatAgendaDate } from '@/Services/Scheduling/utils/agenda.utils';

const data = vi.hoisted(() => {
  const events: ScheduleEvent[] = [];
  const mutation = () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, isError: false, reset: vi.fn() });
  return { issueLink: vi.fn(), events, canManage: true, loading: false, error: false, retry: vi.fn(), create: mutation(), update: mutation(), remove: mutation() };
});
vi.mock('@/Endpoints/SchoolLinks/schoolLinks', () => ({ createSchoolLink: data.issueLink }));
vi.mock('@/Services/Scheduling/hooks/useScheduleEvents/useScheduleEvents', () => ({ useScheduleEvents: () => ({ events: data.events, isLoading: data.loading, isError: data.error, isLinkReady: !data.loading && !data.error, refetch: data.retry }) }));
vi.mock('@/Services/Scheduling/hooks/useScheduleMutations/useScheduleMutations', () => ({ useScheduleMutations: () => ({ createEvent: data.create, updateEvent: data.update, deleteEvent: data.remove }) }));
vi.mock('@/Services/Scheduling/hooks/useIsTeacherOrOwner/useIsTeacherOrOwner', () => ({ useIsTeacherOrOwner: () => data.canManage }));
vi.mock('@/Services/Scheduling/hooks/useSchoolStudents/useSchoolStudents', () => ({ useSchoolStudents: () => ({ students: [], studentIds: [], isLoading: false, isError: false, refetch: vi.fn() }) }));
const clients = new Set<QueryClient>();
const today = new Date(2026, 10, 18, 12);

function setWidth(width: number) {
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
    matches: query.includes('max-width') ? width <= Number(query.match(/max-width:\s*([\d.]+)/)?.[1]) : false,
    media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(() => false),
  })));
}

function renderCalendar(path = '/app/schedule', state?: { calendarDate: number; calendarView: string }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  clients.add(client);
  const router = createMemoryRouter([{
    path: '/app/schedule', element: createElement(WorkspaceFrame, null, createElement(SchedulePage)),
  }], { initialEntries: [state ? { pathname: path, state } : path] });
  const view = render(createElement(ThemeProvider, { theme }, createElement(QueryClientProvider, { client },
    createElement(RouterProvider, { router }),
  )));
  return { ...view, router };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(today);
  setWidth(1440);
  data.issueLink.mockImplementation(async (schoolPublicId: string, target: string) => ({ id: 'opaque-event', schoolPublicId, target }));
  data.canManage = true;
  data.loading = false;
  data.error = false;
  data.remove.isPending = false;
  data.remove.isError = false;
  data.events = getWeekDays(today).map((day, index) => {
    day.setHours(index === 6 ? 22 : 8, 0, 0, 0);
    return { id: `event-${index}`, title: `Занятие ${index}`, start: day.toISOString(), end: new Date(day.getTime() + 3600000).toISOString(), description: 'Описание', room: 'room', hostUserPublicId: 'teacher', attendees: [] };
  });
});
afterEach(() => {
  cleanup();
  clients.forEach(client => client.clear());
  clients.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([320, 444])('starts a %ipx calendar in Day and exposes all seven Week groups and controls', width => {
  setWidth(width);
  renderCalendar();
  const controls = screen.getByRole('group', { name: 'Вид расписания' });
  expect(within(controls).getByRole('button', { name: 'День' }).getAttribute('aria-pressed')).toBe('true');
  expect(within(controls).getAllByRole('button')).toHaveLength(3);
  fireEvent.click(within(controls).getByRole('button', { name: 'Неделя' }));
  const calendar = screen.getByTestId('schedule-calendar');
  for (const day of getWeekDays(today)) {
    expect(within(calendar).getByRole('region', { name: formatAgendaDate(day) })).toBeTruthy();
  }
  for (const event of data.events) {
    expect(within(calendar).getByRole('heading', { name: event.title })).toBeTruthy();
  }
  fireEvent.click(within(controls).getByRole('button', { name: 'События' }));
  expect(within(calendar).getByRole('heading', { name: 'Занятия на неделю' })).toBeTruthy();
  expect(within(calendar).getAllByRole('listitem')).toHaveLength(7);
});

it.each([390, 1440])('shows Today only outside the current day at %ipx and restores focus on return', width => {
  setWidth(width);
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  renderCalendar('/app/schedule', { calendarDate: midnight.getTime(), calendarView: 'day' });
  const previous = screen.getByRole('button', { name: 'Предыдущий день' });
  expect(screen.queryByTestId('schedule-today')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Следующий день' }));
  expect(screen.getByTestId('schedule-today')).toBeTruthy();
  fireEvent.click(previous);
  expect(screen.queryByTestId('schedule-today')).toBeNull();
  fireEvent.click(previous);
  const returnToToday = screen.getByRole('button', { name: 'Сегодня' });
  returnToToday.focus();
  fireEvent.click(returnToToday);
  expect(screen.queryByTestId('schedule-today')).toBeNull();
  expect(document.activeElement).toBe(previous);
  expect(screen.getByRole('heading', { name: formatSchedulePeriod(today, 'day') })).toBeTruthy();
});

it.each(['Неделя', 'События'])('treats a Monday–Sunday week crossing New Year as one period in %s', view => {
  setWidth(390);
  const monday = new Date(2026, 11, 28);
  const sunday = new Date(2027, 0, 3, 23, 59);
  vi.setSystemTime(sunday);
  renderCalendar('/app/schedule', { calendarDate: monday.getTime(), calendarView: 'day' });
  expect(screen.getByTestId('schedule-today')).toBeTruthy();
  const control = within(screen.getByRole('group', { name: 'Вид расписания' })).getByRole('button', { name: view });
  fireEvent.click(control);
  expect(screen.queryByTestId('schedule-today')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Следующая неделя' }));
  fireEvent.click(screen.getByRole('button', { name: 'Сегодня' }));
  expect(screen.queryByTestId('schedule-today')).toBeNull();
  expect(control.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('heading', { name: formatSchedulePeriod(monday, 'week') })).toBeTruthy();
});

it.each(['День', 'Неделя', 'События'])('refreshes Today at local midnight with %s still open', async view => {
  setWidth(390);
  vi.useRealTimers();
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  const sunday = new Date(2027, 0, 3, 23, 59);
  vi.setSystemTime(sunday);
  renderCalendar('/app/schedule', { calendarDate: sunday.getTime(), calendarView: 'day' });
  const controls = screen.getByRole('group', { name: 'Вид расписания' });
  const selectedView = within(controls).getByRole('button', { name: view });
  fireEvent.click(selectedView);
  expect(selectedView.getAttribute('aria-pressed')).toBe('true');
  expect(screen.queryByTestId('schedule-today')).toBeNull();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  expect(screen.getByRole('button', { name: 'Сегодня' })).toBeTruthy();
});

it('recomputes Today after selecting a date and ignores month browsing in the date picker', () => {
  renderCalendar('/app/schedule', { calendarDate: today.getTime(), calendarView: 'day' });
  const picker = within(screen.getByRole('complementary', { name: 'Навигация по календарю' }));
  fireEvent.click(picker.getByRole('button', { name: 'Следующий месяц' }));
  expect(screen.queryByTestId('schedule-today')).toBeNull();
  const selected = new Date(today.getFullYear(), today.getMonth() + 1, today.getDate());
  fireEvent.click(picker.getByRole('button', { name: selected.toLocaleDateString('ru-RU', { dateStyle: 'full' }) }));
  expect(screen.getByTestId('schedule-today')).toBeTruthy();
  fireEvent.click(picker.getByRole('button', { name: 'Предыдущий месяц' }));
  expect(screen.getByTestId('schedule-today')).toBeTruthy();
});

it('renders desktop hour slots from midnight and opens details and management directly', async () => {
  renderCalendar();
  const calendar = screen.getByTestId('schedule-calendar');
  const slots = calendar.querySelectorAll('[data-testid^="schedule-slot-"]');
  expect(slots).toHaveLength(7 * 24);
  expect(slots[0].getAttribute('data-testid')).toBe('schedule-slot-2026-11-16-0');
  const event = data.events[6];
  const open = within(calendar).getByRole('button', { name: new RegExp(event.title) });
  fireEvent.click(open);
  const dialog = screen.getByRole('dialog', { name: 'Детали занятия' });
  expect(within(dialog).getByTestId('schedule-event-title').textContent).toBe(event.title);
  fireEvent.click(within(dialog).getByTestId('schedule-event-edit'));
  expect(await screen.findByTestId('schedule-form-title')).toHaveProperty('value', event.title);
  fireEvent.click(screen.getByTestId('schedule-form-cancel'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.click(open);
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Детали занятия' })).getByTestId('schedule-event-delete'));
  fireEvent.click(await screen.findByTestId('schedule-delete-cancel'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(within(calendar).getByRole('button', { name: new RegExp(event.title) })).toBe(open);
});

it('opens desktop Week at 08:00 after scrolling Events and preserves scroll across weeks', () => {
  renderCalendar();
  const view = screen.getByRole('combobox', { name: 'Вид расписания' });
  fireEvent.mouseDown(view);
  fireEvent.click(screen.getByRole('option', { name: 'События' }));
  const workspace = screen.getByRole('main');
  workspace.scrollTop = 320;
  fireEvent.mouseDown(view);
  fireEvent.click(screen.getByRole('option', { name: 'Неделя' }));
  expect(workspace.scrollTop).toBe(8 * 64);
  workspace.scrollTop = 160;
  data.loading = true;
  fireEvent.click(screen.getByTestId('schedule-next'));
  expect(screen.getByLabelText('Загрузка расписания')).toBeTruthy();
  expect(workspace.scrollTop).toBe(160);
  data.loading = false;
  fireEvent.click(screen.getByTestId('schedule-next'));
  expect(screen.getByTestId('schedule-calendar')).toBeTruthy();
  expect(workspace.scrollTop).toBe(160);
});

it('retries the event link in the open dialog without losing the agenda view', async () => {
  setWidth(390);
  data.issueLink.mockRejectedValueOnce(new Error('offline'));
  const { router } = renderCalendar();
  const eventsView = screen.getByRole('button', { name: 'События' });
  fireEvent.click(eventsView);
  const calendar = screen.getByTestId('schedule-calendar');
  fireEvent.click(within(calendar).getAllByRole('button', { name: 'Открыть занятие' })[0]);
  const dialog = screen.getByRole('dialog', { name: 'Детали занятия' });
  expect(within(dialog).getByTestId('schedule-event-title').textContent).toBe(data.events[0].title);
  expect((await within(dialog).findByRole('alert')).textContent).toContain('Не удалось создать ссылку на занятие.');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Повторить' }));
  await waitFor(() => expect(router.state.location.search).toBe('?eventId=event-0&share=opaque-event'));
  await act(async () => {
    await router.navigate(-1);
  });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByTestId('schedule-calendar')).toBe(calendar);
  expect(eventsView.getAttribute('aria-pressed')).toBe('true');
  expect(data.issueLink).toHaveBeenCalledTimes(2);
});

it('returns focus on Escape and ignores a pending link after selecting another event', async () => {
  let finish: () => void = () => {};
  data.issueLink.mockImplementationOnce((schoolPublicId: string, target: string) => new Promise(resolve => {
    finish = () => resolve({ id: 'opaque-event', schoolPublicId, target });
  }));
  const { router } = renderCalendar();
  const calendar = screen.getByTestId('schedule-calendar');
  const open = within(calendar).getByRole('button', { name: new RegExp(data.events[0].title) });
  open.focus();
  fireEvent.click(open);
  const dialog = screen.getByRole('dialog', { name: 'Детали занятия' });
  expect(within(dialog).getByTestId('schedule-event-title').textContent).toBe(data.events[0].title);
  await waitFor(() => expect(data.issueLink).toHaveBeenCalledTimes(1));
  fireEvent.keyDown(dialog, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(document.activeElement).toBe(open);
  fireEvent.click(within(calendar).getByRole('button', { name: new RegExp(data.events[1].title) }));
  await act(async () => finish());
  expect(screen.getByTestId('schedule-event-title').textContent).toBe(data.events[1].title);
  await waitFor(() => expect(router.state.location.search).toBe('?eventId=event-1&share=opaque-event'));
});

it('defaults creation to the selected day and retains the full-day time inputs and attendee choice', () => {
  renderCalendar();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Вид расписания' }));
  fireEvent.click(screen.getByRole('option', { name: 'День' }));
  fireEvent.click(screen.getByTestId('schedule-previous'));
  fireEvent.click(screen.getByTestId('schedule-create'));
  expect(screen.getByTestId('schedule-form-date')).toHaveProperty('value', '2026-11-17');
  expect(screen.getByTestId('schedule-form-start-time').getAttribute('min')).toBeNull();
  expect(screen.getByTestId('schedule-form-end-time').getAttribute('max')).toBeNull();
  expect(screen.getByRole('checkbox', { name: 'Занятие без учеников' })).toHaveProperty('checked', false);
});

it('returns to the same calendar period and opens events only from the displayed day or week', async () => {
  renderCalendar();
  const calendar = screen.getByTestId('schedule-calendar');
  fireEvent.click(within(calendar).getByRole('button', { name: new RegExp(data.events[6].title) }));
  expect(screen.getByTestId('schedule-event-title').textContent).toBe(data.events[6].title);
  fireEvent.click(screen.getByTestId('schedule-event-close'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Вид расписания' }));
  fireEvent.click(screen.getByRole('option', { name: 'День' }));
  expect(within(calendar).queryByRole('heading', { name: data.events[6].title })).toBeNull();
  fireEvent.click(within(calendar).getByRole('button', { name: 'Открыть занятие' }));
  expect(screen.getByTestId('schedule-event-title').textContent).toBe(data.events[2].title);
  fireEvent.click(screen.getByTestId('schedule-event-close'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(within(calendar).getByRole('heading', { name: data.events[2].title })).toBeTruthy();
  fireEvent.click(screen.getByTestId('schedule-next'));
  expect(within(calendar).getByRole('heading', { name: data.events[3].title })).toBeTruthy();
  expect(within(calendar).queryByRole('heading', { name: data.events[2].title })).toBeNull();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Вид расписания' }));
  fireEvent.click(screen.getByRole('option', { name: 'Неделя' }));
  expect(within(calendar).getByRole('button', { name: new RegExp(data.events[2].title) })).toBeTruthy();
  fireEvent.click(screen.getByTestId('schedule-previous'));
  expect(within(calendar).queryByRole('button', { name: new RegExp(data.events[2].title) })).toBeNull();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Вид расписания' }));
  fireEvent.click(screen.getByRole('option', { name: 'События' }));
  expect(within(calendar).queryByRole('heading', { name: data.events[2].title })).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('opens creation from the final desktop hour with a valid end time', () => {
  renderCalendar();
  fireEvent.click(screen.getByTestId('schedule-slot-2026-11-18-23'));
  expect(screen.getByTestId('schedule-form-date')).toHaveProperty('value', '2026-11-18');
  expect(screen.getByTestId('schedule-form-start-time')).toHaveProperty('value', '23:00');
  expect(screen.getByTestId('schedule-form-end-time')).toHaveProperty('value', '23:59');
});

it('keeps failure/loading/empty states distinct and leaves the explicit retry available', () => {
  data.loading = true;
  const view = renderCalendar();
  expect(screen.getByLabelText('Загрузка расписания')).toBeTruthy();
  expect(screen.queryByTestId('schedule-calendar')).toBeNull();
  view.unmount();
  data.loading = false;
  data.error = true;
  const failed = renderCalendar();
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
  expect(data.retry).toHaveBeenCalledOnce();
  expect(screen.queryByText('На эту неделю занятий нет.')).toBeNull();
  failed.unmount();
  data.error = false;
  data.events = [];
  renderCalendar();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Вид расписания' }));
  fireEvent.click(screen.getByRole('option', { name: 'События' }));
  expect(screen.getAllByRole('status')).toHaveLength(1);
  expect(screen.getByRole('status').textContent).toBe('На эту неделю занятий нет.');
});

it('keeps student selection readable while hiding management and creation shortcuts', () => {
  data.canManage = false;
  renderCalendar();
  expect(screen.queryByTestId('schedule-create')).toBeNull();
  const calendar = screen.getByTestId('schedule-calendar');
  const event = data.events[0];
  fireEvent.click(within(calendar).getByRole('button', { name: new RegExp(event.title) }));
  const dialog = screen.getByRole('dialog', { name: 'Детали занятия' });
  expect(within(dialog).queryByTestId('schedule-event-edit')).toBeNull();
  expect(within(dialog).queryByTestId('schedule-event-delete')).toBeNull();
  expect(within(dialog).getByTestId('schedule-event-title').textContent).toBe(event.title);
});

it.each(['edit', 'delete'])('keeps the %s dialog when dismissing a link and the week fails to load', async action => {
  const { router } = renderCalendar('/app/schedule?eventId=event-2');
  const button = await screen.findByTestId(`schedule-event-${action}`);
  data.events = [];
  data.error = true;
  fireEvent.click(button);
  await waitFor(() => expect(router.state.location.search).toBe(''));
  if (action === 'edit') {
    const field = await screen.findByTestId('schedule-form-title');
    expect(field).toHaveProperty('value', 'Занятие 2');
    fireEvent.change(field, { target: { value: 'Сохранить черновик' } });
    fireEvent.click(screen.getByTestId('schedule-form-submit'));
    expect(data.update.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: 'event-2', input: expect.objectContaining({ title: 'Сохранить черновик' }) }),
      expect.anything(),
    );
  } else {
    fireEvent.click(await screen.findByTestId('schedule-delete-confirm'));
    expect(data.remove.mutate).toHaveBeenCalledWith('event-2', expect.anything());
  }
});

it('opens deep-link details and clears the event URL after explicit close', async () => {
  const { router } = renderCalendar('/app/schedule?eventId=event-2');
  const dialog = await screen.findByRole('dialog', { name: 'Детали занятия' });
  expect(within(dialog).getByTestId('schedule-event-title').textContent).toBe('Занятие 2');
  fireEvent.click(within(dialog).getByTestId('schedule-event-close'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(router.state.location.search).toBe('');
  expect(screen.getByRole('button', { name: /^Занятие 2 · / })).toBeTruthy();
});

it('honors a selected week from calendar route state on a phone', () => {
  setWidth(390);
  const date = new Date(2027, 0, 6, 12);
  renderCalendar('/app/schedule', { calendarDate: date.getTime(), calendarView: 'week' });
  expect(screen.getByRole('heading', { name: formatSchedulePeriod(date, 'week') })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Неделя' }).getAttribute('aria-pressed')).toBe('true');
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CreateEventModal } from './CreateEventModal';
import { buildEventSeries } from '../../utils/recurrence.utils';
import type { CreateScheduleEventInput } from '../../Scheduling.type';

const api = vi.hoisted(() => ({
  createEvent: vi.fn(), listEvents: vi.fn(),
  user: { userPublicId: 'owner', activeSchoolPublicId: 'school' },
}));
vi.mock('@/Endpoints', () => ({ scheduleEndpoints: api }));
vi.mock('@/Storage/useGlobalContext/useGlobalContext', () => ({
  useGlobalContext: { getState: () => ({ auth: { user: api.user } }) },
}));
vi.mock('@/Storage/useToastStore', () => ({ useToast: () => ({ error: vi.fn() }) }));
vi.mock('../../hooks/useSchoolId/useSchoolId', () => ({ useSchoolId: () => 'school' }));
vi.mock('../../hooks/useSchoolStudents/useSchoolStudents', () => ({
  useSchoolStudents: () => ({ students: [{ publicId: 'anna', name: 'Анна' }], studentIds: ['anna'], isLoading: false, isError: false }),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  api.user = { userPublicId: 'owner', activeSchoolPublicId: 'school' };
});

function openSeries() {
  const close = vi.fn();
  const client = new QueryClient();
  render(<QueryClientProvider client={client}>
    <CreateEventModal initialDate={new Date(2027, 0, 31)} onClose={close} />
  </QueryClientProvider>);
  fireEvent.change(screen.getByTestId('schedule-form-title'), { target: { value: 'Физика' } });
  fireEvent.click(screen.getByText('Все ученики школы'));
  expect(screen.queryByRole('spinbutton')).toBeNull();
  fireEvent.change(screen.getByRole('combobox', { name: 'Повтор' }), { target: { value: 'monthly' } });
  return close;
}

it('validates the series before writing, reconciles an unacknowledged date and resumes just the remaining dates', async () => {
  const close = openSeries();
  const count = screen.getByRole('spinbutton');
  const submit = screen.getByTestId('schedule-form-submit');
  fireEvent.change(count, { target: { value: '53' } });
  fireEvent.click(submit);
  expect(screen.getByRole('alert').textContent).toContain('от 2 до 52');
  expect(api.createEvent).not.toHaveBeenCalled();
  fireEvent.change(count, { target: { value: '3' } });
  api.createEvent.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('offline')).mockResolvedValue({});
  fireEvent.click(submit);
  await screen.findByText('Продолжить');
  expect(screen.getByRole('alert').textContent).toContain('Подтверждено 1 из 3');
  expect(close).not.toHaveBeenCalled();
  expect(count).toHaveProperty('disabled', true);
  api.listEvents.mockResolvedValue([{ room: api.createEvent.mock.calls[1][1].room }]);
  fireEvent.click(submit);
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(api.listEvents).toHaveBeenCalledWith('school');
  const inputs = api.createEvent.mock.calls.map(([, event]) => event as CreateScheduleEventInput);
  expect(inputs.map(({ startUtc }) => new Date(startUtc).getDate())).toEqual([31, 28, 31]);
  expect(inputs.every(input => input.title === 'Физика' && input.attendeeUserPublicIds[0] === 'anna')).toBe(true);
  expect(new Set(inputs.map(input => input.room)).size).toBe(3);
});

it('stops creating later events if the active account changes', async () => {
  const close = openSeries();
  api.createEvent.mockImplementationOnce(() => {
    api.user = { ...api.user, userPublicId: 'other' };
    return Promise.resolve({});
  });
  fireEvent.click(screen.getByTestId('schedule-form-submit'));
  await screen.findByText('Продолжить');
  expect(api.createEvent).toHaveBeenCalledTimes(1);
  expect(close).not.toHaveBeenCalled();
});

it.each([['daily', 1], ['weekly', 7], ['biweekly', 14]] as const)('preserves local hours for %s repeats', (frequency, days) => {
  const input = {
    startUtc: new Date(2026, 11, 31, 10, 30).toISOString(),
    endUtc: new Date(2026, 11, 31, 11, 30).toISOString(),
    title: 'Курс', description: null, attendeeUserPublicIds: [],
  };
  const events = buildEventSeries(input, frequency, 2);
  expect(events?.[1]).toMatchObject({
    startUtc: new Date(2027, 0, days, 10, 30).toISOString(),
    endUtc: new Date(2027, 0, days, 11, 30).toISOString(),
  });
});

it('avoids an unrelated daylight-saving gap on the last day of the target month', () => {
  const events = buildEventSeries({
    startUtc: new Date(2030, 1, 10, 2, 30).toISOString(),
    endUtc: new Date(2030, 1, 10, 3, 30).toISOString(),
    title: 'Курс', description: null, attendeeUserPublicIds: [],
  }, 'monthly', 2);
  expect(events?.[1].startUtc).toBe(new Date(2030, 2, 10, 2, 30).toISOString());
});

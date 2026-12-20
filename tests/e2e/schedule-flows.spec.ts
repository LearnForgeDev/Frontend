import { chooseScheduleView } from './schedule-view.utils';
import { test, expect } from './fixtures';
import { SCHOOL_ID, SCHOOL_PATH } from './core.const';
import type { Actor, TestEvent, TestRecurringEvent } from './flows.type';
import { createEvent, openEvent, readEvent, readJson, uniqueName } from './flows.utils';
import { EVENT_DURATION_MS, HOUR_MS, MINUTE_MS, ERROR_RESPONSE } from './flows.const';
import { STUDENT_JOIN_WINDOW_MINUTES } from '../../src/Services/Scheduling/hooks/useJoinWindow/useJoinWindow.const';

async function createEditableEvent(actor: Actor) {
  const start = await actor.page.evaluate(() => new Date().setHours(12, 0, 0, 0));
  return createEvent(actor, {
    startUtc: new Date(start).toISOString(),
    endUtc: new Date(start + EVENT_DURATION_MS).toISOString(),
  });
}

test('SCHEDULE-02: виды календаря и переход к сегодняшней дате сохраняют события', async ({ actors }) => {
  const actor = await actors('teacher');
  await actor.page.clock.setFixedTime(new Date());
  const event = await createEditableEvent(actor);
  await actor.page.goto(`${SCHOOL_PATH}/schedule`);
  const todayButton = actor.page.getByTestId('schedule-today');
  for (const view of ['День', 'Неделя', 'События']) {
    await chooseScheduleView(actor.page, view);
    await expect(actor.page.getByText(event.title, { exact: true }).first()).toBeVisible();
    await expect(todayButton).toHaveCount(0);
  }
  await chooseScheduleView(actor.page, 'День');
  await actor.page.getByTestId('schedule-next').click();
  await expect(todayButton).toBeVisible();
  await actor.page.getByTestId('schedule-previous').click();
  await expect(todayButton).toHaveCount(0);
  const previous = actor.page.getByTestId('schedule-previous');
  await previous.click();
  await todayButton.press('Enter');
  await expect(todayButton).toHaveCount(0);
  await expect(previous).toBeFocused();
  await expect(actor.page.getByText(event.title, { exact: true }).first()).toBeVisible();
});

test('SCHEDULE-05: неверный интервал и пустое название не сохраняются', async ({ actors }) => {
  const { page } = await actors('teacher');
  await page.goto(`${SCHOOL_PATH}/schedule`);
  await page.getByTestId('schedule-create').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByTestId('schedule-form-submit').click();
  await expect(dialog.getByText('Укажите название.', { exact: true })).toBeVisible();
  await dialog.getByTestId('schedule-form-title').fill(uniqueName('Невалидное занятие'));
  await dialog.getByTestId('schedule-form-start-time').fill('12:00');
  await dialog.getByTestId('schedule-form-end-time').fill('11:00');
  await dialog.getByTestId('schedule-form-submit').click();
  await expect(dialog.getByText('Время начала должно быть раньше времени окончания.')).toBeVisible();
  await dialog.getByTestId('schedule-form-cancel').click();
  await expect(dialog).not.toBeVisible();
});

test('SCHEDULE-06 COMMON-06: изменение занятия сохраняет комнату и участников', async ({ actors }) => {
  const actor = await actors('teacher');
  const event = await createEditableEvent(actor);
  const title = uniqueName('Изменённое занятие');
  const dialog = await openEvent(actor.page, event.id);
  await dialog.getByTestId('schedule-event-edit').click();
  const form = actor.page.getByRole('dialog').filter({ hasText: 'Редактировать занятие' });
  await form.getByTestId('schedule-form-title').fill(title);
  await form.getByTestId('schedule-form-description').fill('Обновлённое описание');
  const saved = actor.page.waitForResponse(response => response.url().endsWith(`/events/${event.id}`) && response.request().method() === 'PATCH');
  await form.getByTestId('schedule-form-submit').click();
  expect((await saved).ok()).toBe(true);
  const result = await readEvent(actor.page, event.id);
  expect(result).toMatchObject({ title, description: 'Обновлённое описание', room: event.room, attendees: event.attendees });
  await actor.page.reload();
  await expect(actor.page.getByText(title, { exact: true }).first()).toBeVisible();
});

test('SCHEDULE-07: inline-название можно отменить и сохранить', async ({ actors }) => {
  const actor = await actors('teacher');
  const event = await createEvent(actor);
  const dialog = await openEvent(actor.page, event.id);
  await dialog.getByTestId('schedule-event-title').click();
  await dialog.getByTestId('schedule-event-title-input').fill('Отменённое изменение');
  await dialog.getByTestId('schedule-event-title-input').press('Escape');
  expect((await readEvent(actor.page, event.id)).title).toBe(event.title);
  await openEvent(actor.page, event.id);
  const title = uniqueName('Новое название');
  await dialog.getByTestId('schedule-event-title').click();
  await dialog.getByTestId('schedule-event-title-input').fill(title);
  const saved = actor.page.waitForResponse(response => response.url().endsWith(`/events/${event.id}`) && response.request().method() === 'PATCH');
  await dialog.getByTestId('schedule-event-title-input').press('Enter');
  expect((await saved).ok()).toBe(true);
  expect((await readEvent(actor.page, event.id)).title).toBe(title);
});

test('SCHEDULE-08: UI-удаление убирает событие на сервере', async ({ actors }) => {
  const actor = await actors('teacher');
  const event = await createEvent(actor);
  const dialog = await openEvent(actor.page, event.id);
  const deleted = actor.page.waitForResponse(response => response.url().endsWith(`/events/${event.id}`) && response.request().method() === 'DELETE');
  await dialog.getByTestId('schedule-event-delete').click();
  await actor.page.getByTestId('schedule-delete-cancel').click();
  expect((await readEvent(actor.page, event.id)).id).toBe(event.id);
  await openEvent(actor.page, event.id);
  await dialog.getByTestId('schedule-event-delete').click();
  await actor.page.getByTestId('schedule-delete-confirm').click();
  expect((await deleted).ok()).toBe(true);
  await expect(dialog).not.toBeVisible();
  await actor.page.reload();
  await expect(actor.page.getByText(event.title, { exact: true })).toHaveCount(0);
});

test('SCHEDULE-09 SCHEDULE-10: прямая ссылка открывает событие и правильный Google Calendar URL', async ({ actors }) => {
  const actor = await actors();
  const event = await createEvent(actor);
  const dialog = await openEvent(actor.page, event.id);
  const href = await dialog.getByTestId('schedule-google-calendar').getAttribute('href');
  if (!href) {
    throw new Error('The calendar link has no destination.');
  }
  expect(new URL(href).searchParams.get('text')).toBe(event.title);
  await dialog.getByTestId('schedule-event-close').click();
  await expect(dialog).not.toBeVisible();
  await actor.page.goto(`${SCHOOL_PATH}/schedule?eventId=missing`);
  const error = actor.page.getByRole('alert').filter({ hasText: 'Не удалось открыть материал' });
  await expect(error.getByRole('button', { name: 'Повторить' })).toBeVisible();
  await expect(actor.page.getByRole('dialog')).toHaveCount(0);
  await actor.page.getByTestId('nav-desktop-schedule').click();
  await expect(actor.page).toHaveURL(`${SCHOOL_PATH}/schedule`);
  await expect(actor.page.getByTestId('schedule-create')).toBeVisible();
  await expect(actor.page.getByRole('dialog')).toHaveCount(0);
});

test('SCHEDULE-11: ученик видит событие без управления', async ({ actors }) => {
  const teacher = await actors('teacher');
  const student = await actors('student');
  const event = await createEvent(teacher, { attendees: [{ userPublicId: student.identity.userPublicId, displayName: student.identity.userName }] });
  const dialog = await openEvent(student.page, event.id);
  for (const id of ['schedule-event-edit', 'schedule-event-delete', 'schedule-start-now'])
    await expect(dialog.getByTestId(id)).toHaveCount(0);
  await expect(student.page.getByTestId('schedule-create')).toHaveCount(0);
  expect((await student.page.request.delete(`/api/ApiSchedule/${SCHOOL_ID}/events/${event.id}`)).status()).toBe(403);
});

test('SCHEDULE-12: ошибка изменения оставляет введённые значения', { tag: '@ui-errors' }, async ({ actors }) => {
  const actor = await actors('teacher');
  const event = await createEditableEvent(actor);
  const dialog = await openEvent(actor.page, event.id);
  await dialog.getByTestId('schedule-event-edit').click();
  const form = actor.page.getByRole('dialog').filter({ hasText: 'Редактировать занятие' });
  const title = uniqueName('Черновик');
  await form.getByTestId('schedule-form-title').fill(title);
  await actor.page.route(`**/events/${event.id}`, route => route.request().method() === 'PATCH' ? route.fulfill(ERROR_RESPONSE) : route.continue());
  await form.getByTestId('schedule-form-submit').click();
  await expect(actor.page.getByText('Не удалось сохранить занятие. Попробуйте ещё раз.', { exact: true })).toBeVisible();
  await expect(form.getByTestId('schedule-form-title')).toHaveValue(title);
  await actor.page.unroute(`**/events/${event.id}`);
});

test('SCHEDULE-14: offline save retains input, unlocks Cancel and does not replay on reconnect', { tag: '@ui-errors' }, async ({ actors }) => {
  const actor = await actors('teacher');
  const event = await createEditableEvent(actor);
  const dialog = await openEvent(actor.page, event.id);
  await dialog.getByTestId('schedule-event-edit').click();
  const form = actor.page.getByRole('dialog').filter({ hasText: 'Редактировать занятие' });
  const title = uniqueName('Несохранённое занятие');
  await form.getByTestId('schedule-form-title').fill(title);
  let saveRequests = 0;
  actor.page.on('request', request => {
    if (new URL(request.url()).pathname === `/api/ApiSchedule/${SCHOOL_ID}/events/${event.id}` && request.method() === 'PATCH') {
      saveRequests++;
    }
  });
  await actor.context.setOffline(true);
  try {
    await form.getByTestId('schedule-form-submit').click();
    await expect(actor.page.getByText('Не удалось сохранить занятие. Попробуйте ещё раз.', { exact: true })).toBeVisible();
    await expect(form.getByTestId('schedule-form-title')).toHaveValue(title);
    await expect(form.getByTestId('schedule-form-cancel')).toBeEnabled();
    await form.getByTestId('schedule-form-cancel').click();
    await expect(form).not.toBeVisible();
    expect(saveRequests).toBe(1);
  } finally {
    await actor.context.setOffline(false);
  }
  expect((await readEvent(actor.page, event.id)).title).toBe(event.title);
  const restored = await openEvent(actor.page, event.id);
  await expect(restored.getByTestId('schedule-event-title')).toContainText(event.title);
  expect(saveRequests).toBe(1);
});

test('SCHEDULE-13 CALL-02: начать сейчас переносит интервал перед переходом в комнату', async ({ actors }) => {
  const actor = await actors('teacher');
  const event = await createEvent(actor);
  const dialog = await openEvent(actor.page, event.id);
  await dialog.getByTestId('schedule-start-now').click();
  let confirmation = actor.page.getByRole('dialog').filter({ hasText: 'Начать встречу сейчас?' });
  await confirmation.getByTestId('schedule-start-now-cancel').click();
  expect((await readEvent(actor.page, event.id)).startUtc).toBe(event.startUtc);
  await dialog.getByTestId('schedule-start-now').click();
  confirmation = actor.page.getByRole('dialog').filter({ hasText: 'Начать встречу сейчас?' });
  const saved = actor.page.waitForResponse(response => response.url().endsWith(`/events/${event.id}`) && response.request().method() === 'PATCH');
  await confirmation.getByTestId('schedule-start-now-confirm').click();
  expect((await saved).ok()).toBe(true);
  await expect(actor.page).toHaveURL(url => url.pathname === `${SCHOOL_PATH}/calls` && url.searchParams.get('room') === event.room);
  const result = await readEvent(actor.page, event.id);
  expect(result.room).toBe(event.room);
  expect(new Date(result.endUtc).getTime() - new Date(result.startUtc).getTime()).toBe(EVENT_DURATION_MS);
  expect(new Date(result.startUtc).getTime()).toBeLessThan(new Date(event.startUtc).getTime());
});

test('CALL-01: окно входа ученика меняется по часам без reload', async ({ actors }) => {
  const teacher = await actors('teacher');
  const student = await actors('student');
  const start = Date.now() + HOUR_MS;
  const event = await createEvent(teacher, { startUtc: new Date(start).toISOString(), endUtc: new Date(start + EVENT_DURATION_MS).toISOString() });
  await student.page.clock.install({ time: new Date(start - HOUR_MS) });
  const dialog = await openEvent(student.page, event.id);
  await expect(dialog.getByRole('button', { name: 'Скоро', exact: true })).toBeDisabled();
  await student.page.clock.fastForward(HOUR_MS - STUDENT_JOIN_WINDOW_MINUTES * MINUTE_MS + 100);
  await expect(dialog.getByTestId('schedule-join')).toBeEnabled();
  await student.page.clock.fastForward(STUDENT_JOIN_WINDOW_MINUTES * MINUTE_MS + EVENT_DURATION_MS);
  await expect(dialog.getByRole('button', { name: 'Завершено', exact: true })).toBeDisabled();
});

test('CALL-03: чужой пользователь не получает токен комнаты реальной школы', async ({ actors }) => {
  const { page } = await actors('outsider');
  const response = await page.request.post('/api/ApiMeet/token', { data: { schoolPublicId: SCHOOL_ID, room: 'foreign-school-room' } });
  expect(response.status()).toBe(403);
});

test('CALL-04: пустая комната и ошибка токена оставляют рабочую страницу', { tag: '@ui-errors' }, async ({ actors }) => {
  const { page } = await actors();
  await page.goto(`${SCHOOL_PATH}/calls?room=%20`);
  await expect(page.getByText('Звонок не выбран')).toBeVisible();
  await page.route('**/api/ApiMeet/token', route => route.fulfill(ERROR_RESPONSE));
  await page.goto(`${SCHOOL_PATH}/calls?room=unavailable`);
  await expect(page.getByText('Не удалось войти в звонок', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await expect(page.getByText('Звонок не выбран')).toBeVisible();
});

test('SCHEDULE-17: one weekly series keeps UTC times across DST and supports cancelling one occurrence', async ({ actors }) => {
  const { page, cleanup } = await actors('teacher', { timezoneId: 'America/New_York' });
  const title = uniqueName('Еженедельное занятие');
  const endpoint = `/api/ApiSchedule/${SCHOOL_ID}/events`;
  const start = Date.parse('2030-10-27T06:30:00Z');
  const week = 7 * 24 * HOUR_MS;
  const rule = { isRecurring: true, recurrenceFrequency: 'Week', recurrenceInterval: 1 };
  const readSeries = async () => (await readJson<TestRecurringEvent[]>(await page.request.get(endpoint, {
    params: { fromUtc: new Date(start).toISOString(), toUtc: new Date(start + 4 * week).toISOString() },
  }))).filter(event => event.title === title);

  await page.goto(`${SCHOOL_PATH}/schedule?create=1`);
  const dialog = page.getByRole('dialog');
  await dialog.getByTestId('schedule-form-title').fill(title);
  await dialog.getByTestId('schedule-form-date').fill('2030-10-27');
  await dialog.getByTestId('schedule-form-start-time').fill('02:30');
  await dialog.getByTestId('schedule-form-end-time').fill('03:30');
  await dialog.getByRole('combobox', { name: 'Повтор' }).selectOption('weekly');
  await dialog.getByRole('spinbutton').fill('3');
  await dialog.getByRole('checkbox', { name: 'Занятие без учеников' }).check();
  let posts = 0;
  page.on('request', request => {
    if (new URL(request.url()).pathname === endpoint && request.method() === 'POST') {
      posts++;
    }
  });
  const created = page.waitForResponse(response => new URL(response.url()).pathname === endpoint && response.request().method() === 'POST');
  await dialog.getByTestId('schedule-form-submit').click();
  const response = await created;
  expect(response.ok()).toBe(true);
  const series = await response.json() as TestRecurringEvent;
  expect(series.seriesId).toBeTruthy();
  cleanup.push(async () => {
    expect((await page.request.delete(`/api/ApiSchedule/${SCHOOL_ID}/series/${series.seriesId}`)).ok()).toBe(true);
  });
  await expect(dialog).toBeHidden();
  expect(posts).toBe(1);
  expect(response.request().postDataJSON()).toMatchObject(rule);
  const events = await readSeries();
  expect(events).toHaveLength(3);
  expect(events[0].id).toBe(series.id);
  expect(new Set(events.map(event => event.id)).size).toBe(3);
  expect(new Set(events.map(event => event.room)).size).toBe(3);
  for (const [index, event] of events.entries()) {
    expect(event).toMatchObject({ ...rule, seriesId: series.seriesId });
    expect(event.id).toBeTruthy();
    expect(event.room).toBeTruthy();
    expect(Date.parse(event.startUtc)).toBe(start + index * week);
    expect(Date.parse(event.occurrenceStartUtc)).toBe(start + index * week);
    expect(Date.parse(event.endUtc)).toBe(start + index * week + HOUR_MS);
    expect(Date.parse(event.recurrenceEndUtc)).toBe(start + 2 * week);
  }

  const middle = await openEvent(page, events[1].id);
  await middle.getByTestId('schedule-event-edit').click();
  await expect(page.getByTestId('schedule-form-start-time')).toHaveValue('01:30');
  await page.getByTestId('schedule-form-description').fill('Вторая встреча');
  const saved = page.waitForResponse(result => new URL(result.url()).pathname === `${endpoint}/${events[1].id}`
    && result.request().method() === 'PATCH');
  await page.getByTestId('schedule-form-submit').click();
  expect((await saved).ok()).toBe(true);
  await expect(page.getByTestId('schedule-form-submit')).toBeHidden();
  expect((await readSeries())[1]).toMatchObject({
    id: events[1].id, room: events[1].room, startUtc: events[1].startUtc, endUtc: events[1].endUtc, description: 'Вторая встреча',
  });
  const edited = await openEvent(page, events[1].id);
  await edited.getByTestId('schedule-event-delete').click();
  const removed = page.waitForResponse(result => new URL(result.url()).pathname === `${endpoint}/${events[1].id}`
    && result.request().method() === 'DELETE');
  await page.getByTestId('schedule-delete-confirm').click();
  expect((await removed).ok()).toBe(true);
  expect((await page.request.get(`${endpoint}/${events[1].id}`)).status()).toBe(404);
  expect(await readSeries()).toMatchObject([events[0], events[2]].map(({ id, room, startUtc }) => ({ id, room, startUtc })));
});

test('SCHEDULE-18: a shared recurring lesson opens beyond this month and stays visible after week navigation', async ({ actors }) => {
  const { page, cleanup } = await actors('teacher');
  const endpoint = `/api/ApiSchedule/${SCHOOL_ID}/events`;
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + 70);
  start.setUTCHours(12, 0, 0, 0);
  const next = new Date(start);
  next.setUTCDate(next.getUTCDate() + 7);
  const title = uniqueName('Повторяющееся занятие');
  const series = await readJson<TestEvent & { seriesId: string }>(await page.request.post(endpoint, {
    data: {
      title, startUtc: start.toISOString(), endUtc: new Date(start.getTime() + HOUR_MS).toISOString(),
      isRecurring: true, recurrenceFrequency: 'Week', recurrenceInterval: 1, recurrenceEndUtc: next.toISOString(),
    },
  }));
  cleanup.push(async () => {
    expect((await page.request.delete(`/api/ApiSchedule/${SCHOOL_ID}/series/${series.seriesId}`)).ok()).toBe(true);
  });
  const occurrences = await readJson<TestEvent[]>(await page.request.get(endpoint, {
    params: { fromUtc: next.toISOString(), toUtc: new Date(next.getTime() + HOUR_MS).toISOString() },
  }));
  const target = occurrences.find(event => event.title === title);
  expect(target?.id).toBeTruthy();
  const dialog = await openEvent(page, target!.id);
  await expect(dialog.getByTestId('schedule-event-title')).toHaveText(title);
  await dialog.getByTestId('schedule-event-close').click();
  await chooseScheduleView(page, 'События');
  const calendar = page.getByTestId('schedule-calendar');
  await expect(calendar.getByText(title, { exact: true })).toBeVisible();
  await page.getByTestId('schedule-next').click();
  await expect(calendar).toBeVisible();
  await expect(calendar.getByText(title, { exact: true })).toHaveCount(0);
  await page.getByTestId('schedule-previous').click();
  await expect(calendar.getByText(title, { exact: true })).toBeVisible();
});

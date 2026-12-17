import { chooseScheduleView } from './schedule-view.utils';
import { devices } from '@playwright/test';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { test, expect } from './fixtures';
import type { Actor, TestEvent } from './flows.type';
import { createEvent, uniqueName } from './flows.utils';
import { SCHOOL_PATH } from './core.const';

async function createCalendarWeek(actor: Actor) {
  await actor.page.clock.setFixedTime(new Date());
  const week = await actor.page.evaluate(() => {
    const today = new Date();
    const todayIndex = (today.getDay() + 6) % 7;
    const monday = new Date(today);
    monday.setDate(today.getDate() - todayIndex);
    const days = Array.from({ length: 7 }, (_, index) => {
      const start = new Date(monday);
      start.setDate(monday.getDate() + index);
      start.setHours(index === 0 ? 6 : index === 1 ? 7 : index === 6 ? 22 : 9 + index, index === 1 ? 30 : 0, 0, 0);
      return {
        startUtc: start.toISOString(),
        endUtc: new Date(start.getTime() + 45 * 60000).toISOString(),
        label: start.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
        slotDate: `${start.getFullYear()}-${start.getMonth() + 1}-${start.getDate()}`,
      };
    });
    return { days, todayIndex };
  });
  const events: TestEvent[] = [];
  const titles = ['Раннее занятие', 'Геометрия', 'Разбор задач', 'Повторение', 'Практика', 'Консультация', 'Позднее занятие'];
  for (const [index, day] of week.days.entries()) {
    events.push(await createEvent(actor, {
      title: uniqueName(titles[index]).slice(0, titles[index].length + 9),
      description: 'Описание календарного занятия',
      startUtc: day.startUtc,
      endUtc: day.endUtc,
      attendees: [],
    }));
  }
  return { ...week, events };
}

async function expectControlsToFit(page: Page, width: number) {
  const controls = page.getByRole('group', { name: 'Вид расписания', exact: true });
  for (const name of ['День', 'Неделя', 'События']) {
    const button = controls.getByRole('button', { name, exact: true });
    await expect(button).toBeVisible();
    const bounds = await button.evaluate(element => {
      const textNode = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode();
      if (!textNode) {
        throw new Error('The calendar view control has no visible label');
      }
      const range = document.createRange();
      range.selectNodeContents(textNode);
      const text = range.getBoundingClientRect();
      const control = element.getBoundingClientRect();
      return { left: control.left, right: control.right, textLeft: text.left, textRight: text.right };
    });
    expect(bounds.left).toBeGreaterThanOrEqual(0);
    expect(bounds.right).toBeLessThanOrEqual(width + 1);
    expect(bounds.textLeft).toBeGreaterThanOrEqual(bounds.left - 1);
    expect(bounds.textRight).toBeLessThanOrEqual(bounds.right + 1);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

async function expectWorkspaceToFit(page: Page, width: number) {
  const header = page.getByRole('banner');
  await expect(header.getByRole('heading', { name: 'Расписание' })).toBeVisible();
  const workspace = page.getByTestId('schedule-workspace');
  await expect(workspace).toBeVisible();
  const bounds = await workspace.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeCloseTo(0, 0);
  const headerBounds = await header.boundingBox();
  expect(bounds!.y).toBeCloseTo(headerBounds!.y + headerBounds!.height, 0);
  expect(bounds!.width).toBeCloseTo(width, 0);
  const mobileNav = page.getByTestId('nav-mobile-more');
  await expect(mobileNav).toBeInViewport({ ratio: 1 });
  const navigationBounds = await mobileNav.boundingBox();
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(navigationBounds!.y + 1);
  await mobileNav.click();
  const school = page.getByRole('button', { name: /CI School/ });
  const profile = page.getByTestId('profile-open').filter({ visible: true });
  for (const control of [school, profile]) {
    await expect(control).toBeInViewport({ ratio: 1 });
    const controlBounds = await control.boundingBox();
    expect(controlBounds!.x).toBeGreaterThanOrEqual(0);
    expect(controlBounds!.x + controlBounds!.width).toBeLessThanOrEqual(width);
  }
  await profile.click();
  await expect(page).toHaveURL('/app/profile');
  await page.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(page).toHaveURL(`${SCHOOL_PATH}/schedule`);
}

async function expectListEvent(calendar: Locator, page: Page, event: TestEvent) {
  const item = calendar.getByRole('listitem').filter({ has: page.getByRole('heading', { name: event.title, exact: true }) });
  await expect(item).toBeVisible();
  return item;
}

async function capture(page: Page, testInfo: TestInfo, name: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await testInfo.attach(name, {
    body: await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true, animations: 'disabled' }),
    contentType: 'image/png',
  });
}

for (const width of [320, 444]) {
  test(`SCHEDULE-15: ${width}px сохраняет все дни недели, подписи и детали занятия`, async ({ actors }, testInfo) => {
    const actor = await actors('teacher', { ...devices['Pixel 5'], viewport: { width, height: 900 } });
    const week = await createCalendarWeek(actor);
    const { page } = actor;
    await page.goto(`${SCHOOL_PATH}/schedule`);
    await expectWorkspaceToFit(page, width);
    const controls = page.getByRole('group', { name: 'Вид расписания', exact: true });
    const calendar = page.getByTestId('schedule-calendar');
    await expect(controls.getByRole('button', { name: 'День', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expectControlsToFit(page, width);
    await expectListEvent(calendar, page, week.events[week.todayIndex]);
    await capture(page, testInfo, `calendar-${width}-day`);

    for (const view of ['Неделя', 'События']) {
      await controls.getByRole('button', { name: view, exact: true }).click();
      if (view === 'Неделя') {
        await expect(calendar.getByRole('region')).toHaveCount(7);
        expect(await calendar.getByRole('region').evaluateAll(groups => groups.map(group => group.getAttribute('aria-label')))).toEqual(week.days.map(day => day.label));
        for (const [index, day] of week.days.entries()) {
          const group = calendar.getByRole('region', { name: day.label, exact: true });
          await group.scrollIntoViewIfNeeded();
          await expect(group).toBeVisible();
          await expect(group.getByRole('heading', { level: 2 })).toHaveCSS('font-weight', '400');
          await expect(group.getByRole('heading', { name: week.events[index].title, exact: true })).toBeVisible();
          const bounds = await group.boundingBox();
          expect(bounds).not.toBeNull();
          expect(bounds!.x).toBeGreaterThanOrEqual(0);
          expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
        }
      } else {
        for (const event of week.events) {
          await expectListEvent(calendar, page, event);
        }
      }
      await controls.scrollIntoViewIfNeeded();
      await expectControlsToFit(page, width);
      await capture(page, testInfo, `calendar-${width}-${view === 'Неделя' ? 'week' : 'events'}`);
    }

    const late = await expectListEvent(calendar, page, week.events[6]);
    const open = late.getByRole('button', { name: 'Открыть занятие', exact: true });
    await open.click();
    const dialog = page.getByRole('dialog', { name: 'Детали занятия' });
    await expect(dialog.getByTestId('schedule-event-title')).toHaveText(week.events[6].title);
    await expect(dialog.getByText('Описание календарного занятия', { exact: true })).toBeVisible();
    await expect(dialog.getByTestId('schedule-event-edit')).toBeVisible();
    await expect(dialog.getByTestId('schedule-event-delete')).toBeVisible();
    await expect(page).toHaveURL(url => url.searchParams.get('eventId') === week.events[6].id && Boolean(url.searchParams.get('share')));
    await capture(page, testInfo, `calendar-${width}-details`);
    await dialog.getByTestId('schedule-event-close').click();
    await expect(dialog).toBeHidden();
    await expect(controls.getByRole('button', { name: 'События', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await open.click();
    await expect(dialog.getByTestId('schedule-event-title')).toHaveText(week.events[6].title);
  });
}

test('SCHEDULE-16: широкая сетка недели открывается на 08:00 и показывает ранние занятия, боковая панель остаётся закреплённой', async ({ actors }, testInfo) => {
  const actor = await actors('teacher', { viewport: { width: 1920, height: 900 } });
  const week = await createCalendarWeek(actor);
  const { page } = actor;
  await page.goto(`${SCHOOL_PATH}/schedule`);
  const workspace = page.getByTestId('schedule-workspace');
  const main = page.getByRole('main');
  const sidebar = page.getByRole('complementary', { name: 'Навигация по календарю' });
  const calendar = page.getByTestId('schedule-calendar');
  await chooseScheduleView(page, 'Неделя');
  const grid = calendar.getByRole('region', { name: 'Временная сетка недели' });
  const firstSlot = grid.getByTestId(`schedule-slot-${week.days[0].slotDate}-8`);
  await expect(firstSlot).toBeInViewport();
  const firstHour = grid.getByText('08:00', { exact: true });
  await expect(firstHour).toBeInViewport();
  const bounds = (await workspace.boundingBox())!;
  const header = (await page.getByRole('banner').boundingBox())!;
  const sidebarBounds = (await sidebar.boundingBox())!;
  const gridBounds = (await grid.boundingBox())!;
  const workspaceRight = await main.evaluate(element => element.getBoundingClientRect().left + element.clientWidth);
  expect(sidebarBounds.y).toBeCloseTo(header.y + header.height, 0);
  expect(bounds.x + bounds.width).toBeCloseTo(workspaceRight, 0);
  expect(gridBounds.x).toBeCloseTo(sidebarBounds.x + sidebarBounds.width + 1, 0);
  expect(gridBounds.x + gridBounds.width).toBeCloseTo(workspaceRight, 0);
  await expect(calendar).toHaveCSS('overflow', 'visible');
  await expect(grid).toHaveCSS('overflow', 'visible');
  await expect(sidebar).toHaveCSS('position', 'sticky');
  await expect(sidebar).toHaveCSS('overflow', 'visible');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  const initialScroll = 8 * 64;
  await expect(main).toHaveJSProperty('scrollTop', initialScroll);
  const hourBounds = (await firstHour.boundingBox())!;
  await page.mouse.move(hourBounds.x + hourBounds.width / 2, hourBounds.y + hourBounds.height / 2);
  await expect(main).toHaveJSProperty('scrollTop', initialScroll);
  await page.mouse.wheel(0, 320);
  await expect.poll(() => main.evaluate(element => element.scrollTop)).toBeGreaterThan(initialScroll);
  expect((await sidebar.boundingBox())!.y).toBeCloseTo(sidebarBounds.y, 0);
  const todayButton = page.getByTestId('schedule-today');
  await expect(todayButton).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Вид расписания' })).toBeInViewport();
  await expect(calendar.locator('[data-testid^="schedule-slot-"]')).toHaveCount(7 * 24);
  const expectedSlots = week.days.flatMap(day => Array.from({ length: 24 }, (_, index) => `schedule-slot-${day.slotDate}-${index}`));
  expect(await calendar.locator('[data-testid^="schedule-slot-"]').evaluateAll(slots => slots.map(slot => slot.getAttribute('data-testid')))).toEqual(expectedSlots);
  for (const day of week.days) {
    await expect(calendar.getByText(day.slotDate.split('-')[2], { exact: true })).toHaveCSS('font-weight', '400');
  }
  const dialog = page.getByRole('dialog', { name: 'Детали занятия' });
  await page.mouse.wheel(0, -1200);
  await expect(main).toHaveJSProperty('scrollTop', 0);
  for (const event of week.events.slice(0, 2)) {
    const earlyEvent = calendar.getByRole('button', { name: new RegExp(`^${event.title} · `) });
    await expect(earlyEvent).toBeInViewport();
    await earlyEvent.click();
    await expect(dialog.getByTestId('schedule-event-title')).toHaveText(event.title);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
  const lateEvent = calendar.getByRole('button', { name: new RegExp(`^${week.events[6].title} · `) });
  await expect(lateEvent).toHaveAccessibleName(/22:00/);
  await lateEvent.press('Enter');
  await expect(dialog.getByTestId('schedule-event-title')).toHaveText(week.events[6].title);
  await expect(dialog.getByText('Описание календарного занятия', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(lateEvent).toBeFocused();
  for (const direction of ['schedule-next', 'schedule-previous']) {
    await page.getByTestId(direction).click();
    await expect(lateEvent).toHaveCount(0);
    await todayButton.click();
    await expect(todayButton).toHaveCount(0);
    await expect(lateEvent).toBeVisible();
  }
  await calendar.getByTestId(`schedule-slot-${week.days[week.todayIndex].slotDate}-10`).scrollIntoViewIfNeeded();
  await capture(page, testInfo, 'calendar-desktop-week');
  await chooseScheduleView(page, 'События');
  await expectListEvent(calendar, page, week.events[0]);
  await chooseScheduleView(page, 'День');
  const currentDay = await expectListEvent(calendar, page, week.events[week.todayIndex]);
  await capture(page, testInfo, 'calendar-desktop-day');
  await currentDay.getByRole('button', { name: 'Открыть занятие', exact: true }).click();
  await expect(dialog.getByTestId('schedule-event-title')).toHaveText(week.events[week.todayIndex].title);
});

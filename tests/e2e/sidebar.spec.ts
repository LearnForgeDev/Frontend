import { test, expect } from './fixtures';
import { login } from './auth.utils';
import { SCHOOL_PATH } from './core.const';
import { SIDEBAR_DESKTOP_VIEWPORT, SIDEBAR_SHORT_DESKTOP_VIEWPORT } from './sidebar.const';

test.use({ viewport: SIDEBAR_DESKTOP_VIEWPORT });

test('низкое окно сохраняет доступ к разделам и переключателю сайдбара', async ({ page }) => {
  await page.setViewportSize(SIDEBAR_SHORT_DESKTOP_VIEWPORT);
  await login(page, 'teacher');
  await page.goto(`${SCHOOL_PATH}/today`);
  const sidebar = page.getByRole('complementary').first();
  const navigation = sidebar.getByRole('navigation', { name: 'Разделы школы' });
  const collapse = sidebar.getByRole('button', { name: 'Свернуть меню', exact: true });
  await expect(collapse).toBeInViewport({ ratio: 1 });
  await navigation.getByRole('button', { name: 'Ученики', exact: true }).click();
  await expect(page).toHaveURL(`${SCHOOL_PATH}/students`);
  await expect(collapse).toBeInViewport({ ratio: 1 });
  await collapse.click();
  const expand = sidebar.getByRole('button', { name: 'Развернуть меню', exact: true });
  await expect(expand).toBeInViewport({ ratio: 1 });
  await navigation.getByRole('button', { name: 'Сегодня', exact: true }).click();
  await expect(page).toHaveURL(`${SCHOOL_PATH}/today`);
  await expect(expand).toBeInViewport({ ratio: 1 });
  await expand.click();
  await expect(collapse).toBeInViewport({ ratio: 1 });
});

test('сайдбар сворачивается, освобождает место и сохраняет навигацию', async ({ page }, testInfo) => {
  await login(page, 'teacher');
  await page.goto(`${SCHOOL_PATH}/today`);
  const sidebar = page.getByRole('complementary').first();
  const main = page.getByRole('main').first();
  const navigation = sidebar.getByRole('navigation', { name: 'Разделы школы' });
  await expect(navigation.getByRole('button', { name: 'Расписание', exact: true })).toBeVisible();
  const expanded = await sidebar.boundingBox();
  const mainBefore = await main.boundingBox();
  expect(expanded).not.toBeNull();
  expect(mainBefore).not.toBeNull();
  await page.getByRole('button', { name: 'Свернуть меню', exact: true }).click();
  const expand = page.getByRole('button', { name: 'Развернуть меню', exact: true });
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(async () => (await sidebar.boundingBox())!.width).toBeLessThan(expanded!.width);
  await expect.poll(async () => (await main.boundingBox())!.x).toBeLessThan(mainBefore!.x);
  expect(await navigation.innerText()).toBe('');
  await sidebar.getByRole('button', { name: 'CI School', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Все школы', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await navigation.getByRole('button', { name: 'Расписание', exact: true }).click();
  await expect(page).toHaveURL(`${SCHOOL_PATH}/schedule`);
  await expect(expand).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('sidebar-collapsed.png'), fullPage: true });
  await expand.click();
  await expect(page.getByRole('button', { name: 'Свернуть меню', exact: true })).toHaveAttribute('aria-expanded', 'true');
  await expect(navigation.getByText('Расписание', { exact: true })).toBeVisible();
  await expect.poll(async () => (await sidebar.boundingBox())!.width).toBe(expanded!.width);
  await page.screenshot({ path: testInfo.outputPath('sidebar-expanded.png'), fullPage: true });
});

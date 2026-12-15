import { openProfile, showProfileAction } from './navigation.utils';
import { test, expect } from './fixtures';
import { SCHOOL_ID, SCHOOL_PATH } from './core.const';
import { expireStoredJwt } from './auth.utils';
import { SESSION_REFRESH_PATH } from './session-refresh.const';

for (const entry of ['/', '/auth']) {
  test(`AUTH-10: ${entry} opens a saved session without showing login`, async ({ actors }) => {
    const { page } = await actors();
    let release!: () => void;
    const gate = new Promise<void>(resolve => {
      release = resolve;
    });
    await page.route(`**${SESSION_REFRESH_PATH}`, async route => {
      await gate;
      await route.continue();
    });
    const refresh = page.waitForRequest(`**${SESSION_REFRESH_PATH}`);
    try {
      await page.goto(entry);
      await refresh;
      await expect(page).toHaveURL(entry);
      await expect(page.getByTestId('session-restore-login')).toBeVisible();
      await expect(page.getByTestId('auth-login-submit')).toHaveCount(0);
      await expect(page.getByRole('navigation', { name: 'Разделы школы' })).toHaveCount(0);
    } finally {
      release();
    }
    await expect(page).toHaveURL(`${SCHOOL_PATH}/today`);
    await expect(page.getByRole('heading', { name: /^Сегодня,/ })).toBeVisible();
  });
}

test('SESSION-05 SESSION-09: истёкший JWT запускает один refresh перед параллельными чтениями', async ({ actors }) => {
  const { page } = await actors();
  const initialStudents = page.waitForResponse(response => response.url().endsWith(`/ApiStudents/${SCHOOL_ID}`));
  await page.goto(`${SCHOOL_PATH}/today`);
  expect((await initialStudents).ok()).toBe(true);
  await expect(page.getByRole('heading', { name: /^Сегодня,/ })).toBeVisible();
  let refreshCount = 0;
  page.on('request', request => {
    if (request.url().endsWith('/ApiAuth/refreshToken')) {
    refreshCount++;
  }
  });
  await expireStoredJwt(page);
  const students = page.waitForResponse(response => response.url().endsWith(`/ApiStudents/${SCHOOL_ID}`));
  const groups = page.waitForResponse(response => response.url().endsWith(`/ApiStudentGroups/${SCHOOL_ID}`));
  await page.getByTestId('nav-desktop-students').click();
  expect((await students).ok()).toBe(true);
  expect((await groups).ok()).toBe(true);
  expect(refreshCount).toBe(1);
  await expect(page.getByRole('table', { name: 'Ученики школы' })).toBeVisible();
  await page.getByRole('tab', { name: 'Приглашения' }).click();
  await expect(page.getByRole('heading', { name: 'Приглашения', exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('user_identity')!).exp > Date.now())).toBe(true);
});

test('SESSION-08: поздний ответ уроков не восстанавливает пользователя после выхода', { tag: '@ui-errors' }, async ({ actors }) => {
  const { page } = await actors();
  await page.goto(`${SCHOOL_PATH}/today`);
  await expect(await showProfileAction(page)).toBeVisible();
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  const ready = new Promise<void>(resolve => {
    started = resolve;
  });
  await page.route(`**/api/ApiLessons/${SCHOOL_ID}/all`, async route => {
    const response = await route.fetch();
    started();
    await gate;
    await route.fulfill({ response });
  });
  try {
    await page.goto(`${SCHOOL_PATH}/lessons`);
    await ready;
    await openProfile(page);
    await page.getByTestId('profile-logout').click();
    await expect(page.getByTestId('auth-login-submit')).toBeVisible();
  } finally {
    release();
    await page.unrouteAll({ behavior: 'wait' });
  }
  expect(await page.evaluate(() => localStorage.getItem('user_identity'))).toBeNull();
  await page.goto(`${SCHOOL_PATH}/lessons`);
  await expect(page.getByTestId('auth-login-submit')).toBeVisible();
  await expect(page.getByTestId('nav-desktop-lessons')).toHaveCount(0);
});

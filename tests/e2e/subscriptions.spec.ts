import { test, expect } from './fixtures';
import { SCHOOL_ID, SCHOOL_PATH } from './core.const';

test('School owners can quote limits down to current usage without starting a payment', async ({ actors }) => {
  const { page } = await actors('owner');
  const path = `/api/schools/${SCHOOL_ID}/subscription/quote`;
  const quote = page.waitForResponse(response => response.url().endsWith(path) && response.request().method() === 'POST');
  await page.goto(`${SCHOOL_PATH}/subscription`);
  await expect(page.getByRole('heading', { name: 'Тариф «Конструктор»' })).toBeVisible();
  expect((await quote).status()).toBe(200);
  const input = page.getByLabel('Ученики, новый лимит');
  const floor = Number(await input.getAttribute('min'));
  expect(floor).toBeGreaterThan(0);
  await input.fill('0');
  await input.blur();
  await expect(input).toHaveValue(String(floor));
  await expect(page.getByLabel('Уменьшить лимит: ученики')).toBeDisabled();
});

test('A mock renewal survives leaving the checkout and reloading the school', async ({ actors }) => {
  const { page } = await actors('owner');
  const path = `/api/schools/${SCHOOL_ID}/subscription`;
  const state = () => page.waitForResponse(response => response.url().endsWith(path) && response.request().method() === 'GET');
  const before = state();
  await page.goto(`${SCHOOL_PATH}/subscription`);
  const original = await (await before).json();
  expect(original.paymentMode).toBe('mock');
  await expect(page.getByText(/Тестовая оплата/)).toBeVisible();
  await page.getByRole('button', { name: /^(Перейти к оплате|К оплате)$/ }).click();
  await expect(page.getByRole('button', { name: 'Я оплатил' })).toBeVisible();
  await page.goto(`${SCHOOL_PATH}/subscription`);
  const confirm = page.getByRole('button', { name: 'Я оплатил' });
  await expect(confirm).toBeVisible();
  const after = state();
  await confirm.click();
  const renewal = await (await after).json();
  expect(renewal.pendingOrderId).toBeNull();
  expect(Date.parse(renewal.expiresAt)).toBeGreaterThan(Date.parse(original.expiresAt));
  const reload = state();
  await page.reload();
  expect((await (await reload).json()).expiresAt).toBe(renewal.expiresAt);
  await expect(confirm).toHaveCount(0);
});

test('A school teacher cannot open subscription settings', async ({ actors }) => {
  const { page } = await actors('teacher');
  await page.goto(`${SCHOOL_PATH}/subscription`);
  await expect(page).toHaveURL(`${SCHOOL_PATH}/today`);
  await expect(page.getByText('Настройки школы')).toHaveCount(0);
});

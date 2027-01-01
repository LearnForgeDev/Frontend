import { test, expect } from './fixtures';
import { SCHOOL_ID, SCHOOL_PATH } from './core.const';
import { loginAdmin } from './admin.utils';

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

test('A mock renewal waits for administrator confirmation and survives reloading the school', async ({ actors, page: admin }) => {
  const { page } = await actors('owner');
  const path = `/api/schools/${SCHOOL_ID}/subscription`;
  const state = () => page.waitForResponse(response => response.url().endsWith(path) && response.request().method() === 'GET');
  const before = state();
  await page.goto(`${SCHOOL_PATH}/subscription`);
  const original = await (await before).json();
  expect(original.paymentMode).toBe('mock');
  await expect(page.getByText(/Тестовая оплата/)).toBeVisible();
  const checkout = page.waitForResponse(response => response.url().endsWith(path + '/checkout') && response.request().method() === 'POST');
  await page.getByRole('button', { name: /^(Перейти к оплате|К оплате)$/ }).click();
  const order = await (await checkout).json();
  await expect(page.getByText(/Ожидаем подтверждения оплаты администратором/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Я оплатил' })).toHaveCount(0);
  await page.goto(`${SCHOOL_PATH}/subscription`);
  const refresh = page.getByRole('button', { name: 'Проверить статус' });
  await expect(refresh).toBeVisible();
  await loginAdmin(admin);
  const payments = await admin.request.get('/Admin/Payments');
  expect(payments.ok()).toBe(true);
  const html = await payments.text();
  expect(html).toContain(order.id);
  const token = html.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/)?.[1];
  expect(token).toBeTruthy();
  const confirmed = await admin.request.post('/Admin/ConfirmMockPayment', {
    form: { orderId: order.id, __RequestVerificationToken: token! }, maxRedirects: 0,
  });
  expect(confirmed.status()).toBe(302);
  const after = state();
  await refresh.click();
  const renewal = await (await after).json();
  expect(renewal.pendingOrderId).toBeNull();
  expect(Date.parse(renewal.expiresAt)).toBeGreaterThan(Date.parse(original.expiresAt));
  const reload = state();
  await page.reload();
  expect((await (await reload).json()).expiresAt).toBe(renewal.expiresAt);
  await expect(refresh).toHaveCount(0);
});

test('A school teacher cannot open subscription settings', async ({ actors }) => {
  const { page } = await actors('teacher');
  await page.goto(`${SCHOOL_PATH}/subscription`);
  await expect(page).toHaveURL(`${SCHOOL_PATH}/today`);
  await expect(page.getByText('Настройки школы')).toHaveCount(0);
});

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ApplicationProvider from '@/Assets/Components/ApplicationProvider/ApplicationProvider';
import type { SchoolSubscription, SelectedLimits, SubscriptionSelection } from '@/Endpoints/Subscriptions/subscriptions.type';
import WorkspaceFrame from '@/Services/AppShell/components/WorkspaceFrame/WorkspaceFrame';
import SubscriptionPage from './SubscriptionPage';
import { checkoutDestination, minimumLimits, paymentLink, selectLimits } from './SubscriptionPage.utils';

const client = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock(import('@/Endpoints/factory/factory'), async original => {
  const factory = await original();
  return { ...factory, createQueryFnWithRefresh: () => Object.assign(factory.createQueryFnWithRefresh(), client) };
});
vi.mock('@/Services/AppShell/hooks/useCurrentSchool', () => ({
  useCurrentSchool: () => ({
    school: { schoolPublicId: 'school', schoolName: 'Школа' },
    capabilities: { canManageSchool: true },
  }),
}));

const PATH = '/api/schools/school/subscription';
const ORDER = 'abd40dc2-244f-4684-963f-f8dddf4cba3d';
const RETURN = `?schoolPublicId=school&orderId=${ORDER}`;
const DEFAULTS = { students: 10, moderators: 1, storageGb: 5, storageBytes: 5_000_000_000 };
const PLAN = {
  code: 'custom', name: 'Конструктор', periodMonths: 1, basePrice: 0, currency: 'RUB',
  students: { minimum: 0, maximum: 1000, step: 1, default: 10, pricePerStep: 2000 },
  moderators: { minimum: 0, maximum: 100, step: 1, default: 1, pricePerStep: 5000 },
  storageGb: { minimum: 0, maximum: 500, step: 1, default: 5, pricePerStep: 1000 },
  defaults: DEFAULTS,
};
const FREE: SchoolSubscription = {
  pendingOrderId: null, upcoming: [],
  status: 'free', planCode: 'free', planName: 'Бесплатный', paymentMode: 'yookassa', paymentReviewOrderId: null,
  limits: { students: 5, moderators: 0, storageGb: 1, storageBytes: 1_000_000_000 },
  expiresAt: null, usage: { students: 4, moderators: 0, storageBytes: 0, reservedBytes: 0 }, plans: [PLAN],
};
const ACTIVE = { ...FREE, status: 'active', planCode: PLAN.code, planName: PLAN.name, limits: DEFAULTS, expiresAt: '2027-01-15T12:00:00Z' };

function quote(limits: SelectedLimits, amount = 30000) {
  return { data: { quoteId: 'original', planCode: PLAN.code, limits, currency: 'RUB', periodMonths: 1, amount } };
}

function rejection(status: number, code: string, usage = FREE.usage) {
  return { isAxiosError: true, response: { status, data: { code, usage, orderId: ORDER } } };
}

function open(search = '') {
  render(<MemoryRouter initialEntries={['/app/subscription' + search]}>
    <ApplicationProvider><WorkspaceFrame><SubscriptionPage /></WorkspaceFrame></ApplicationProvider>
  </MemoryRouter>);
}

function pay() {
  return screen.getByRole<HTMLButtonElement>('button', { name: 'Перейти к оплате' });
}

function students() {
  return screen.getByLabelText<HTMLInputElement>('Ученики, новый лимит');
}

async function ready() {
  await waitFor(() => expect(pay().disabled).toBe(false));
}

beforeEach(() => {
  client.get.mockReset().mockResolvedValue({ data: FREE });
  client.post.mockReset().mockImplementation((_path: string, selection: SubscriptionSelection) => Promise.resolve(quote(selection.limits)));
});

afterEach(cleanup);

describe('subscription settings', () => {
  it('starts on free limits, ignores late quotes, and resets to the catalog defaults', async () => {
    let finish!: (value: ReturnType<typeof quote>) => void;
    client.post.mockImplementationOnce(() => new Promise(resolve => {
      finish = resolve;
    }));
    open();
    await screen.findByText('Бесплатный тариф');
    expect(screen.getByText('Только владелец')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Видеозвонки' })).toHaveProperty('pathname', '/app/settings');
    await waitFor(() => expect(client.post).toHaveBeenCalledTimes(1));
    expect(client.post.mock.calls[0][0]).toBe(PATH + '/quote');
    const plus = screen.getByLabelText('Увеличить лимит: ученики');
    fireEvent.click(plus);
    fireEvent.click(plus);
    expect(pay().disabled).toBe(true);
    await ready();
    expect(client.post).toHaveBeenCalledTimes(2);
    expect(client.post.mock.calls[1][1].limits).toEqual({ students: 12, moderators: 1, storageGb: 5 });
    await act(async () => finish(quote(DEFAULTS, 99000)));
    expect(screen.queryByText(/990\s*₽/)).toBeNull();
    expect(screen.getByText(/300\s*₽/)).toBeTruthy();
    fireEvent.click(screen.getByText('Сбросить'));
    expect(students().value).toBe('10');
  });

  it('aligns seats and decimal storage including reservations up to whole steps', () => {
    const plan = { ...PLAN, storageGb: { ...PLAN.storageGb, minimum: 1, step: 3 } };
    const floor = minimumLimits(plan, { students: 17, moderators: 4, storageBytes: 4_000_000_000, reservedBytes: 1 });
    expect(floor).toEqual({ students: 17, moderators: 4, storageGb: 7 });
    expect(selectLimits(plan, floor, DEFAULTS)).toEqual(floor);
  });

  it('uses the expired plan date and raises the selection on a quote conflict', async () => {
    client.get.mockResolvedValue({ data: { ...FREE, status: 'expired', expiresAt: ACTIVE.expiresAt } });
    client.post.mockRejectedValueOnce(rejection(409, 'subscription_below_usage', { ...FREE.usage, students: 21 }));
    open();
    await ready();
    expect(screen.getByText(/Подписка закончилась/).textContent).toContain(new Date(ACTIVE.expiresAt).toLocaleDateString('ru-RU', { dateStyle: 'long' }));
    expect(students().value).toBe('21');
    expect(screen.getByText('21 из 5')).toBeTruthy();
    expect(client.post.mock.calls[1][1].limits.students).toBe(21);
  });

  it('recovers the quote, reuses the checkout identity on an uncertain retry, then enforces fresh usage', async () => {
    client.post.mockRejectedValueOnce(new Error());
    open();
    fireEvent.click(await screen.findByText('Повторить'));
    await ready();
    client.post.mockRejectedValueOnce(new Error()).mockRejectedValueOnce(rejection(409, 'subscription_below_usage', { ...FREE.usage, students: 14 }));
    fireEvent.click(pay());
    fireEvent.click(pay());
    await screen.findByText(/Не удалось перейти/);
    expect(client.post).toHaveBeenCalledTimes(3);
    fireEvent.click(pay());
    await screen.findByText(/Расход вырос/);
    await ready();
    expect(client.post.mock.calls[2][0]).toBe(PATH + '/checkout');
    expect(client.post.mock.calls[2][1].checkoutId).toBeTruthy();
    expect(client.post.mock.calls[3][1]).toEqual(client.post.mock.calls[2][1]);
    expect(students().value).toBe('14');
  });

  it('consumes checkout conflicts once even when usage grows again before the next quote', async () => {
    open();
    await ready();
    for (const count of [11, 12]) {
      client.post.mockRejectedValueOnce(rejection(409, 'subscription_below_usage', { ...FREE.usage, students: count }));
    }
    fireEvent.click(pay());
    await waitFor(() => expect(students().value).toBe('12'));
    await ready();
    expect(client.post.mock.calls.map(([, request]) => request.limits.students)).toEqual([10, 10, 11, 12]);
    expect(students().min).toBe('12');
  });

  it('restarts state loading after a slow order retry recovers from a network failure', async () => {
    let finish!: () => void;
    client.get.mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ data: FREE })
      .mockImplementationOnce(() => new Promise(resolve => {
        finish = () => resolve({ data: { id: ORDER, status: 'paid' } });
      })).mockResolvedValueOnce({ data: ACTIVE });
    open(RETURN);
    fireEvent.click(await screen.findByText('Проверить ещё раз'));
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Проверить ещё раз' }).disabled).toBe(true));
    expect(client.get).toHaveBeenCalledTimes(3);
    await act(async () => finish());
    await screen.findByText('Оплата прошла. Подписка обновлена.');
    expect(screen.getByText('Тариф «Конструктор»')).toBeTruthy();
    expect(client.get.mock.calls.map(([url]) => url)).toEqual([PATH + '/checkout/' + ORDER, PATH, PATH + '/checkout/' + ORDER, PATH]);
  });

  it('waits for the server to confirm a payment and then reloads the applied subscription', async () => {
    const order = { id: ORDER, paymentMode: 'yookassa', status: 'pending', quote: quote(DEFAULTS).data, paymentUrl: 'https://yoomoney.ru/pay' };
    client.get.mockResolvedValueOnce({ data: order }).mockResolvedValueOnce({ data: FREE })
      .mockResolvedValueOnce({ data: { ...order, status: 'paid' } }).mockResolvedValueOnce({ data: ACTIVE });
    open(RETURN);
    const refresh = await screen.findByText('Проверить статус');
    expect(client.get.mock.calls[0][0]).toBe(PATH + '/checkout/' + ORDER);
    expect(screen.getByText('Продолжить оплату').getAttribute('href')).toBe(order.paymentUrl);
    expect(screen.queryByText('Перейти к оплате')).toBeNull();
    expect(screen.getByText(/Ученики — 10, преподаватели — 1/)).toBeTruthy();
    fireEvent.click(refresh);
    await screen.findByText('Оплата прошла. Подписка обновлена.');
    expect(screen.getByText('Тариф «Конструктор»')).toBeTruthy();
    expect(client.get.mock.calls[3][0]).toBe(PATH);
  });

  it('keeps the existing plan after decline and does not fall back to simulated checkout', async () => {
    client.get.mockResolvedValueOnce({ data: { status: 'declined' } }).mockResolvedValueOnce({ data: { ...ACTIVE, paymentMode: 'unavailable' } });
    open(RETURN);
    await screen.findByText(/Платёж отклонён/);
    expect(screen.getByText(/Действует до/)).toBeTruthy();
    expect(screen.getByText(/Оплата временно недоступна/)).toBeTruthy();
    expect(pay().disabled).toBe(true);
  });

  it('rejects another school’s payment return and never requests its order', async () => {
    open(RETURN.replace('=school&', '=other&'));
    await screen.findByText(/Не удалось проверить платёж/);
    expect(client.get).toHaveBeenCalledTimes(1);
    expect(pay().disabled).toBe(true);
    fireEvent.click(screen.getByText('Закрыть'));
    await ready();
  });

  it('fails closed on denial and unavailable payment credentials', async () => {
    client.get.mockRejectedValueOnce(rejection(403, 'denied'));
    open();
    await screen.findByText(/только владелец школы/);
    expect(client.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Повторить'));
    await ready();
    client.post.mockRejectedValueOnce(rejection(503, 'payment_unavailable'));
    fireEvent.click(pay());
    await screen.findByText(/Оплата временно недоступна/);
  });

  it('keeps usage visible without selling invalid limits above the catalog maximum', async () => {
    client.get.mockResolvedValue({ data: { ...FREE, usage: { ...FREE.usage, students: 1001 } } });
    open();
    await screen.findByText(/1001 из 5/);
    expect(screen.queryAllByRole('slider')).toHaveLength(0);
    expect(client.post).not.toHaveBeenCalled();
  });

  it.each(['checkout', 'return', 'reload'])('blocks duplicate payment during reconciliation on %s', async entry => {
    const review = rejection(409, 'subscription_payment_review');
    if (entry === 'reload') {
      client.get.mockResolvedValueOnce({ data: { ...FREE, paymentMode: 'unavailable', paymentReviewOrderId: ORDER } });
    }
    if (entry === 'return') {
      client.get.mockRejectedValueOnce(review);
    }
    open(entry === 'return' ? RETURN : '');
    if (entry === 'checkout') {
      await ready();
      client.post.mockRejectedValueOnce(review);
      fireEvent.click(pay());
    }
    expect((await screen.findByText(/Не платите повторно/)).textContent).toContain(ORDER);
    expect(pay().disabled).toBe(true);
    expect(screen.queryByText(/Попробуйте/)).toBeNull();
  });

  it('requires confirmation of any changed payment before leaving the workspace', () => {
    const expected = { ...quote(DEFAULTS).data, limits: DEFAULTS };
    const order = { id: ORDER, paymentMode: 'yookassa', status: 'pending', quote: expected, paymentUrl: 'https://yoomoney.ru/pay', appliedUntil: null } as const;
    expect(checkoutDestination('school', order, expected)).toBe(order.paymentUrl);
    expect(checkoutDestination('school', order, { ...expected, amount: 1 })).toBe('/app/subscription' + RETURN);
    expect(checkoutDestination('school', { ...order, status: 'paid' }, expected)).toBe('/app/subscription' + RETURN);
  });

  it('shows the revised quote and waits for a new confirmation before checkout', async () => {
    open();
    await ready();
    const updated = { ...quote(DEFAULTS, 42000).data, quoteId: 'updated' };
    client.post.mockRejectedValueOnce({
      isAxiosError: true, response: { status: 409, data: { code: 'subscription_quote_changed', quote: updated } },
    });
    fireEvent.click(pay());
    await screen.findByText(/Условия изменились/);
    await ready();
    expect(screen.getByText(/420\s*₽/)).toBeTruthy();
    expect(client.post).toHaveBeenCalledTimes(2);
    expect(client.post.mock.calls[1][1].quoteId).toBe('original');
    expect(screen.queryByText('Продолжить оплату')).toBeNull();
    client.post.mockRejectedValueOnce(new Error());
    fireEvent.click(pay());
    await screen.findByText(/Не удалось перейти/);
    expect(client.post.mock.calls[2][1].quoteId).toBe('updated');
  });

  it.each(['reload', 'network', 'other tab'])('recovers the school order after %s', async entry => {
    const order = { id: ORDER, paymentMode: 'yookassa', status: 'pending', quote: quote(DEFAULTS).data, paymentUrl: 'https://yoomoney.ru/pay' };
    if (entry !== 'reload') {
      client.get.mockResolvedValueOnce({ data: FREE });
    }
    client.get.mockResolvedValueOnce({ data: { ...FREE, pendingOrderId: ORDER } }).mockResolvedValueOnce({ data: order });
    open();
    if (entry !== 'reload') {
      await ready();
      client.post.mockRejectedValueOnce(entry === 'network' ? new Error() : rejection(409, 'subscription_pending'));
      fireEvent.click(pay());
    }
    expect((await screen.findByText('Продолжить оплату')).getAttribute('href')).toBe(order.paymentUrl);
    expect(client.get.mock.calls.at(-1)?.[0]).toBe(PATH + '/checkout/' + ORDER);
    expect(screen.queryByText('Я оплатил')).toBeNull();
    expect(screen.queryByText('Перейти к оплате')).toBeNull();
  });

  it('recovers the selected school’s pending mock order despite a foreign return URL', async () => {
    const localId = '20ee365a-18ec-442f-841a-578c7d728888';
    const order = { id: localId, paymentMode: 'mock', status: 'pending', quote: quote(DEFAULTS).data, paymentUrl: null };
    client.get.mockResolvedValueOnce({ data: { ...FREE, paymentMode: 'mock', pendingOrderId: localId } })
      .mockResolvedValueOnce({ data: order });
    open(RETURN.replace('=school&', '=other&'));
    const refresh = await screen.findByText('Проверить статус');
    expect(screen.queryByText('Я оплатил')).toBeNull();
    expect(screen.getByText(/Ожидаем подтверждения оплаты администратором/)).toBeTruthy();
    expect(client.get.mock.calls.map(([url]) => url)).toEqual([PATH, PATH + '/checkout/' + localId]);
    client.get.mockResolvedValueOnce({ data: { ...order, status: 'paid' } })
      .mockResolvedValueOnce({ data: { ...ACTIVE, paymentMode: 'mock' } });
    fireEvent.click(refresh);
    await screen.findByText('Оплата прошла. Подписка обновлена.');
    expect(screen.queryByText(/Не удалось проверить платёж/)).toBeNull();
    expect(client.get.mock.calls.map(([url]) => url)).toEqual([PATH, PATH + '/checkout/' + localId, PATH + '/checkout/' + localId, PATH]);
    expect(client.post.mock.calls.every(([url]) => url === PATH + '/quote')).toBe(true);
  });

  it('checks the displayed pending order instead of a previous paid order in the URL', async () => {
    const pendingId = '20ee365a-18ec-442f-841a-578c7d728888';
    const previous = { id: ORDER, paymentMode: 'mock', status: 'paid', quote: quote(DEFAULTS).data, paymentUrl: null };
    const pending = { ...previous, id: pendingId, status: 'pending' };
    const active = { ...ACTIVE, paymentMode: 'mock' };
    client.get.mockResolvedValueOnce({ data: previous })
      .mockResolvedValueOnce({ data: { ...active, pendingOrderId: pendingId } })
      .mockResolvedValueOnce({ data: pending });
    open(RETURN);
    const refresh = await screen.findByText('Проверить статус');
    client.get.mockResolvedValueOnce({ data: { ...pending, status: 'declined' } })
      .mockResolvedValueOnce({ data: active });
    fireEvent.click(refresh);
    await screen.findByText('Платёж отклонён. Действующий тариф сохранён.');
    expect(screen.queryByText('Оплата прошла. Подписка обновлена.')).toBeNull();
    expect(client.get.mock.calls.slice(-2).map(([url]) => url)).toEqual([PATH + '/checkout/' + pendingId, PATH]);
  });

  it('waits for administrator confirmation of a mock order and refreshes the paid periods', async () => {
    const mock = { ...FREE, paymentMode: 'mock' };
    const order = { id: ORDER, paymentMode: 'mock', status: 'pending', quote: quote(DEFAULTS).data, paymentUrl: null };
    client.get.mockResolvedValueOnce({ data: mock }).mockResolvedValueOnce({ data: order })
      .mockResolvedValueOnce({ data: { ...mock, pendingOrderId: ORDER } })
      .mockResolvedValueOnce({ data: { ...order, status: 'paid' } })
      .mockResolvedValueOnce({ data: { ...ACTIVE, paymentMode: 'mock', upcoming: [{ startsAt: ACTIVE.expiresAt, limits: DEFAULTS }] } });
    open();
    await ready();
    expect(screen.getByText(/Тестовая оплата/)).toBeTruthy();
    client.post.mockResolvedValueOnce({ data: order });
    fireEvent.click(pay());
    const refresh = await screen.findByText('Проверить статус');
    expect(screen.queryByText('Я оплатил')).toBeNull();
    fireEvent.click(refresh);
    await screen.findByText('Оплата прошла. Подписка обновлена.');
    expect(screen.getByText(/начнут действовать оплаченные лимиты/)).toBeTruthy();
    expect(client.post.mock.calls.filter(([url]) => url === PATH + '/checkout/' + ORDER + '/confirm-mock')).toHaveLength(0);
    expect(screen.queryByText('Я оплатил')).toBeNull();
  });

  it.each([['mock', 'yookassa'], ['unavailable', 'mock'], ['yookassa-test', 'yookassa-test']])(
    'hides mock confirmation in %s mode for %s orders', async (paymentMode, orderMode) => {
      client.get.mockResolvedValueOnce({ data: { id: ORDER, paymentMode: orderMode, status: 'pending', paymentUrl: 'https://yoomoney.ru/pay', quote: quote(DEFAULTS).data } })
        .mockResolvedValueOnce({ data: { ...FREE, paymentMode } });
      open(RETURN);
      await screen.findByText('Проверить статус');
      expect(screen.queryByText('Я оплатил')).toBeNull();
      if (paymentMode !== orderMode) {
        expect(screen.queryByText('Продолжить оплату')).toBeNull();
      }
    },
  );

  it('only accepts trusted HTTPS confirmation links', () => {
    expect(paymentLink('https://yoomoney.ru/checkout')).toBe('https://yoomoney.ru/checkout');
    for (const url of [null, 'invalid', 'http://yoomoney.ru', 'blob:https://yoomoney.ru/x', 'https://yoomoney.ru.evil.org', 'https://user@yoomoney.ru']) {
      expect(paymentLink(url)).toBeNull();
    }
  });
});

import { StrictMode } from 'react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { USER_STORAGE_KEY } from '@/Storage/UserContext/UserContext.const';
import { AlternateSignIn } from './components/AlternateSignIn/AlternateSignIn';
import { SecuritySection } from './components/SecuritySection/SecuritySection';
import OAuthCompletionPage from './OAuthCompletionPage';

const mocks = vi.hoisted(() => ({
  getAvailability: vi.fn(),
  getMethods: vi.fn(),
  startOAuth: vi.fn(),
  completeOAuth: vi.fn(),
  signUp: vi.fn(),
  startEmail: vi.fn(),
  verifyEmail: vi.fn(),
  createAction: vi.fn(),
  confirmPassword: vi.fn(),
  removeMethod: vi.fn(),
  redirectToProvider: vi.fn(),
  setUser: vi.fn(),
  restoredUser: vi.fn(),
}));

vi.mock('@/Endpoints/AccountSecurity/accountSecurity', () => ({ accountSecurity: mocks }));
vi.mock('./accountSecurity.navigation', async (importOriginal) => ({
  ...await importOriginal<Record<string, unknown>>(),
  redirectToProvider: mocks.redirectToProvider,
}));
vi.mock('@/Services/Auth/hooks/useUser', () => ({ useUser: () => ({ setUser: mocks.setUser, user: mocks.restoredUser() }) }));

const identity = {
  userPublicId: 'account', userName: 'Ученик', refreshToken: 'refresh-token', userRoles: [],
  jwtToken: 'header.' + btoa(JSON.stringify({ exp: 4_000_000_000 })) + '.signature',
};
const FLOW_ID = 'a4d76d14-a691-49f8-8ff1-311e9ed194de';
const availability = {
  yandex: { signIn: true, enroll: true },
  vk: { signIn: true, enroll: true },
  email: { signIn: true, enroll: true },
};

function rememberGuestFlow(returnTo: string) {
  sessionStorage.setItem('learnforge:oauth-attempt', JSON.stringify({
    kind: 'guest', accountId: null, expires: Date.now() + 60_000, flowId: FLOW_ID, returnTo,
  }));
}

function defer<Result>() {
  let resolve!: (result: Result) => void;
  const promise = new Promise<Result>((finish) => {
    resolve = finish;
  });
  return { promise, resolve };
}

async function requestLoginCode(path = '/auth/login') {
  const { unmount } = renderAt(path, <AlternateSignIn mode="login" disabled={false} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Войти по коду из письма' }));
  fireEvent.change(screen.getByLabelText(/^Электронная почта/), { target: { value: 'learner@example.test' } });
  const send = screen.getByRole('button', { name: 'Получить код' });
  fireEvent.click(send);
  return { send, unmount };
}

function Location() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="Маршрут">{pathname}{search}{hash}</output>;
}

function renderAt(path: string, element: ReactNode, destination = <p>Страница аккаунта</p>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>
    <MemoryRouter initialEntries={[path]}>
      <Location />
      <Routes>
        <Route path={path.split('?')[0]} element={element} />
        <Route path="*" element={destination} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getAvailability.mockResolvedValue(availability);
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.removeItem(USER_STORAGE_KEY);
});

describe('Additional sign-in methods', () => {
  it.each([
    ['/auth/login', 'login', 'yandex', 'Войти с Яндекс ID'],
    ['/auth/register', 'register', 'vk', 'Войти с VK ID для регистрации'],
  ] as const)('starts %s for %s with the original invitation', async (route, mode, provider, label) => {
    const returnTo = '/onboarding?invite=invitation#join';
    const authorizationUrl = provider === 'yandex' ? 'https://oauth.yandex.ru/authorize' : 'https://id.vk.ru/authorize';
    mocks.startOAuth.mockResolvedValue({ authorizationUrl, flowId: FLOW_ID });
    renderAt(route + '?returnTo=' + encodeURIComponent(returnTo), <AlternateSignIn mode={mode} disabled={false} />);
    fireEvent.click(await screen.findByRole('button', { name: label }));
    await waitFor(() => expect(mocks.redirectToProvider).toHaveBeenCalledWith(
      provider, authorizationUrl, { kind: 'guest', accountId: null, flowId: FLOW_ID, returnTo },
    ));
    expect(mocks.startOAuth).toHaveBeenCalledWith(provider, { intent: 'signIn', returnTo });
  });

  it('creates a passwordless account after confirmation and preserves the full invitation path', async () => {
    const returnTo = '/onboarding?invite=invitation#join';
    rememberGuestFlow(returnTo);
    mocks.completeOAuth.mockResolvedValue({ kind: 'signupRequired', returnTo });
    mocks.signUp.mockResolvedValue({ kind: 'signedIn', session: identity, returnTo });
    renderAt('/auth/complete', <OAuthCompletionPage />);
    expect((await screen.findByRole('link', { name: 'Войти в существующий аккаунт' })).getAttribute('href'))
      .toBe('/auth/login?returnTo=' + encodeURIComponent(returnTo));
    fireEvent.change(screen.getByLabelText(/^Имя пользователя/), { target: { value: 'Ученик' } });
    fireEvent.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
    await waitFor(() => expect(screen.getByLabelText('Маршрут').textContent).toBe(returnTo));
    expect(mocks.signUp).toHaveBeenCalledWith(FLOW_ID, 'Ученик', expect.any(AbortSignal));
    expect(mocks.setUser).toHaveBeenCalledWith(expect.objectContaining({ userPublicId: 'account' }));
  });

  it('offers to restart after a cancelled provider flow', async () => {
    const returnTo = '/app/calls?room=meeting#join';
    rememberGuestFlow(returnTo);
    mocks.completeOAuth.mockResolvedValue({ kind: 'cancelled', returnTo });
    renderAt('/auth/complete', <OAuthCompletionPage />);
    expect((await screen.findByRole('alert')).textContent).toContain('Вход через сервис отменён');
    expect(screen.getByRole('link', { name: 'Вернуться ко входу' }).getAttribute('href'))
      .toBe('/auth/login?returnTo=' + encodeURIComponent(returnTo));
    expect(mocks.setUser).not.toHaveBeenCalled();
  });

  it('supports an email code retry and returns to a meeting', async () => {
    const returnTo = '/app/calls?room=meeting#join';
    mocks.startEmail.mockResolvedValue({ challengeId: 'challenge', retryAfterSeconds: 60 });
    mocks.verifyEmail.mockRejectedValueOnce({ isAxiosError: true, response: { status: 400, data: { code: 'invalid_code' } } });
    mocks.verifyEmail.mockResolvedValueOnce({ kind: 'signedIn', session: identity, returnTo });
    await requestLoginCode('/auth/login?returnTo=' + encodeURIComponent(returnTo));
    const code = await screen.findByLabelText(/^Код из письма/);
    expect(code.getAttribute('autocomplete')).toBe('one-time-code');
    expect(document.activeElement).toBe(code);
    expect(screen.getByRole('button', { name: /^Отправить снова через/ })).toHaveProperty('disabled', true);
    fireEvent.change(code, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить код' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Неверный код');
    fireEvent.change(code, { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить код' }));
    await waitFor(() => expect(screen.getByLabelText('Маршрут').textContent).toBe(returnTo));
    expect(mocks.startEmail).toHaveBeenCalledWith({ purpose: 'signIn', email: 'learner@example.test', returnTo });
    expect(mocks.verifyEmail).toHaveBeenLastCalledWith('challenge', '654321', 'signIn', expect.any(AbortSignal));
  });
});

function switchAccount() {
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify({ ...identity, userPublicId: 'replacement' }));
}

describe.each(['unmount', 'other account'])('Leaving guest sign-in via %s', reason => {
  const leave = (unmount: () => void) => reason === 'unmount' ? unmount() : switchAccount();

  it('ignores a delayed provider redirect', async () => {
    const authorization = { authorizationUrl: 'https://oauth.yandex.ru/authorize', flowId: FLOW_ID };
    const delayed = defer<typeof authorization>();
    mocks.startOAuth.mockReturnValue(delayed.promise);
    const { unmount } = renderAt('/auth/login', <AlternateSignIn mode="login" disabled={false} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Войти с Яндекс ID' }));
    expect(mocks.startOAuth).toHaveBeenCalledOnce();
    leave(unmount);
    await act(async () => delayed.resolve(authorization));
    expect(mocks.redirectToProvider).not.toHaveBeenCalled();
  });

  it('ignores a late email verification', async () => {
    const result = { kind: 'signedIn', session: identity, returnTo: '/app' };
    const delayed = defer<typeof result>();
    mocks.startEmail.mockResolvedValue({ challengeId: 'challenge', retryAfterSeconds: 60 });
    mocks.verifyEmail.mockReturnValue(delayed.promise);
    const { unmount } = await requestLoginCode();
    fireEvent.change(await screen.findByLabelText(/^Код из письма/), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить код' }));
    expect(mocks.verifyEmail).toHaveBeenCalledOnce();
    const signal = mocks.verifyEmail.mock.calls[0][3];
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal).toHaveProperty('aborted', false);
    leave(unmount);
    expect(signal).toHaveProperty('aborted', reason === 'unmount');
    await act(async () => delayed.resolve(result));
    expect(mocks.setUser).not.toHaveBeenCalled();
  });

  it.each(['callback', 'signup'] as const)('ignores a late provider %s', async (phase) => {
    const returnTo = '/app';
    const result = { kind: 'signedIn', session: identity, returnTo };
    const delayed = defer<typeof result>();
    const pending = phase === 'callback' ? mocks.completeOAuth : mocks.signUp;
    rememberGuestFlow(returnTo);
    if (phase === 'signup') {
      mocks.completeOAuth.mockResolvedValue({ kind: 'signupRequired', returnTo });
    }
    pending.mockReturnValue(delayed.promise);
    const { unmount } = renderAt('/auth/complete', <OAuthCompletionPage />);
    if (phase === 'signup') {
      fireEvent.change(await screen.findByLabelText(/^Имя пользователя/), { target: { value: 'Ученик' } });
      fireEvent.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
    }
    expect(pending).toHaveBeenCalledOnce();
    const signal = pending.mock.calls[0][2];
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal).toHaveProperty('aborted', false);
    leave(unmount);
    await Promise.resolve();
    expect(signal).toHaveProperty('aborted', reason === 'unmount');
    await act(async () => delayed.resolve(result));
    expect(mocks.setUser).not.toHaveBeenCalled();
  });
});

describe('Email retries', () => {
  it('stops a resend when another tab signs in', async () => {
    mocks.startEmail.mockResolvedValue({ challengeId: 'challenge', retryAfterSeconds: 0 });
    await requestLoginCode();
    const resend = await screen.findByRole('button', { name: 'Отправить код снова' });
    switchAccount();
    fireEvent.click(resend);
    expect((await screen.findByRole('alert')).textContent).toContain('Время подтверждения истекло');
    expect(mocks.startEmail).toHaveBeenCalledOnce();
  });

  it('keeps the send cooldown from a rate-limited code request', async () => {
    mocks.startEmail.mockRejectedValue({
      isAxiosError: true, response: { status: 429, data: { code: 'rate_limited' }, headers: { 'retry-after': '45' } },
    });
    const { send } = await requestLoginCode();
    expect(await screen.findByText(/Запросить код снова можно через/)).toBeTruthy();
    expect(send).toHaveProperty('disabled', true);
  });

  it('requests a new email code immediately after the old challenge exhausts its guesses', async () => {
    mocks.startEmail
      .mockResolvedValueOnce({ challengeId: 'old-code', retryAfterSeconds: 0 })
      .mockResolvedValueOnce({ challengeId: 'new-code', retryAfterSeconds: 60 });
    mocks.verifyEmail.mockRejectedValue({
      isAxiosError: true, response: { status: 429, data: { code: 'rate_limited' }, headers: { 'retry-after': '600' } },
    });
    await requestLoginCode();
    fireEvent.change(await screen.findByLabelText(/^Код из письма/), { target: { value: '123456' } });
    const verify = screen.getByRole('button', { name: 'Подтвердить код' });
    fireEvent.click(verify);
    expect((await screen.findByRole('alert')).textContent).toContain('Запросите новый код');
    expect(verify).toHaveProperty('disabled', true);
    const resend = screen.getByRole('button', { name: /^Отправить код снова$/ });
    expect(resend).toHaveProperty('disabled', false);
    fireEvent.click(resend);
    await waitFor(() => expect(verify).toHaveProperty('disabled', false));
    expect(mocks.startEmail).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText(/^Код из письма/)).toHaveProperty('value', '');
  });
});

describe('OAuth completion and account changes', () => {
  it.each(['missing', 'changed owner', 'restored user'])('skips the exchange for a guest flow with %s', async reason => {
    if (reason !== 'missing') {
      rememberGuestFlow('/app');
      switchAccount();
      mocks.restoredUser.mockReturnValue(reason === 'restored user' ? identity : null);
    }
    renderAt('/auth/complete', <OAuthCompletionPage />);
    expect((await screen.findByRole('alert')).textContent).toContain('Время подтверждения истекло');
    expect(mocks.completeOAuth).not.toHaveBeenCalled();
  });

  it('uses the single-use provider completion once in strict mode', async () => {
    const returnTo = '/app/calls?room=meeting#join';
    rememberGuestFlow(returnTo);
    const result = { kind: 'signedIn', session: identity, returnTo };
    const delayed = defer<typeof result>();
    mocks.completeOAuth.mockReturnValue(delayed.promise);
    renderAt('/auth/complete', <StrictMode><OAuthCompletionPage /></StrictMode>);
    await Promise.resolve();
    expect(mocks.completeOAuth).toHaveBeenCalledExactlyOnceWith(FLOW_ID, 'guest', expect.any(AbortSignal));
    expect(mocks.completeOAuth.mock.calls[0][2]).toHaveProperty('aborted', false);
    await act(async () => delayed.resolve(result));
    await waitFor(() => expect(screen.getByLabelText('Маршрут').textContent).toBe(returnTo));
    expect(mocks.setUser).toHaveBeenCalledOnce();
  });

  it('resumes a confirmed profile link after a provider round trip', async () => {
    const action = { kind: 'link', method: 'vk', actionId: 'profile-action' };
    sessionStorage.setItem('learnforge:oauth-attempt', JSON.stringify({
      kind: 'profile', expires: Date.now() + 60_000, flowId: FLOW_ID, accountId: 'account', action,
    }));
    mocks.restoredUser.mockReturnValue(identity);
    mocks.completeOAuth.mockResolvedValue({ kind: 'confirmed', actionId: action.actionId });
    mocks.getMethods.mockResolvedValue({ password: true, yandex: true, vk: false, email: null });
    mocks.startOAuth.mockResolvedValue({ authorizationUrl: 'https://id.vk.ru/authorize', flowId: FLOW_ID });
    renderAt('/auth/complete', <OAuthCompletionPage />, <SecuritySection accountId="account" />);
    const link = await screen.findByRole('button', { name: 'Войти с VK ID для привязки к аккаунту' });
    fireEvent.click(link);
    await waitFor(() => expect(mocks.startOAuth).toHaveBeenCalledWith(
      'vk', { intent: 'link', actionId: action.actionId },
    ));
    expect(mocks.completeOAuth).toHaveBeenCalledWith(FLOW_ID, 'profile', undefined);
    expect(mocks.setUser).not.toHaveBeenCalled();
  });

  it.each([undefined, 'different-account'])('rejects a pending provider confirmation for restored account %s', async (accountId) => {
    sessionStorage.setItem('learnforge:oauth-attempt', JSON.stringify({
      kind: 'profile', expires: Date.now() + 60_000, flowId: FLOW_ID, accountId: 'account',
      action: { kind: 'link', method: 'vk', actionId: 'profile-action' },
    }));
    mocks.restoredUser.mockReturnValue(accountId ? { ...identity, userPublicId: accountId } : null);
    renderAt('/auth/complete', <OAuthCompletionPage />);
    expect((await screen.findByRole('alert')).textContent).toContain('Время подтверждения истекло');
    expect(mocks.completeOAuth).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('learnforge:oauth-attempt')).toBeNull();
  });

  it('shows the original return path after an expired provider callback', async () => {
    const returnTo = '/onboarding?invite=invitation#join';
    rememberGuestFlow(returnTo);
    mocks.completeOAuth.mockRejectedValue({ isAxiosError: true, response: { status: 410, data: { code: 'expired' } } });
    renderAt('/auth/complete', <OAuthCompletionPage />);
    expect((await screen.findByRole('alert')).textContent).toContain('Время подтверждения истекло');
    expect(screen.getByRole('link', { name: 'Вернуться ко входу' }).getAttribute('href'))
      .toBe('/auth/login?returnTo=' + encodeURIComponent(returnTo));
  });
});

describe('Profile security', () => {
  it('keeps the existing email visible until the replacement code is verified', async () => {
    const methods = { password: true, yandex: false, vk: false, email: 'previous@example.test' };
    mocks.getMethods.mockResolvedValueOnce(methods).mockResolvedValue({ ...methods, email: 'next@example.test' });
    mocks.createAction.mockResolvedValue('action');
    mocks.confirmPassword.mockResolvedValue(undefined);
    mocks.startEmail.mockResolvedValue({ challengeId: 'challenge', retryAfterSeconds: 60 });
    mocks.verifyEmail.mockResolvedValue({ kind: 'methodsUpdated' });
    renderAt('/app/profile', <SecuritySection accountId="account" />);

    const email = await screen.findByLabelText(/^Новый адрес/);
    fireEvent.change(email, { target: { value: 'next@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Изменить почту' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Подтвердить паролем' }));
    fireEvent.change(screen.getByLabelText(/^Пароль/), { target: { value: 'existing-password' } });
    fireEvent.click(screen.getByRole('button', { name: /^Подтвердить$/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Отправить код на новый адрес' }));
    const code = await screen.findByLabelText(/^Код из письма/);
    expect(screen.getByText(/previous@example.test/)).toBeTruthy();
    fireEvent.change(code, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить код' }));
    expect(await screen.findByText(/Подтверждённая почта · next@example.test/)).toBeTruthy();
    expect(mocks.confirmPassword).toHaveBeenCalledWith('action', 'existing-password');
    expect(mocks.startEmail).toHaveBeenCalledWith({ purpose: 'setEmail', actionId: 'action' });
  });

  it('confirms provider removal with a code sent to the verified email', async () => {
    const methods = { password: false, yandex: false, vk: true, email: 'learner@example.test' };
    mocks.getMethods.mockResolvedValue(methods);
    mocks.createAction.mockResolvedValue('action');
    mocks.startEmail.mockResolvedValue({ challengeId: 'email-proof', retryAfterSeconds: 30 });
    mocks.verifyEmail.mockResolvedValue({ kind: 'confirmed', actionId: 'action' });
    mocks.removeMethod.mockResolvedValue({ ...methods, vk: false });
    renderAt('/app/profile', <SecuritySection accountId="account" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Отключить VK ID' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Подтвердить кодом из письма' }));
    fireEvent.click(screen.getByRole('button', { name: 'Отправить код на подтверждённый адрес' }));
    fireEvent.change(await screen.findByLabelText(/^Код из письма/), { target: { value: '000123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить код' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Отключить способ входа' }));
    expect(await screen.findByText('Способ входа отключён.')).toBeTruthy();
    expect(mocks.startEmail).toHaveBeenCalledWith({ purpose: 'reauth', actionId: 'action' });
    expect(mocks.verifyEmail).toHaveBeenCalledWith('email-proof', '000123', 'reauth', undefined);
    expect(mocks.removeMethod).toHaveBeenCalledWith('action');
  });

  it('opens the enrolled provider for a fresh proof', async () => {
    mocks.getMethods.mockResolvedValue({ password: false, yandex: true, vk: false, email: null });
    mocks.createAction.mockResolvedValue('action');
    mocks.startOAuth.mockResolvedValue({ authorizationUrl: 'https://oauth.yandex.ru/authorize', flowId: FLOW_ID });
    renderAt('/app/profile', <SecuritySection accountId="account" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Войти с VK ID для привязки к аккаунту' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Войти с Яндекс ID для подтверждения действия' }));
    await waitFor(() => expect(mocks.startOAuth).toHaveBeenCalledWith('yandex', { intent: 'reauth', actionId: 'action' }));
  });

  it('ignores a linked but disabled provider when protecting the last usable sign-in method', async () => {
    mocks.getAvailability.mockResolvedValue({ ...availability, vk: { signIn: false, enroll: false } });
    mocks.getMethods.mockResolvedValue({ password: false, yandex: true, vk: true, email: null });
    renderAt('/app/profile', <SecuritySection accountId="account" />);
    expect(await screen.findByRole('button', { name: 'Отключить Яндекс ID' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Отключить VK ID' })).toHaveProperty('disabled', false);
    expect(mocks.createAction).not.toHaveBeenCalled();
  });
});

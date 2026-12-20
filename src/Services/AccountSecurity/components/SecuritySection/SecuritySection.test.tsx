import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { accountSecurity } from '@/Endpoints/AccountSecurity/accountSecurity';
import { AUTH_VALIDATION_MESSAGES } from '@/Services/Auth/hooks/useAuthForm/useAuthForm.const';
import * as navigation from '../../accountSecurity.navigation';
import OAuthCompletionPage from '../../OAuthCompletionPage';
import { SecuritySection } from './SecuritySection';

vi.mock('@/Services/Auth/hooks/useUser', () => ({ useUser: () => ({ user: { userPublicId: 'account' } }) }));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

const methods = { password: false, yandex: true, vk: false, email: null };
const action = { kind: 'setPassword', method: 'password' };
const actionId = 'proof';
const valid = 'FirstPassword123';

function renderSecurity(state?: unknown) {
  vi.spyOn(accountSecurity, 'getAvailability').mockResolvedValue({
    yandex: { signIn: true, enroll: true },
    vk: { signIn: false, enroll: false },
    email: { signIn: false, enroll: false },
  });
  const client = new QueryClient();
  const router = createMemoryRouter([
    { path: '/app/profile', element: <SecuritySection accountId="account" userName="Ученик" /> },
    { path: '/auth/complete', element: <OAuthCompletionPage /> },
  ], { initialEntries: [{ pathname: '/app/profile', hash: '#security', state }] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return { client, router };
}

it('adds the first password only after Yandex reauthentication and updates the connected methods', async () => {
  const flowId = 'a4d76d14-a691-49f8-8ff1-311e9ed194de';
  const authorizationUrl = 'https://oauth.yandex.ru/authorize';
  vi.spyOn(accountSecurity, 'getMethods').mockResolvedValue(methods);
  vi.spyOn(accountSecurity, 'createAction').mockResolvedValue(actionId);
  vi.spyOn(accountSecurity, 'startOAuth').mockResolvedValue({ authorizationUrl, flowId });
  vi.spyOn(accountSecurity, 'completeOAuth').mockResolvedValue({ kind: 'confirmed', actionId });
  vi.spyOn(accountSecurity, 'setPassword').mockResolvedValue({ ...methods, password: true });
  vi.spyOn(navigation, 'redirectToProvider').mockImplementation((_provider, _url, attempt) => {
    sessionStorage.setItem('learnforge:oauth-attempt', JSON.stringify({ ...attempt, expires: Date.now() + 60_000 }));
  });
  const { client, router } = renderSecurity();

  fireEvent.click(await screen.findByRole('button', { name: 'Добавить пароль' }));
  const confirm = await screen.findByRole('button', { name: 'Войти с Яндекс ID для подтверждения действия' });
  expect(accountSecurity.createAction).toHaveBeenCalledExactlyOnceWith('account', action);
  expect(screen.queryByLabelText(/^Новый пароль/)).toBeNull();
  fireEvent.click(confirm);
  await waitFor(() => expect(navigation.redirectToProvider).toHaveBeenCalledExactlyOnceWith(
    'yandex', authorizationUrl, { kind: 'profile', accountId: 'account', flowId, action: { ...action, actionId } },
  ));
  expect(accountSecurity.startOAuth).toHaveBeenCalledExactlyOnceWith('yandex', { intent: 'reauth', actionId });

  await act(() => router.navigate('/auth/complete'));
  const password = await screen.findByLabelText(/^Новый пароль/);
  const repeat = screen.getByLabelText(/^Подтвердите пароль/);
  const save = screen.getByRole('button', { name: 'Сохранить пароль' });
  expect(accountSecurity.completeOAuth).toHaveBeenCalledExactlyOnceWith(flowId, 'profile', undefined);
  expect(navigation.readOAuthAttempt()).toBeNull();
  fireEvent.change(password, { target: { value: 'short1' } });
  fireEvent.change(repeat, { target: { value: 'short1' } });
  fireEvent.click(save);
  expect(await screen.findByText(AUTH_VALIDATION_MESSAGES.passwordRequirements)).toBeTruthy();
  fireEvent.change(password, { target: { value: valid } });
  fireEvent.click(save);
  expect(await screen.findByText(AUTH_VALIDATION_MESSAGES.mismatch)).toBeTruthy();
  expect(accountSecurity.setPassword).not.toHaveBeenCalled();

  fireEvent.change(repeat, { target: { value: valid } });
  fireEvent.click(save);
  expect(await screen.findByText('Пароль добавлен.')).toBeTruthy();
  expect(accountSecurity.setPassword).toHaveBeenCalledExactlyOnceWith('account', actionId, valid, valid);
  expect(client.getQueryData(['account-security', 'methods', 'account'])).toEqual({ ...methods, password: true });
  expect(await screen.findByText('Пароль · Подключён')).toBeTruthy();
  expect(screen.getByText('Имя для входа — Ученик')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Добавить пароль' })).toBeNull();
  expect(router.state.location).toMatchObject({ pathname: '/app/profile', hash: '#security', search: '' });
  expect(JSON.stringify([router.state.location, sessionStorage, localStorage])).not.toContain(valid);
});

it('refreshes methods and closes the form when a password was added in another tab', async () => {
  vi.spyOn(accountSecurity, 'getMethods').mockResolvedValueOnce(methods).mockResolvedValue({ ...methods, password: true });
  vi.spyOn(accountSecurity, 'setPassword').mockRejectedValue({
    isAxiosError: true, response: { status: 409, data: { code: 'password_exists' } },
  });
  renderSecurity({ kind: 'confirmed', accountId: 'account', action: { ...action, actionId } });
  fireEvent.change(await screen.findByLabelText(/^Новый пароль/), { target: { value: valid } });
  fireEvent.change(screen.getByLabelText(/^Подтвердите пароль/), { target: { value: valid } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить пароль' }));
  expect(await screen.findByText('Для этого аккаунта уже задан пароль.')).toBeTruthy();
  expect(await screen.findByText('Пароль · Подключён')).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Добавить пароль' })).toBeNull();
});

it('keeps new methods disabled while the only connected provider is unavailable', async () => {
  vi.spyOn(accountSecurity, 'getMethods').mockResolvedValue({ ...methods, yandex: false, vk: true });
  renderSecurity();
  expect(await screen.findByText(/Подключённые способы входа временно недоступны/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Добавить пароль' })).toHaveProperty('disabled', true);
  expect(screen.getByRole('button', { name: 'Войти с Яндекс ID для привязки к аккаунту' })).toHaveProperty('disabled', true);
});

import type { PropsWithChildren } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { authEndpoints } from '@/Endpoints/auth/auth.endpoints';
import { accountSecurity } from '@/Endpoints/AccountSecurity/accountSecurity';
import SessionQueryProvider from '@/Storage/QueryContext/SessionQueryProvider';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { UserProvider } from '@/Storage/UserContext/UserContext';
import { USER_STORAGE_KEY } from '@/Storage/UserContext/UserContext.const';
import { makeIdentity, storedIdentity } from './sessionRefresh.testSupport';
import AuthLayout from './Pages/AuthLayout/AuthLayout';
import RegisterPage from './Pages/RegisterPage/RegisterPage';

vi.mock('@/Assets/Components/ApplicationProvider/ApplicationProvider', () => ({
  default: ({ children }: PropsWithChildren) => children,
}));

const address = 'student@example.test';
const password = 'Registration123';
const identity = makeIdentity();
const destination = '/onboarding?invite=math#join';
const disabled = { signIn: false, enroll: false };

function Path() {
  const { pathname, search, hash } = useLocation();
  return <output data-testid="path">{pathname}{search}{hash}</output>;
}

function openRegistration(signIn = true, enroll = true) {
  vi.spyOn(accountSecurity, 'getAvailability').mockResolvedValue({ yandex: disabled, vk: disabled, email: { signIn, enroll } });
  render(<MemoryRouter initialEntries={['/auth/register?returnTo=' + encodeURIComponent(destination)]}>
    <SessionQueryProvider><UserProvider>
      <Path />
      <Routes>
        <Route element={<AuthLayout />}><Route path="/auth/register" element={<RegisterPage />} /></Route>
        <Route path="*" element={<p>Приглашение</p>} />
      </Routes>
    </UserProvider></SessionQueryProvider>
  </MemoryRouter>);
  fireEvent.change(screen.getByLabelText(/^Имя/), { target: { value: identity.userName } });
  fireEvent.change(screen.getByLabelText(/^Пароль/), { target: { value: password } });
  fireEvent.change(screen.getByLabelText(/^Подтвердите пароль/), { target: { value: password } });
}

async function submitAddress(value = address) {
  fireEvent.change(await screen.findByLabelText(/^Электронная почта/), { target: { value } });
  fireEvent.click(screen.getByTestId('auth-register-submit'));
}

async function expectInvitation() {
  await waitFor(() => expect(screen.getByTestId('path').textContent).toBe(destination));
  expect(storedIdentity().userPublicId).toBe(identity.userPublicId);
  expect(JSON.stringify(localStorage)).not.toContain(address);
  expect(JSON.stringify(localStorage)).not.toContain(password);
}

beforeEach(() => {
  vi.spyOn(authEndpoints, 'register').mockResolvedValue(identity);
  vi.spyOn(accountSecurity, 'createAction').mockResolvedValue('action');
  vi.spyOn(accountSecurity, 'confirmPassword').mockResolvedValue(undefined);
  vi.spyOn(accountSecurity, 'startEmail').mockResolvedValue({ challengeId: 'challenge', retryAfterSeconds: 60 });
  vi.spyOn(accountSecurity, 'verifyEmail').mockResolvedValue({ kind: 'methodsUpdated' });
});

afterEach(() => {
  cleanup();
  useGlobalContext.getState().auth.logout();
  localStorage.clear();
});

it('registers once, verifies the private address after the account remount and returns to the invitation', async () => {
  openRegistration();
  await submitAddress('bad-address');
  expect(authEndpoints.register).not.toHaveBeenCalled();
  await submitAddress();
  const code = await screen.findByLabelText(/^Код из письма/);
  expect(authEndpoints.register).toHaveBeenCalledExactlyOnceWith({ name: identity.userName, password, confirmPassword: password });
  expect(accountSecurity.createAction).toHaveBeenCalledExactlyOnceWith(identity.userPublicId, { kind: 'setEmail', method: 'email', email: address });
  expect(accountSecurity.confirmPassword).toHaveBeenCalledExactlyOnceWith('action', password);
  expect(accountSecurity.startEmail).toHaveBeenCalledExactlyOnceWith({ purpose: 'setEmail', actionId: 'action' });
  expect(screen.getByRole('button', { name: /^Отправить снова через/ })).toHaveProperty('disabled', true);
  expect(screen.getByTestId('path').textContent).not.toContain(address);
  fireEvent.change(code, { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Подтвердить код' }));
  await expectInvitation();
  expect(accountSecurity.verifyEmail).toHaveBeenCalledWith('challenge', '123456', 'setEmail', undefined);
});

it('preserves the created account when delivery fails and lets the user continue', async () => {
  vi.mocked(accountSecurity.startEmail).mockRejectedValue(new Error('offline'));
  openRegistration();
  await submitAddress();
  expect((await screen.findByRole('alert')).textContent).toContain('Войти можно по имени и паролю');
  fireEvent.click(screen.getByRole('button', { name: 'Продолжить без подтверждения' }));
  await expectInvitation();
  expect(authEndpoints.register).toHaveBeenCalledOnce();
});

it('can skip proof without linking the address', async () => {
  openRegistration();
  await submitAddress();
  fireEvent.click(await screen.findByRole('button', { name: 'Подтвердить позже' }));
  await expectInvitation();
  expect(accountSecurity.verifyEmail).not.toHaveBeenCalled();
});

it('ignores a registration response after another tab installs a different account', async () => {
  let complete!: (user: typeof identity) => void;
  vi.mocked(authEndpoints.register).mockReturnValue(new Promise(resolve => {
    complete = resolve;
  }));
  openRegistration();
  await submitAddress();
  await waitFor(() => expect(authEndpoints.register).toHaveBeenCalledOnce());
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify({ ...identity, userPublicId: 'replacement' }));
  await act(async () => complete(identity));
  await screen.findByRole('alert');
  expect(storedIdentity().userPublicId).toBe('replacement');
  expect(useGlobalContext.getState().auth.user).toBeNull();
  expect(accountSecurity.createAction).not.toHaveBeenCalled();
});

it('stops before password proof if another tab changes accounts', async () => {
  vi.mocked(accountSecurity.createAction).mockImplementation(async () => {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify({ ...identity, userPublicId: 'replacement' }));
    return 'action';
  });
  openRegistration();
  await submitAddress();
  await screen.findByRole('alert');
  expect(accountSecurity.confirmPassword).not.toHaveBeenCalled();
  expect(accountSecurity.startEmail).not.toHaveBeenCalled();
  expect(storedIdentity().userPublicId).toBe('replacement');
});

it('cancels the pending action on skip', async () => {
  let resolve!: (id: string) => void;
  vi.mocked(accountSecurity.createAction).mockReturnValue(new Promise(done => {
    resolve = done;
  }));
  openRegistration();
  await submitAddress();
  fireEvent.click(await screen.findByRole('button', { name: 'Продолжить без подтверждения' }));
  await expectInvitation();
  await act(async () => resolve('action'));
  expect(accountSecurity.confirmPassword).not.toHaveBeenCalled();
});

it('lets an existing user sign in from registration even while enrollment is paused', async () => {
  vi.mocked(accountSecurity.verifyEmail).mockResolvedValue({ kind: 'signedIn', session: identity, returnTo: destination });
  openRegistration(true, false);
  const signIn = await screen.findByRole('button', { name: 'Войти по коду из письма' });
  expect(screen.queryByLabelText(/^Электронная почта/)).toBeNull();
  fireEvent.click(signIn);
  fireEvent.change(screen.getByLabelText(/^Электронная почта/), { target: { value: address } });
  fireEvent.click(screen.getByRole('button', { name: 'Получить код' }));
  fireEvent.change(await screen.findByLabelText(/^Код из письма/), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Подтвердить код' }));
  await expectInvitation();
  expect(authEndpoints.register).not.toHaveBeenCalled();
  expect(accountSecurity.startEmail).toHaveBeenCalledWith({ purpose: 'signIn', email: address, returnTo: destination });
});

it('allows signup without email when enrollment is available', async () => {
  openRegistration();
  await submitAddress('');
  await expectInvitation();
  expect(accountSecurity.createAction).not.toHaveBeenCalled();
});

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { USER_STORAGE_KEY } from '@/Storage/UserContext/UserContext.const';
import { makeIdentity } from '../sessionRefresh.testSupport';
import { AuthFlowProvider } from '../contexts/AuthFlowContext';
import LoginPage from '../Pages/LoginPage/LoginPage';
import RegisterPage from '../Pages/RegisterPage/RegisterPage';
import { AUTH_VALIDATION_MESSAGES } from './useAuthForm/useAuthForm.const';
import type { AuthFormState, AuthMode } from './useAuthForm/useAuthForm.type';

const mocks = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn(), setUser: vi.fn(), toast: vi.fn() }));
vi.mock('@/Endpoints', () => ({ authEndpoints: mocks }));
vi.mock('@/Services/Auth/hooks/useUser', () => ({ useUser: () => ({ setUser: mocks.setUser }) }));
vi.mock('@/Storage/useToastStore', () => ({ useToast: () => ({ error: mocks.toast }) }));

function renderForm(mode: AuthMode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { container } = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/auth/${mode}`]}>
        <Routes>
          <Route path="/auth/login" element={<AuthFlowProvider key="login"><LoginPage /></AuthFlowProvider>} />
          <Route path="/auth/register" element={<AuthFlowProvider key="register"><RegisterPage /></AuthFlowProvider>} />
          <Route path="/app" element={<h1>Готово</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const form = container.querySelector('form');
  if (!form) {
    throw new Error('Auth form is missing');
  }
  return form;
}

function nativeInput(form: HTMLFormElement, name: keyof AuthFormState) {
  const input = form.elements.namedItem(name);
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`Named auth input ${name} is missing`);
  }
  return input;
}

function setNativeValues(form: HTMLFormElement, values: AuthFormState, mode: AuthMode) {
  nativeInput(form, 'name').value = values.name;
  nativeInput(form, 'password').value = values.password;
  if (mode === 'register') {
    nativeInput(form, 'confirmPassword').value = values.confirmPassword;
  }
}

function expectNativeValues(form: HTMLFormElement, values: AuthFormState, mode: AuthMode) {
  expect(nativeInput(form, 'name').value).toBe(values.name);
  expect(nativeInput(form, 'password').value).toBe(values.password);
  if (mode === 'register') {
    expect(nativeInput(form, 'confirmPassword').value).toBe(values.confirmPassword);
  }
}

beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  cleanup();
  localStorage.removeItem(USER_STORAGE_KEY);
});

describe('Native auth form values', () => {
  it('blocks another form while login is pending and unlocks after rejection', async () => {
    let rejectLogin!: (error: Error) => void;
    mocks.login.mockImplementation(() => new Promise((_resolve, reject) => {
      rejectLogin = reject;
    }));
    mocks.register.mockResolvedValue(makeIdentity());
    const form = renderForm('login');
    const values = { name: 'Автор', password: 'native-password1', confirmPassword: 'native-password1' };
    setNativeValues(form, values, 'login');
    fireEvent.submit(form);
    await waitFor(() => expect(mocks.login).toHaveBeenCalledOnce());

    fireEvent.click(screen.getByRole('link', { name: 'Зарегистрироваться' }));
    const submit = screen.getByTestId('auth-register-submit');
    const registerForm = submit.closest('form');
    if (!registerForm) {
      throw new Error('Register form is missing');
    }
    expect(submit.hasAttribute('disabled')).toBe(true);
    setNativeValues(registerForm, values, 'register');
    fireEvent.submit(registerForm);
    expect(mocks.register).not.toHaveBeenCalled();

    act(() => rejectLogin(new Error('offline')));
    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false));
    setNativeValues(registerForm, values, 'register');
    fireEvent.submit(registerForm);
    await waitFor(() => expect(mocks.register).toHaveBeenCalledWith(values));
    await waitFor(() => expect(mocks.setUser).toHaveBeenCalledOnce());
  });

  it('installs a successful login once after switching to registration', async () => {
    const identity = makeIdentity();
    let finishLogin!: (user: typeof identity) => void;
    mocks.login.mockImplementation(() => new Promise(resolve => {
      finishLogin = resolve;
    }));
    const form = renderForm('login');
    setNativeValues(form, { name: 'Автор', password: 'native-password1', confirmPassword: '' }, 'login');
    fireEvent.submit(form);
    await waitFor(() => expect(mocks.login).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole('link', { name: 'Зарегистрироваться' }));
    expect(screen.getByTestId('auth-register-submit').hasAttribute('disabled')).toBe(true);
    act(() => finishLogin(identity));
    expect(await screen.findByRole('heading', { name: 'Готово' })).toBeTruthy();
    expect(mocks.setUser).toHaveBeenCalledOnce();
    expect(mocks.register).not.toHaveBeenCalled();
  });

  it('ignores a completed submission after another tab installs a different account', async () => {
    const identity = makeIdentity();
    let finishLogin!: (user: typeof identity) => void;
    mocks.login.mockImplementation(() => new Promise((resolve) => {
      finishLogin = resolve;
    }));
    const form = renderForm('login');
    setNativeValues(form, { name: 'Автор', password: 'native-password1', confirmPassword: '' }, 'login');
    fireEvent.submit(form);
    await waitFor(() => expect(mocks.login).toHaveBeenCalledOnce());

    const replacement = { ...identity, userPublicId: 'replacement-account' };
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(replacement));
    act(() => finishLogin(identity));

    await waitFor(() => expect(screen.getByTestId('auth-login-submit').hasAttribute('disabled')).toBe(false));
    expect(mocks.setUser).not.toHaveBeenCalled();
    expect(localStorage.getItem(USER_STORAGE_KEY)).toBe(JSON.stringify(replacement));
  });

  it.each(['login', 'register'] as const)('submits %s values entered without React change events', async (mode) => {
    const values = { name: 'Автор', password: 'native-password1', confirmPassword: mode === 'register' ? 'native-password1' : '' };
    const form = renderForm(mode);
    expect(form.getAttribute('method')).toBe('post');
    const exp = Date.now() + 60_000;
    mocks[mode].mockResolvedValue({
      userPublicId: 'native-user', userName: values.name, userRoles: [], refreshToken: 'refresh',
      jwtToken: `header.${btoa(JSON.stringify({ exp: exp / 1000 }))}.signature`, exp,
    });
    setNativeValues(form, values, mode);

    fireEvent.submit(form);

    await waitFor(() => expect(mocks[mode]).toHaveBeenCalledWith(values));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Готово' })).toBeTruthy());
    expect(mocks.setUser).toHaveBeenCalledOnce();
  });

  it.each([
    { mode: 'login', values: { name: '', password: 'secret', confirmPassword: '' }, message: AUTH_VALIDATION_MESSAGES.name },
    { mode: 'login', values: { name: 'Автор', password: '', confirmPassword: '' }, message: AUTH_VALIDATION_MESSAGES.password },
    { mode: 'register', values: { name: 'Автор', password: 'valid-password1', confirmPassword: '' }, message: AUTH_VALIDATION_MESSAGES.confirmation },
    { mode: 'register', values: { name: 'Автор', password: 'valid-password1', confirmPassword: 'different' }, message: AUTH_VALIDATION_MESSAGES.mismatch },
  ] as const)('validates native $mode values and retains them after $message', ({ mode, values, message }) => {
    const form = renderForm(mode);
    setNativeValues(form, values, mode);

    fireEvent.submit(form);

    expect(screen.getByRole('alert').textContent).toContain(message);
    expectNativeValues(form, values, mode);
    expect(mocks[mode]).not.toHaveBeenCalled();
  });

  it.each(['login', 'register'] as const)('retains native %s values after a request failure and submits corrected values', async (mode) => {
    mocks[mode].mockRejectedValue(new Error('offline'));
    const values = { name: 'Автор', password: 'native-password1', confirmPassword: mode === 'register' ? 'native-password1' : '' };
    const form = renderForm(mode);
    setNativeValues(form, values, mode);

    fireEvent.submit(form);

    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expectNativeValues(form, values, mode);
    expect(screen.getByTestId(`auth-${mode}-submit`).hasAttribute('disabled')).toBe(false);
    const corrected = { ...values, password: 'corrected-password1', confirmPassword: mode === 'register' ? 'corrected-password1' : '' };
    setNativeValues(form, corrected, mode);
    fireEvent.submit(form);

    await waitFor(() => expect(mocks[mode]).toHaveBeenNthCalledWith(2, corrected));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledTimes(2));
    expectNativeValues(form, corrected, mode);
  });
});

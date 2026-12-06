import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, StaticRouter, useLocation } from 'react-router-dom';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '@mui/material';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { theme } from '@/Assets/theme';
import AppRoutes from '@/AppRoutes';
import SessionQueryProvider from '@/Storage/QueryContext/SessionQueryProvider';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { USER_STORAGE_KEY } from '@/Storage/UserContext/UserContext.const';
import { makeIdentity } from '@/Services/Auth/sessionRefresh.testSupport';
import { UserProvider } from '@/Storage/UserContext/UserContext';
import { authEndpoints } from '@/Endpoints/auth/auth.endpoints';
import { getServerSideProps } from '@/pages/[[...path]]';
import ServerErrorPage from '@/pages/_error';

vi.mock('@/Services/AppShell/AppShell', () => ({ default: () => null }));

function renderRequest(path: string) {
  return renderToString(<ThemeProvider theme={theme}>
    <StaticRouter location={path}>
      <SessionQueryProvider><UserProvider><AppRoutes /></UserProvider></SessionQueryProvider>
    </StaticRouter>
  </ThemeProvider>);
}

function CurrentPath() {
  const location = useLocation();
  return <output data-testid="current-auth-path">{location.pathname}{location.search}{location.hash}</output>;
}

function openEntry(path: string) {
  render(<ThemeProvider theme={theme}>
    <MemoryRouter initialEntries={[path]}>
      <SessionQueryProvider><UserProvider><AppRoutes /><CurrentPath /></UserProvider></SessionQueryProvider>
    </MemoryRouter>
  </ThemeProvider>);
}

describe('server route rendering', () => {
  afterEach(() => {
    cleanup();
    useGlobalContext.getState().auth.logout();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it.each([
    ['/auth/login', 'С возвращением', 'auth-login-submit'],
    ['/auth/register', 'Регистрация', 'auth-register-submit'],
  ])('renders the complete public form for %s without restoring browser credentials', (path, heading, submit) => {
    const readStorage = vi.spyOn(Storage.prototype, 'getItem');
    const refresh = vi.spyOn(authEndpoints, 'refreshToken');
    const html = renderRequest(path);
    expect(html).toContain(heading);
    expect(html).toContain('<form');
    expect(html).toContain('type="password"');
    expect(html).toContain(`data-testid="${submit}"`);
    expect(html).not.toContain('Загрузка раздела');
    expect(readStorage).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('keeps the OAuth callback separate from login redirects', async () => {
    openEntry('/auth/complete');
    expect(await screen.findByRole('heading', { name: 'Подтверждение входа' })).toBeTruthy();
    expect(screen.getByTestId('current-auth-path').textContent).toBe('/auth/complete');
  });

  it.each(['/', '/auth'])('preserves query and fragment on a cached client auth alias %s', async path => {
    openEntry(`${path}?returnTo=%2Fapp%2Fschools#details`);
    await waitFor(() => expect(screen.getByTestId('current-auth-path').textContent).toBe('/auth/login?returnTo=%2Fapp%2Fschools#details'));
    expect(screen.getByTestId('auth-login-submit')).toBeTruthy();
  });

  it.each([
    ['/', '/app'],
    ['/auth?returnTo=%2Fapp%2Fschools%3Fview%3Dday%23details', '/app/schools?view=day#details'],
    ['/?returnTo=%2F%2Fexample.com', '/app'],
  ])('skips login while restoring a saved session from %s', async (entry, destination) => {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(makeIdentity('saved', Date.now() - 1)));
    const request = vi.spyOn(authEndpoints, 'refreshToken').mockResolvedValue(makeIdentity());

    openEntry(entry);

    expect(screen.getByTestId('current-auth-path').textContent).toBe(entry);
    expect(screen.getByTestId('session-restore-login')).toBeTruthy();
    expect(screen.queryByTestId('auth-login-submit')).toBeNull();
    expect(request).toHaveBeenCalledWith({ refreshToken: 'saved' });
    await waitFor(() => expect(screen.getByTestId('current-auth-path').textContent).toBe(destination));
    expect(request).toHaveBeenCalledOnce();
  });

  it('retains the saved session on a temporary failure and opens login only after rejection', async () => {
    const stored = JSON.stringify({ refreshToken: 'saved' });
    localStorage.setItem(USER_STORAGE_KEY, stored);
    vi.spyOn(authEndpoints, 'refreshToken')
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce({ isAxiosError: true, response: { status: 401 } });

    openEntry('/?returnTo=%2Fapp%2Fprofile');

    const retry = await screen.findByRole('button', { name: 'Повторить' });
    expect(localStorage.getItem(USER_STORAGE_KEY)).toBe(stored);
    expect(screen.queryByTestId('auth-login-submit')).toBeNull();
    fireEvent.click(retry);
    expect(await screen.findByTestId('auth-login-submit')).toBeTruthy();
    expect(screen.getByTestId('current-auth-path').textContent).toBe('/auth/login?returnTo=%2Fapp%2Fprofile');
    expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull();
  });

  it('keeps a protected route behind the restoration gate', () => {
    const html = renderRequest('/app/schools');
    expect(html).toContain('Проверяем вход');
    expect(html).toContain('session-restore-login');
    expect(html).not.toContain('school-switcher');
  });

  it('renders a Russian retry page when Next handles a server error', () => {
    const html = renderToString(<ServerErrorPage />);
    expect(html).toContain('Не удалось открыть страницу');
    expect(html).toContain('Обновить страницу');
  });

  it.each([
    ['/403', 'Доступ ограничен'],
    ['/unknown-address', 'Страница не найдена'],
    ['/developer', 'Страница не найдена'],
  ])('renders a public error page for %s', (path, heading) => {
    expect(renderRequest(path)).toContain(heading);
  });

  it.each(['/', '/auth', '/AUTH'])('serves a session check at %s with a no-script login fallback', async (path) => {
    const req = Object.assign(new IncomingMessage(new Socket()), { cookies: {} });
    const res = new ServerResponse(req);
    const resolvedUrl = `${path}?returnTo=%2Fapp`;
    const result = await getServerSideProps({ req, res, query: {}, resolvedUrl });
    expect(result).toEqual({ props: { initialPath: resolvedUrl } });
    const html = renderRequest(resolvedUrl);
    expect(html).toContain('Проверяем вход');
    expect(html).not.toContain('auth-login-submit');
    expect(html).not.toContain('Рабочее пространство преподавателя');
    expect(html).toContain('<noscript><meta http-equiv="refresh" content="0;url=/auth/login?returnTo=%2Fapp"');
    expect(res.getHeader('Cache-Control')).toBe('private, no-store');
  });

  it.each([
    ['/unknown-address', 404],
    ['/developer', 404],
    ['/app/payments', 404],
    ['/app/schools', 200],
    ['/auth/login?returnTo=%2Fapp', 200],
  ])('sets HTTP status for %s from the real route tree', async (resolvedUrl, status) => {
    const req = Object.assign(new IncomingMessage(new Socket()), { cookies: {} });
    const res = new ServerResponse(req);
    expect(await getServerSideProps({ req, res, query: {}, resolvedUrl })).toEqual({ props: { initialPath: resolvedUrl } });
    expect(res.statusCode).toBe(status);
  });
});

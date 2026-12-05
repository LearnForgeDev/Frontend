import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { USER_STORAGE_KEY } from '@/Storage/UserContext/UserContext.const';
import ErrorBoundary from './ErrorBoundary';

const logoutToLogin = vi.hoisted(() => vi.fn());
vi.mock('@/Services/Auth/hooks/useLogout/useLogout', async importOriginal => ({
  ...await importOriginal<object>(),
  logoutToLogin,
}));

afterEach(() => {
  cleanup();
  localStorage.removeItem(USER_STORAGE_KEY);
  logoutToLogin.mockClear();
});

function FailedSection(): never {
  throw new Error('section import failed');
}

describe('Rendering recovery', () => {
  it.each([false, true])('only clears the failed snapshot when replaced is %s', replaced => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem(USER_STORAGE_KEY, 'failed');
    render(<ErrorBoundary><FailedSection /></ErrorBoundary>);
    if (replaced) {
      localStorage.setItem(USER_STORAGE_KEY, 'replacement');
    }
    fireEvent.click(screen.getByTestId('error-boundary-login'));
    logoutToLogin.mock.calls[0][0]();
    expect(localStorage.getItem(USER_STORAGE_KEY)).toBe(replaced ? 'replacement' : null);
  });

  it('offers account exit when a section cannot render', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<ErrorBoundary><FailedSection /></ErrorBoundary>);
    fireEvent.click(screen.getByTestId('error-boundary-login'));

    expect(screen.getByRole('button', { name: 'Обновить страницу' })).toBeTruthy();
    expect(logoutToLogin).toHaveBeenCalledOnce();
  });
});

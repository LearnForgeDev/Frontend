import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import McpPage from './McpPage';
import type { McpPageProps } from './McpPage.type';

function renderConsent(options: Partial<McpPageProps>) {
  const form = document.createElement('form');
  form.method = 'post';
  form.action = '/api/oauth/authorize';
  const token = document.createElement('input');
  token.type = 'hidden';
  token.name = '__RequestVerificationToken';
  token.value = 'csrf';
  const root = document.createElement('div');
  form.append(token, root);
  document.body.append(form);
  render(<McpPage clientName="Календарь" offersWrite={false} offline={false} {...options} />, { container: root });
  return form;
}

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe('MCP consent', () => {
  it('keeps approval explicit and submits only the selected grant with the server token', () => {
    const form = renderConsent({ offersWrite: true, offline: true });
    expect(document.forms).toHaveLength(1);
    expect(screen.getByText('Календарь')).toBeTruthy();
    expect(screen.getByText(/доступ на чтение/)).toBeTruthy();
    expect(screen.getByText(/после закрытия/)).toBeTruthy();
    const name = screen.getByLabelText(/^Имя/);
    const password = screen.getByLabelText(/^Пароль/);
    const approve = screen.getByRole('button', { name: 'Войти и разрешить доступ' });
    const write = screen.getByRole('checkbox', { name: /изменение данных/ });
    expect(new FormData(form).has('write')).toBe(false);
    expect(form.checkValidity()).toBe(false);
    expect(fireEvent.keyDown(name, { key: 'Enter', isComposing: true })).toBe(true);
    fireEvent.change(name, { target: { value: 'Анна' } });
    expect(fireEvent.keyDown(name, { key: 'Enter' })).toBe(false);
    expect(document.activeElement).toBe(password);
    fireEvent.change(password, { target: { value: ' пароль ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Показать пароль' }));
    expect(password).toHaveProperty('type', 'text');
    expect(fireEvent.keyDown(password, { key: 'Enter' })).toBe(false);
    expect(document.activeElement).toBe(approve);
    expect(fireEvent.keyDown(approve, { key: 'Enter', repeat: true })).toBe(false);
    expect(fireEvent.keyDown(approve, { key: 'Enter' })).toBe(true);
    fireEvent.click(write);
    expect(Object.fromEntries(new FormData(form, approve))).toEqual({
      __RequestVerificationToken: 'csrf', username: 'Анна', password: ' пароль ', write: 'true', decision: 'approve',
    });
  });

  it('shows the failed username without a password and allows denial without validation', () => {
    const form = renderConsent({ username: 'Анна', error: 'Проверьте пароль' });
    expect(screen.getByRole('alert').textContent).toBe('Проверьте пароль');
    expect(screen.getByLabelText(/^Имя/)).toHaveProperty('value', 'Анна');
    expect(screen.getByLabelText(/^Пароль/)).toHaveProperty('value', '');
    const deny = screen.getByRole('button', { name: 'Отказать' });
    expect(deny.hasAttribute('formnovalidate')).toBe(true);
    expect(deny).toHaveProperty('type', 'submit');
    expect(new FormData(form, deny).get('decision')).toBe('deny');
  });

  it('uses the cookie identity, never the web session, and omits unrequested grants', () => {
    const read = vi.spyOn(Object.getPrototypeOf(localStorage), 'getItem');
    const form = renderConsent({ userName: 'Анна' });
    expect(read).not.toHaveBeenCalled();
    expect(screen.getByText('Анна')).toBeTruthy();
    expect(screen.queryByLabelText(/^Имя/)).toBeNull();
    expect(screen.queryByLabelText(/^Пароль/)).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByText(/после закрытия/)).toBeNull();
    const approve = screen.getByRole('button', { name: 'Разрешить доступ' });
    expect(Object.fromEntries(new FormData(form, approve))).toEqual({
      __RequestVerificationToken: 'csrf', decision: 'approve',
    });
  });
});

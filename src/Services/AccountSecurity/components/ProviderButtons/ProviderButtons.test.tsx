import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ProviderButtons } from './ProviderButtons';

afterEach(cleanup);

it('keeps unavailable providers out of the form and never submits a password form', () => {
  const onSelect = vi.fn();
  const submit = vi.fn();
  const { rerender } = render(<ProviderButtons intent="login" providers={[]} disabled={false} onSelect={onSelect} />);
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  rerender(<form onSubmit={submit}>
    <ProviderButtons intent="register" providers={['yandex']} disabled={false} onSelect={onSelect} />
  </form>);
  fireEvent.click(screen.getByRole('button', { name: 'Войти с Яндекс ID для регистрации' }));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith('yandex');
  expect(screen.queryByRole('button', { name: /VK ID/ })).toBeNull();
  expect(submit).not.toHaveBeenCalled();
});

it('keeps both providers disabled during a pending account action', () => {
  const onSelect = vi.fn();
  render(<ProviderButtons intent="link" providers={['yandex', 'vk']} disabled onSelect={onSelect} />);
  for (const name of ['Войти с Яндекс ID для привязки к аккаунту', 'Войти с VK ID для привязки к аккаунту']) {
    const button = screen.getByRole('button', { name });
    expect(button).toHaveProperty('disabled', true);
    fireEvent.click(button);
  }
  expect(onSelect).not.toHaveBeenCalled();
});

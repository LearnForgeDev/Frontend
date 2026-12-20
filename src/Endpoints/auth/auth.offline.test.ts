import type * as AxiosModule from 'axios';
import { onlineManager } from '@tanstack/react-query';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { makeIdentity, response } from '@/Services/Auth/sessionRefresh.testSupport';
import { SESSION_TEST_LIFETIME_MS } from '../factory/factory.refresh.const';
import { authEndpoints } from './auth.endpoints';

const mocks = vi.hoisted(() => ({ adapter: vi.fn() }));
vi.mock('axios', (importOriginal) => importOriginal<typeof AxiosModule>().then((original) => {
  return Object.assign({}, original, {
    default: Object.assign({}, original.default, {
      create: (config: Parameters<typeof original.default.create>[0]) => {
        const client = original.default.create(config);
        client.defaults.adapter = mocks.adapter;
        return client;
      },
    }),
  });
}));

beforeEach(() => {
  onlineManager.setOnline(false);
  useGlobalContext.getState().auth.setUser({
    userPublicId: 'offline-user', userName: 'Пользователь', userRoles: [],
    jwtToken: 'offline-jwt', refreshToken: 'offline-refresh', exp: Date.now() + SESSION_TEST_LIFETIME_MS,
  });
  mocks.adapter.mockReset().mockImplementation((config: InternalAxiosRequestConfig) =>
    Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK', config)));
});

afterEach(() => {
  onlineManager.setOnline(true);
  useGlobalContext.getState().auth.logout();
});

describe('HTTP-слой авторизации оффлайн', () => {
  it('запрос на вход возвращает сетевую ошибку без зависания', async () => {
    await expect(authEndpoints.login({ name: 'Ученик', password: 'Пароль' })).rejects.toBeInstanceOf(AxiosError);
    expect(mocks.adapter).toHaveBeenCalledOnce();
  });

  it('внутренний fetchQuery статуса заявки возвращает сетевую ошибку', async () => {
    await expect(authEndpoints.getSchoolRequestStatus('request')).rejects.toBeInstanceOf(AxiosError);
    expect(mocks.adapter).toHaveBeenCalledOnce();
  });
});

it.each(['register', 'login'] as const)('keeps overlapping %s submissions separate', async (mode) => {
  const first = { name: 'first', password: 'TestPassword1', confirmPassword: 'TestPassword1' };
  const second = { ...first, name: 'second' };
  mocks.adapter.mockImplementation((config: InternalAxiosRequestConfig) => {
    const { name } = JSON.parse(config.data);
    return Promise.resolve(response(config, { ...makeIdentity(), userPublicId: name, userName: name }));
  });

  const users = await Promise.all([authEndpoints[mode](first), authEndpoints[mode](second)]);

  expect(users.map(user => user.userPublicId)).toEqual([first.name, second.name]);
  expect(mocks.adapter).toHaveBeenCalledTimes(2);
});

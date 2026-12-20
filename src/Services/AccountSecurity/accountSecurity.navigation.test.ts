import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AUTH_DEFAULT_PATH } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.const';
import { clearOAuthAttempt, readOAuthAttempt, readSecurityReturn, redirectToProvider } from './accountSecurity.navigation';

const KEY = 'learnforge:oauth-attempt';
const ACCOUNT = 'account';
const FLOW_ID = '93e9bd15-e135-4d61-85e9-4dfb00737054';
const ACTION = { kind: 'link' as const, method: 'vk' as const, actionId: 'action' };
const RETURN_PATH = '/app/lessons?school=example#today';
const PROFILE_ATTEMPT = { kind: 'profile' as const, flowId: FLOW_ID, accountId: ACCOUNT, action: ACTION };
const GUEST_ATTEMPT = { kind: 'guest' as const, accountId: null, flowId: FLOW_ID, returnTo: RETURN_PATH };
const PROVIDER_URL = 'https://id.vk.ru/authorize?state=provider-state';
const assign = vi.fn<(url: string) => void>();

beforeEach(() => {
  const storage = window.sessionStorage;
  storage.clear();
  vi.stubGlobal('window', { sessionStorage: storage, location: { assign } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('keeps only the account and action needed to resume profile confirmation', () => {
  redirectToProvider('vk', PROVIDER_URL, PROFILE_ATTEMPT);

  expect(assign).toHaveBeenCalledWith(PROVIDER_URL);
  expect(window.sessionStorage.getItem(KEY)).not.toContain('provider-state');
  expect(readOAuthAttempt()).toEqual(PROFILE_ATTEMPT);
  clearOAuthAttempt();
  expect(readOAuthAttempt()).toBeNull();
});

it('keeps the query and hash of a safe guest return path', () => {
  redirectToProvider('vk', PROVIDER_URL, GUEST_ATTEMPT);
  expect(readOAuthAttempt()).toEqual(GUEST_ATTEMPT);

  redirectToProvider('vk', PROVIDER_URL, { ...GUEST_ATTEMPT, accountId: ACCOUNT });
  expect(readOAuthAttempt()?.accountId).toBe(ACCOUNT);

  redirectToProvider('vk', PROVIDER_URL, { ...GUEST_ATTEMPT, returnTo: '//example.org' });
  expect(readOAuthAttempt()).toEqual({ ...GUEST_ATTEMPT, returnTo: AUTH_DEFAULT_PATH });
});

it.each([
  'http://id.vk.ru/authorize',
  'https://id.vk.ru.example.org/authorize',
  'https://id.vk.ru:8080/authorize',
  'https://user:password@id.vk.ru/authorize',
  'https://oauth.yandex.ru/authorize',
  'https://id.vk.ru/another-path',
  'https://id.vk.ru/authorize#fragment',
])('rejects unsafe or mismatched provider URL %s before persisting anything', (url) => {
  expect(() => redirectToProvider('vk', url, PROFILE_ATTEMPT)).toThrow('Invalid provider authorization URL');
  expect(assign).not.toHaveBeenCalled();
  expect(readOAuthAttempt()).toBeNull();
});

it('ignores malformed, expired or unknown stored attempts', () => {
  window.sessionStorage.setItem(KEY, '{broken JSON');
  expect(readOAuthAttempt()).toBeNull();

  window.sessionStorage.setItem(KEY, JSON.stringify({ ...GUEST_ATTEMPT, expires: Date.now() }));
  expect(readOAuthAttempt()).toBeNull();

  window.sessionStorage.setItem(KEY, JSON.stringify({ ...GUEST_ATTEMPT, accountId: undefined, expires: Date.now() + 60_000 }));
  expect(readOAuthAttempt()).toBeNull();

  window.sessionStorage.setItem(KEY, JSON.stringify({ ...GUEST_ATTEMPT, kind: 'unknown', expires: Date.now() + 60_000 }));
  expect(readOAuthAttempt()).toBeNull();
});

it.each([null, '', 'not/a/flow', '93e9bd15e1354d6185e94dfb00737054'])('ignores stored attempts with unusable flow id %s', (flowId) => {
  window.sessionStorage.setItem(KEY, JSON.stringify({ ...GUEST_ATTEMPT, flowId, expires: Date.now() + 60_000 }));
  expect(readOAuthAttempt()).toBeNull();
});

it('rejects redirects when the OAuth start response has an invalid flow id', () => {
  expect(() => redirectToProvider('vk', PROVIDER_URL, { ...GUEST_ATTEMPT, flowId: 'invalid' })).toThrow();
  expect(assign).not.toHaveBeenCalled();
  expect(readOAuthAttempt()).toBeNull();
});

it('rejects provider navigation if the initiating tab cannot store the flow', () => {
  const denyStorage = () => {
    throw new Error('Storage unavailable');
  };
  vi.stubGlobal('window', {
    sessionStorage: { getItem: denyStorage, setItem: denyStorage, removeItem: denyStorage },
    location: { assign },
  });

  expect(() => redirectToProvider('vk', PROVIDER_URL, PROFILE_ATTEMPT)).toThrow();
  expect(() => redirectToProvider('vk', PROVIDER_URL, GUEST_ATTEMPT)).toThrow();
  expect(assign).not.toHaveBeenCalled();
  expect(readOAuthAttempt()).toBeNull();
  expect(clearOAuthAttempt).not.toThrow();
});

it.each([ACTION, { kind: 'setPassword', method: 'password', actionId: 'proof' }])('resumes $kind only for the original account', (action) => {
  const confirmed = { kind: 'confirmed', accountId: ACCOUNT, action };
  expect(readSecurityReturn(confirmed, ACCOUNT)).toEqual(confirmed);
  expect(readSecurityReturn(confirmed, 'different-account')).toBeNull();
  expect(readSecurityReturn({ kind: 'updated', accountId: ACCOUNT }, ACCOUNT)).toEqual({
    kind: 'updated', accountId: ACCOUNT,
  });
  expect(readSecurityReturn({ kind: 'cancelled', accountId: ACCOUNT }, ACCOUNT)).toEqual({
    kind: 'cancelled', accountId: ACCOUNT,
  });
  expect(readSecurityReturn({ ...confirmed, action: { ...action, method: 'email' } }, ACCOUNT)).toBeNull();
  expect(readSecurityReturn(null, ACCOUNT)).toBeNull();
});

import type * as AxiosModule from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { accountSecurity } from './accountSecurity';

const { adapter } = vi.hoisted(() => ({ adapter: vi.fn() }));

vi.mock('axios', (importOriginal) => importOriginal<typeof AxiosModule>().then((original) => ({
  ...original,
  default: Object.assign({}, original.default, {
    create: (config: Parameters<typeof original.default.create>[0]) => {
      const client = original.default.create(config);
      client.defaults.adapter = adapter;
      return client;
    },
  }),
})));

const PATH = '/api/ApiAuth';
const METHODS = { password: true, yandex: true, vk: false, email: 'account@example.org' };
const AVAILABILITY = {
  yandex: { signIn: true, enroll: true },
  vk: { signIn: false, enroll: false },
  email: { signIn: true, enroll: true },
};
const SESSION = { jwtToken: 'jwt', refreshToken: 'refresh', userPublicId: 'account', userName: 'Ученик', userRoles: [] };

beforeEach(() => {
  adapter.mockReset();
});

afterEach(() => {
  useGlobalContext.getState().auth.logout();
});

function reply(data: unknown) {
  adapter.mockImplementationOnce((config: InternalAxiosRequestConfig) => Promise.resolve({ data, config }));
}

function sessionWithExpiry(seconds: number) {
  const expiry = Math.floor(Date.now() / 1000) + seconds;
  const payload = btoa(JSON.stringify({ exp: expiry }));
  return { ...SESSION, jwtToken: `header.${payload}.signature`, exp: expiry * 1000 };
}

function expectRequest({
  method, path, body, signal, accountId, authenticated = false,
}: {
  method: 'get' | 'post' | 'put' | 'delete';
  path: string;
  body?: unknown;
  signal?: AbortSignal;
  accountId?: string;
  authenticated?: boolean;
}) {
  expect(adapter).toHaveBeenLastCalledWith(expect.objectContaining({
    method,
    url: PATH + path,
    withCredentials: true,
    ...(authenticated ? { sessionIdentity: expect.objectContaining({ userPublicId: SESSION.userPublicId }) } : {}),
    data: body === undefined ? undefined : JSON.stringify(body),
    ...(signal === undefined ? {} : { signal }),
    ...(accountId === undefined ? {} : {
      headers: expect.objectContaining({ 'X-LearnForge-Account': accountId }),
    }),
  }));
  if (!authenticated) {
    expect(adapter.mock.lastCall?.[0]).not.toHaveProperty('sessionIdentity');
  }
}

it('uses the cookie and expected account id for private login methods', async () => {
  const signal = new AbortController().signal;
  reply(AVAILABILITY);
  await expect(accountSecurity.getAvailability(signal)).resolves.toEqual(AVAILABILITY);
  expectRequest({ method: 'get', path: '/methods/available', signal });

  useGlobalContext.getState().auth.setUser(sessionWithExpiry(3600));
  reply(METHODS);
  await expect(accountSecurity.getMethods(SESSION.userPublicId, signal)).resolves.toEqual(METHODS);
  expectRequest({ method: 'get', path: '/methods', signal, accountId: SESSION.userPublicId, authenticated: true });
  expect(adapter).toHaveBeenCalledTimes(2);
});

it('creates an action and encodes its opaque id in password confirmation and removal requests', async () => {
  useGlobalContext.getState().auth.setUser(sessionWithExpiry(3600));
  const action = { kind: 'remove' as const, method: 'yandex' as const };
  reply({ actionId: 'action/opaque?#' });
  const actionId = await accountSecurity.createAction(SESSION.userPublicId, action);
  expect(actionId).toBe('action/opaque?#');
  expectRequest({
    method: 'post', path: '/methods/actions', body: action, accountId: SESSION.userPublicId, authenticated: true,
  });

  reply(undefined);
  await accountSecurity.confirmPassword(actionId, 'temporary password');
  expectRequest({
    method: 'post', path: '/methods/actions/action%2Fopaque%3F%23/password', body: { password: 'temporary password' }, authenticated: true,
  });

  reply(METHODS);
  await expect(accountSecurity.removeMethod(actionId)).resolves.toEqual(METHODS);
  expectRequest({ method: 'delete', path: '/methods/actions/action%2Fopaque%3F%23', authenticated: true });
});

it('binds first-password creation and its authenticated PUT to the expected account', async () => {
  useGlobalContext.getState().auth.setUser(sessionWithExpiry(3600));
  const accountId = SESSION.userPublicId;
  const action = { kind: 'setPassword', method: 'password' } as const;
  reply({ actionId: 'proof/?#' });
  const actionId = await accountSecurity.createAction(accountId, action);
  expectRequest({ method: 'post', path: '/methods/actions', body: action, accountId, authenticated: true });

  reply(METHODS);
  const body = { password: 'NewPassword123', confirmPassword: 'NewPassword123' };
  await expect(accountSecurity.setPassword(accountId, actionId, body.password, body.confirmPassword)).resolves.toEqual(METHODS);
  expectRequest({ method: 'put', path: '/methods/actions/proof%2F%3F%23/password', body, accountId, authenticated: true });
});

it('starts provider sign-in and completes it through the browser cookie', async () => {
  const start = { intent: 'signIn' as const, returnTo: '/app/lessons?from=invite#today' };
  const authorizationUrl = 'https://id.vk.ru/authorize';
  const flowId = '93e9bd15-e135-4d61-85e9-4dfb00737054';
  reply({ authorizationUrl, flowId });
  await expect(accountSecurity.startOAuth('vk', start)).resolves.toEqual({ authorizationUrl, flowId });
  expectRequest({ method: 'post', path: '/oauth/vk/start', body: start });

  const signal = new AbortController().signal;
  const result = { kind: 'signupRequired', returnTo: start.returnTo };
  reply(result);
  await expect(accountSecurity.completeOAuth(flowId, 'guest', signal)).resolves.toEqual(result);
  expectRequest({ method: 'post', path: '/oauth/complete', body: { flowId }, signal });

  const signedIn = { kind: 'signedIn', session: SESSION, returnTo: start.returnTo };
  reply(signedIn);
  await expect(accountSecurity.signUp(flowId, 'Новый ученик', signal)).resolves.toEqual(signedIn);
  expectRequest({ method: 'post', path: '/oauth/signup', body: { flowId, name: 'Новый ученик' }, signal });
});

it('starts email verification and posts the full code including leading zeroes', async () => {
  const request = { purpose: 'signIn' as const, email: 'account@example.org', returnTo: '/app/lessons' };
  const challenge = { challengeId: 'challenge', retryAfterSeconds: 30 };
  reply(challenge);
  await expect(accountSecurity.startEmail(request)).resolves.toEqual(challenge);
  expectRequest({ method: 'post', path: '/email/start', body: request });

  const result = { kind: 'signedIn', session: SESSION, returnTo: request.returnTo };
  reply(result);
  const signal = new AbortController().signal;
  await expect(accountSecurity.verifyEmail(challenge.challengeId, '012345', 'signIn', signal)).resolves.toEqual(result);
  expectRequest({ method: 'post', path: '/email/verify', body: { challengeId: 'challenge', code: '012345' }, signal });
});

function reject(status?: number) {
  adapter.mockImplementationOnce((config: InternalAxiosRequestConfig) => {
    const response = status === undefined ? undefined : { status, statusText: '', data: {}, config, headers: {} };
    return Promise.reject(new AxiosError('Test request failure', undefined, config, undefined, response));
  });
}

it('uses the current session for provider linking, confirmation, and protected email codes', async () => {
  useGlobalContext.getState().auth.setUser(sessionWithExpiry(3600));
  const oauth = { intent: 'link' as const, actionId: 'action' };
  const flow = { authorizationUrl: 'https://oauth.yandex.ru/authorize', flowId: 'flow' };
  reply(flow);
  await expect(accountSecurity.startOAuth('yandex', oauth)).resolves.toEqual(flow);
  expectRequest({ method: 'post', path: '/oauth/yandex/start', body: oauth, authenticated: true });

  const result = { kind: 'methodsUpdated' };
  reply(result);
  const signal = new AbortController().signal;
  await expect(accountSecurity.completeOAuth(flow.flowId, 'profile', signal)).resolves.toEqual(result);
  expectRequest({ method: 'post', path: '/oauth/complete', body: { flowId: flow.flowId }, authenticated: true });
  expect(adapter.mock.lastCall?.[0]?.signal).toBeUndefined();

  const email = { purpose: 'setEmail' as const, actionId: 'action' };
  const issued = { challengeId: 'challenge', retryAfterSeconds: 60 };
  reply(issued);
  await expect(accountSecurity.startEmail(email)).resolves.toEqual(issued);
  expectRequest({ method: 'post', path: '/email/start', body: email, authenticated: true });

  reply(result);
  await expect(accountSecurity.verifyEmail(issued.challengeId, '001234', email.purpose, signal)).resolves.toEqual(result);
  expectRequest({ method: 'post', path: '/email/verify', body: { challengeId: 'challenge', code: '001234' }, authenticated: true });
  expect(adapter.mock.lastCall?.[0]?.signal).toBeUndefined();
});

it('refreshes an expired session before submitting a protected write', async () => {
  useGlobalContext.getState().auth.setUser(sessionWithExpiry(-10));
  reply({ ...sessionWithExpiry(3600), refreshToken: 'rotated' });
  reply({ actionId: 'action' });

  const action = { kind: 'remove' as const, method: 'yandex' as const };
  await expect(accountSecurity.createAction(SESSION.userPublicId, action)).resolves.toBe('action');
  expect(adapter).toHaveBeenCalledTimes(2);
  expect(adapter).toHaveBeenNthCalledWith(1, expect.objectContaining({
    method: 'post', url: PATH + '/refreshToken', data: JSON.stringify({ refreshToken: SESSION.refreshToken }),
  }));
  expectRequest({ method: 'post', path: '/methods/actions', body: action, accountId: SESSION.userPublicId, authenticated: true });
});

it('retries one rejected authenticated request after refresh and keeps the session if it is rejected again', async () => {
  useGlobalContext.getState().auth.setUser(sessionWithExpiry(1800));
  reject(401);
  reply({ ...sessionWithExpiry(3600), refreshToken: 'rotated' });
  reject(401);

  await expect(accountSecurity.confirmPassword('proof', 'password')).rejects.toMatchObject({ response: { status: 401 } });
  expect(adapter).toHaveBeenCalledTimes(3);
  expect(adapter).toHaveBeenNthCalledWith(2, expect.objectContaining({ url: PATH + '/refreshToken' }));
  expect(useGlobalContext.getState().auth.user?.userPublicId).toBe(SESSION.userPublicId);
});

it.each([undefined, 503])('does not retry a protected write after failure %s', async (status) => {
  useGlobalContext.getState().auth.setUser(sessionWithExpiry(3600));
  reject(status);
  await expect(accountSecurity.removeMethod('proof')).rejects.toBeInstanceOf(AxiosError);
  expect(adapter).toHaveBeenCalledOnce();
});

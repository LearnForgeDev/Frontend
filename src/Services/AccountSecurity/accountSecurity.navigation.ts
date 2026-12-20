import type { OAuthProvider } from '@/Endpoints/AccountSecurity/accountSecurity.type';
import { getRedirectPath } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.utils';
import type { OAuthAttempt, SecurityAction, SecurityReturn } from './accountSecurity.navigation.type';

const OAUTH_ATTEMPT_KEY = 'learnforge:oauth-attempt';
const FLOW_ID_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const ATTEMPT_LIFETIME_MS = 15 * 60 * 1000;
const PROVIDER_HOSTS = {
  yandex: ['oauth.yandex.ru', 'oauth.yandex.com'],
  vk: ['id.vk.com', 'id.vk.ru'],
};

function isFlowId(value: unknown): value is string {
  return typeof value === 'string' && FLOW_ID_PATTERN.test(value);
}

function isSecurityAction(value: unknown): value is SecurityAction {
  return Boolean(value && typeof value === 'object'
    && 'actionId' in value && typeof value.actionId === 'string'
    && 'kind' in value && 'method' in value
    && ((value.kind === 'link' && (value.method === 'yandex' || value.method === 'vk'))
      || (value.kind === 'setEmail' && value.method === 'email')
      || (value.kind === 'setPassword' && value.method === 'password')
      || (value.kind === 'remove' && (value.method === 'yandex' || value.method === 'vk' || value.method === 'email'))));
}

export function readOAuthAttempt(): OAuthAttempt | null {
  try {
    const value = window.sessionStorage.getItem(OAUTH_ATTEMPT_KEY);
    const attempt: unknown = value ? JSON.parse(value) : null;
    if (!attempt || typeof attempt !== 'object'
      || !('expires' in attempt) || typeof attempt.expires !== 'number' || attempt.expires <= Date.now()
      || !('accountId' in attempt) || !('flowId' in attempt) || !isFlowId(attempt.flowId) || !('kind' in attempt)) {
      return null;
    }
    if (attempt.kind === 'guest' && 'returnTo' in attempt && typeof attempt.returnTo === 'string'
      && (attempt.accountId === null || typeof attempt.accountId === 'string')) {
      return { kind: 'guest', accountId: attempt.accountId, flowId: attempt.flowId, returnTo: getRedirectPath({ fromLocation: attempt.returnTo }) };
    }
    if (attempt.kind === 'profile' && typeof attempt.accountId === 'string'
      && 'action' in attempt && isSecurityAction(attempt.action)) {
      return { kind: 'profile', flowId: attempt.flowId, accountId: attempt.accountId, action: attempt.action };
    }
  } catch {
    return null;
  }
  return null;
}

export function clearOAuthAttempt() {
  try {
    window.sessionStorage.removeItem(OAUTH_ATTEMPT_KEY);
  } catch {
    return;
  }
}

export function redirectToProvider(provider: OAuthProvider, url: string, attempt: OAuthAttempt) {
  const target = new URL(url);
  if (!isFlowId(attempt.flowId) || target.protocol !== 'https:' || target.username || target.password || target.port || target.hash
    || target.pathname !== '/authorize' || !PROVIDER_HOSTS[provider].includes(target.hostname)) {
    throw new Error('Invalid provider authorization URL');
  }
  window.sessionStorage.setItem(OAUTH_ATTEMPT_KEY, JSON.stringify({
    ...attempt, expires: Date.now() + ATTEMPT_LIFETIME_MS,
  }));
  window.location.assign(target.href);
}

export function readSecurityReturn(value: unknown, accountId: string): SecurityReturn | null {
  if (!value || typeof value !== 'object' || !('accountId' in value) || value.accountId !== accountId || !('kind' in value)) {
    return null;
  }
  if (value.kind === 'confirmed' && 'action' in value && isSecurityAction(value.action)) {
    return { kind: 'confirmed', accountId, action: value.action };
  }
  if (value.kind === 'updated' || value.kind === 'cancelled') {
    return { kind: value.kind, accountId };
  }
  return null;
}

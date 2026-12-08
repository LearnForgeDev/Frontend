import { PAID_SERVICES } from '../../src/Services/Payments/payments.const';
import { mockPaymentKey, MOCK_PAYMENT_RECEIPT } from '../../src/Services/Payments/payments.storage';
import { schoolStorageKey } from '../../src/Services/Schools/schools.storage';
import { OTHER_SCHOOL_ID } from './flows.const';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { CI_PASSWORD, SCHOOL_ID } from './core.const';
import type { TestIdentity } from './flows.type';

async function storeIdentity(page: Page, identity: TestIdentity, school: string | null) {
  const claims = JSON.parse(Buffer.from(identity.jwtToken.split('.')[1], 'base64url').toString());
  await page.evaluate(({ identity, exp, school, key }) => {
    localStorage.setItem('user_identity', JSON.stringify({ ...identity, exp }));
    if (school) {
      localStorage.setItem(key, school);
    } else {
      localStorage.removeItem(key);
    }
  }, { identity, exp: claims.exp * 1000, school, key: schoolStorageKey(identity.userPublicId) });
  return identity;
}

export async function login(page: Page, role = 'owner', school: string | null = role === 'outsider' ? OTHER_SCHOOL_ID : SCHOOL_ID) {
  await page.goto('/auth/login');
  const response = await page.request.post('/api/ApiAuth/login', {
    data: { name: `ci-${role}`, password: CI_PASSWORD },
  });
  expect(response.ok(), await response.text()).toBe(true);
  const paidSchools = [...new Set([school ?? SCHOOL_ID, SCHOOL_ID, OTHER_SCHOOL_ID])];
  const paymentKeys = paidSchools.flatMap(id => PAID_SERVICES.map(service => mockPaymentKey(id, service.id)));
  await page.evaluate(({ keys, receipt }) => {
    keys.forEach(key => localStorage.setItem(key, receipt));
  }, { keys: paymentKeys, receipt: MOCK_PAYMENT_RECEIPT });
  return storeIdentity(page, await response.json(), school);
}

export function storedSchool(page: Page, userPublicId: string) {
  return page.evaluate(key => localStorage.getItem(key), schoolStorageKey(userPublicId));
}

export async function register(page: Page) {
  await page.goto('/auth/register');
  const name = `ci-flow-${crypto.randomUUID()}`;
  const response = await page.request.post('/api/ApiAuth/reg', {
    data: { name, password: CI_PASSWORD, confirmPassword: CI_PASSWORD },
  });
  expect(response.ok()).toBe(true);
  return storeIdentity(page, await response.json(), '');
}

export async function expireStoredJwt(page: Page, refreshToken?: string) {
  await page.evaluate((replacementRefreshToken) => {
    const identity: unknown = JSON.parse(localStorage.getItem('user_identity') ?? 'null');
    if (!identity || typeof identity !== 'object' || !('jwtToken' in identity) || typeof identity.jwtToken !== 'string') {
      throw new Error('Expected a stored test session');
    }
    const parts = identity.jwtToken.split('.');
    const claims: unknown = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (!claims || typeof claims !== 'object') {
      throw new Error('Expected JWT claims');
    }
    parts[1] = btoa(JSON.stringify({ ...claims, exp: 1 })).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    localStorage.setItem('user_identity', JSON.stringify({
      ...identity,
      jwtToken: parts.join('.'),
      exp: Date.now() + 60_000,
      ...(replacementRefreshToken ? { refreshToken: replacementRefreshToken } : {}),
    }));
  }, refreshToken);
}

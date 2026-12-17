import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';
import { SECURITY_EXPIRED, SECURITY_UNAVAILABLE } from './accountSecurity.const';
import { getAccountSecurityProblem } from './accountSecurity.errors';

function problem(status: number, code: unknown, retryAfter?: string | number) {
  return new AxiosError('Private upstream detail', undefined, undefined, undefined, {
    data: { code },
    status,
    statusText: '',
    headers: retryAfter === undefined ? {} : { 'retry-after': retryAfter },
    config: { headers: new AxiosHeaders() },
  });
}

afterEach(() => {
  vi.useRealTimers();
});

it('shows localized product messages without exposing upstream details', () => {
  expect(getAccountSecurityProblem(problem(400, 'invalid_code'))).toEqual({
    message: 'Неверный код. Проверьте письмо и попробуйте снова.', retryAfterSeconds: 0, status: 400,
  });
  expect(getAccountSecurityProblem(problem(400, 'invalid_credentials')).message).toBe(
    'Не удалось подтвердить выбранный способ входа.',
  );
  expect(getAccountSecurityProblem(new Error('Private upstream detail'))).toEqual({
    message: SECURITY_UNAVAILABLE, retryAfterSeconds: 0, status: undefined,
  });
  expect(getAccountSecurityProblem(problem(500, 'constructor'))).toEqual({
    message: SECURITY_UNAVAILABLE, retryAfterSeconds: 0, status: 500,
  });
});

it.each([401, 403, 410])('falls back to the expired message for HTTP %s', (status) => {
  expect(getAccountSecurityProblem(problem(status, undefined)).message).toBe(SECURITY_EXPIRED);
});

it('uses the 429 message when the server omits its code', () => {
  expect(getAccountSecurityProblem(problem(429, undefined, '5'))).toEqual({
    message: 'Слишком много попыток. Попробуйте позже.', retryAfterSeconds: 5, status: 429,
  });
});

it('rounds Retry-After up and ignores invalid or elapsed cooldowns', () => {
  const now = new Date('2026-12-06T10:00:00.500Z');
  vi.setSystemTime(now);

  expect(getAccountSecurityProblem(problem(429, 'rate_limited', 4.2)).retryAfterSeconds).toBe(5);
  expect(getAccountSecurityProblem(problem(429, 'rate_limited', 'Sun, 06 Dec 2026 10:00:10 GMT')).retryAfterSeconds).toBe(10);
  expect(getAccountSecurityProblem(problem(429, 'rate_limited', 'Sun, 06 Dec 2026 09:59:59 GMT')).retryAfterSeconds).toBe(0);
  expect(getAccountSecurityProblem(problem(429, 'rate_limited', 'nonsense')).retryAfterSeconds).toBe(0);
});

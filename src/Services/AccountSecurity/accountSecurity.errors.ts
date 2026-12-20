import { isAxiosError } from 'axios';
import type { AccountSecurityProblem } from '@/Endpoints/AccountSecurity/accountSecurity.type';
import { SECURITY_EXPIRED, SECURITY_UNAVAILABLE } from './accountSecurity.const';

export class SignInExpiredError extends Error {}

const SECURITY_MESSAGES: Record<string, string> = {
  invalid_code: 'Неверный код. Проверьте письмо и попробуйте снова.',
  expired: SECURITY_EXPIRED,
  rate_limited: 'Слишком много попыток. Попробуйте позже.',
  identity_conflict: 'Этот способ входа уже связан с аккаунтом.',
  username_taken: 'Это имя занято. Выберите другое.',
  last_method: 'Сначала добавьте другой способ входа.',
  confirmation_required: 'Подтвердите действие выбранным способом.',
  invalid_password: 'Неверный пароль.',
  password_exists: 'Для этого аккаунта уже задан пароль.',
  invalid_credentials: 'Не удалось подтвердить выбранный способ входа.',
  unauthorized: 'Сеанс завершён. Войдите снова.',
  unavailable: SECURITY_UNAVAILABLE,
  invalid_request: 'Проверьте данные и попробуйте снова.',
};

export function getAccountSecurityProblem(error: unknown) {
  if (!isAxiosError<AccountSecurityProblem>(error)) {
    const message = error instanceof SignInExpiredError ? SECURITY_EXPIRED : SECURITY_UNAVAILABLE;
    return { message, retryAfterSeconds: 0, status: undefined };
  }
  const code = error.response?.data?.code;
  const retryAfter: unknown = error.response?.headers?.['retry-after'];
  const status = error.response?.status;
  const result = { message: SECURITY_UNAVAILABLE, retryAfterSeconds: 0, status };
  if (typeof retryAfter === 'string' || typeof retryAfter === 'number') {
    const seconds = Number(retryAfter);
    const remaining = Number.isFinite(seconds) ? seconds : (Date.parse(String(retryAfter)) - Date.now()) / 1000;
    result.retryAfterSeconds = Number.isFinite(remaining) ? Math.max(0, Math.ceil(remaining)) : 0;
  }
  if (typeof code === 'string' && Object.hasOwn(SECURITY_MESSAGES, code)) {
    result.message = SECURITY_MESSAGES[code];
  } else if (status === 429) {
    result.message = SECURITY_MESSAGES.rate_limited;
  } else if (status === 401 || status === 403 || status === 410) {
    result.message = SECURITY_EXPIRED;
  }
  return result;
}

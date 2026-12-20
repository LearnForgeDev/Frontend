import type { AuthFormState, AuthMode } from '../hooks/useAuthForm/useAuthForm.type';
import { AUTH_VALIDATION_MESSAGES } from '../hooks/useAuthForm/useAuthForm.const';

export const MIN_PASSWORD_LENGTH = 12;

export function getPasswordRequirements(password: string) {
  return {
    length: Array.from(password).length,
    hasLetter: /\p{L}/u.test(password),
    hasDigit: /\p{Nd}/u.test(password),
  };
}

export function validateAuthForm(mode: AuthMode, form: AuthFormState): string | null {
  if (!form.name.trim()) {
    return AUTH_VALIDATION_MESSAGES.name;
  }
  if (!form.password) {
    return AUTH_VALIDATION_MESSAGES.password;
  }
  if (mode === 'login') {
    return null;
  }
  return validateNewPassword(form.password, form.confirmPassword);
}

export function validateNewPassword(password: string, confirmPassword: string): string | null {
  const { length, hasLetter, hasDigit } = getPasswordRequirements(password);
  if (length < MIN_PASSWORD_LENGTH || !hasLetter || !hasDigit) {
    return AUTH_VALIDATION_MESSAGES.passwordRequirements;
  }
  if (!confirmPassword) {
    return AUTH_VALIDATION_MESSAGES.confirmation;
  }
  return password === confirmPassword ? null : AUTH_VALIDATION_MESSAGES.mismatch;
}

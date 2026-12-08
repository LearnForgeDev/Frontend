import { PAID_SERVICES } from './payments.const';
import type { PaidServiceId } from './payments.type';

const PAYMENT_EVENT = 'learnforge:mock-payment';
export const MOCK_PAYMENT_RECEIPT = 'paid';

export function mockPaymentKey(schoolPublicId: string, serviceId: PaidServiceId) {
  return `learnforge.mock-payment.${encodeURIComponent(schoolPublicId)}.${serviceId}`;
}

export function readMockPayments(schoolPublicId: string | undefined): string {
  if (!schoolPublicId) {
    return '';
  }
  try {
    return PAID_SERVICES
      .filter(({ id }) => localStorage.getItem(mockPaymentKey(schoolPublicId, id)) === MOCK_PAYMENT_RECEIPT)
      .map(({ id }) => id)
      .join(' ');
  } catch {
    return '';
  }
}

export function saveMockPayment(schoolPublicId: string, serviceId: PaidServiceId): boolean {
  try {
    localStorage.setItem(mockPaymentKey(schoolPublicId, serviceId), MOCK_PAYMENT_RECEIPT);
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(PAYMENT_EVENT));
  return true;
}

export function subscribeToMockPayments(onChange: () => void) {
  window.addEventListener(PAYMENT_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(PAYMENT_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

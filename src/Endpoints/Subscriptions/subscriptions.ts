import { isAxiosError } from 'axios';
import type { AxiosResponse } from 'axios';
import { createQueryFnWithRefresh } from '../factory/factory';
import type {
  Checkout, CheckoutRequest, SchoolSubscription, SubscriptionError, SubscriptionQuote, SubscriptionSelection,
} from './subscriptions.type';

function subscriptionPath(schoolId: string) {
  return `/api/schools/${encodeURIComponent(schoolId)}/subscription`;
}

function failure(error: unknown): SubscriptionError {
  if (isAxiosError<SubscriptionError>(error)) {
    const { status, data } = error.response ?? {};
    if (status === 403) {
      return { code: 'denied' };
    }
    if ((status === 409 && data?.code === 'subscription_below_usage' && data.usage) ||
      (status === 409 && data?.code === 'subscription_payment_review') ||
      (status === 409 && data?.code === 'subscription_quote_changed' && data.quote?.quoteId) ||
      (status === 409 && data?.code === 'subscription_pending' && data.orderId) ||
      (status === 503 && data?.code === 'payment_unavailable') ||
      (status === 400 && data?.code === 'invalid_subscription_selection')) {
      return data;
    }
  }
  return { code: 'failed' };
}

async function request<T>(response: Promise<AxiosResponse<T>>) {
  try {
    return { data: (await response).data };
  }
  catch (error) {
    return { error: failure(error) };
  }
}

export function getSubscription(schoolId: string, signal: AbortSignal) {
  return request(createQueryFnWithRefresh().get<SchoolSubscription>(subscriptionPath(schoolId), { signal }));
}

export function getQuote(schoolId: string, selection: SubscriptionSelection, signal: AbortSignal) {
  return request(createQueryFnWithRefresh().post<SubscriptionQuote>(`${subscriptionPath(schoolId)}/quote`, selection, { signal }));
}

export function startCheckout(schoolId: string, checkout: CheckoutRequest, signal: AbortSignal) {
  return request(createQueryFnWithRefresh().post<Checkout>(`${subscriptionPath(schoolId)}/checkout`, checkout, { signal }));
}

export function confirmMock(schoolId: string, orderId: string, signal: AbortSignal) {
  const path = `${subscriptionPath(schoolId)}/checkout/${encodeURIComponent(orderId)}/confirm-mock`;
  return request(createQueryFnWithRefresh().post<Checkout>(path, null, { signal }));
}

export function getCheckout(schoolId: string, orderId: string, signal: AbortSignal) {
  const path = `${subscriptionPath(schoolId)}/checkout/${encodeURIComponent(orderId)}`;
  return request(createQueryFnWithRefresh().get<Checkout>(path, { signal }));
}

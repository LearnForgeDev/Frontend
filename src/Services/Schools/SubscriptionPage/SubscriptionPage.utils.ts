import type { Checkout, QuotaRange, SelectedLimits, SubscriptionPlan, SubscriptionQuote, SubscriptionUsage } from '@/Endpoints/Subscriptions/subscriptions.type';

export function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount / 100);
}

function align(range: QuotaRange, used: number) {
  const steps = Math.ceil((used - range.minimum) / range.step);
  return range.minimum + Math.max(0, steps) * range.step;
}

export function minimumLimits(plan: SubscriptionPlan, usage: SubscriptionUsage) {
  return {
    students: align(plan.students, usage.students),
    moderators: align(plan.moderators, usage.moderators),
    storageGb: align(plan.storageGb, (usage.storageBytes + usage.reservedBytes) / 1_000_000_000),
  };
}

export function selectLimits(plan: SubscriptionPlan, floor: SelectedLimits, requested: SelectedLimits) {
  function clamp(key: keyof SelectedLimits) {
    const range = plan[key];
    const max = range.minimum + Math.floor((range.maximum - range.minimum) / range.step) * range.step;
    return Math.max(floor[key], Math.min(max, align(range, requested[key])));
  }
  return { students: clamp('students'), moderators: clamp('moderators'), storageGb: clamp('storageGb') };
}

export function sameLimits(a: SelectedLimits, b: SelectedLimits) {
  return a.students === b.students && a.moderators === b.moderators && a.storageGb === b.storageGb;
}

export function paymentLink(value: string | null) {
  if (!value || !URL.canParse(value)) {
    return null;
  }
  const url = new URL(value);
  return url.protocol === 'https:' && url.host === 'yoomoney.ru' && !url.username && !url.password ? url.href : null;
}

export function checkoutDestination(schoolId: string, order: Checkout, expected: SubscriptionQuote) {
  const { id, status, paymentUrl, quote } = order;
  const link = paymentLink(paymentUrl);
  if (status === 'pending' && link && quote.quoteId === expected.quoteId && quote.amount === expected.amount &&
    quote.currency === expected.currency &&
    quote.periodMonths === expected.periodMonths && quote.planCode === expected.planCode && sameLimits(quote.limits, expected.limits)) {
    return link;
  }
  return '/app/subscription?' + new URLSearchParams({ schoolPublicId: schoolId, orderId: id });
}

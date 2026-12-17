export type SelectedLimits = {
  students: number;
  moderators: number;
  storageGb: number;
};

export type EffectiveLimits = SelectedLimits & { storageBytes: number };

export type SubscriptionUsage = {
  students: number;
  moderators: number;
  storageBytes: number;
  reservedBytes: number;
};

export type QuotaRange = {
  minimum: number;
  maximum: number;
  step: number;
  default: number;
  pricePerStep: number;
};

export type SubscriptionPlan = {
  code: string;
  name: string;
  currency: string;
  periodMonths: number;
  basePrice: number;
  students: QuotaRange;
  moderators: QuotaRange;
  storageGb: QuotaRange;
  defaults: EffectiveLimits;
};

export type SchoolSubscription = {
  status: 'free' | 'active' | 'expired';
  planCode: string;
  planName: string;
  limits: EffectiveLimits;
  expiresAt: string | null;
  usage: SubscriptionUsage;
  plans: SubscriptionPlan[];
  paymentMode: 'yookassa' | 'yookassa-test' | 'mock' | 'unavailable';
  pendingOrderId: string | null;
  upcoming: Array<{ limits: EffectiveLimits; startsAt: string; expiresAt: string }>;
  paymentReviewOrderId: string | null;
};

export type SubscriptionSelection = {
  planCode: string;
  limits: SelectedLimits;
};

export type SubscriptionQuote = {
  quoteId: string;
  planCode: string;
  limits: EffectiveLimits;
  amount: number;
  currency: string;
  periodMonths: number;
};

export type Checkout = {
  paymentMode: SchoolSubscription['paymentMode'];
  id: string;
  quote: SubscriptionQuote;
  status: 'pending' | 'paid' | 'declined';
  appliedUntil: string | null;
  paymentUrl: string | null;
};

export type CheckoutRequest = SubscriptionSelection & { checkoutId: string; quoteId: string };

export type SubscriptionError =
  | { code: 'subscription_quote_changed'; quote: SubscriptionQuote }
  | { code: 'subscription_pending'; orderId: string }
  | { code: 'subscription_below_usage'; usage: SubscriptionUsage }
  | { code: 'subscription_payment_review'; orderId: string; usage: SubscriptionUsage }
  | { code: 'payment_unavailable' | 'invalid_subscription_selection' | 'denied' | 'failed' };

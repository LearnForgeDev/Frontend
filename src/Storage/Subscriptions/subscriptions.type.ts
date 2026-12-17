import type { Checkout, SchoolSubscription, SubscriptionError } from '@/Endpoints/Subscriptions/subscriptions.type';

export type SubscriptionView = SchoolSubscription & {
  order?: Checkout;
  orderError?: SubscriptionError;
};

export type SubscriptionScope = {
  schoolId: string;
  orderId: string | null;
};

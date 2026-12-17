import type { SchoolSubscription, SubscriptionPlan } from '@/Endpoints/Subscriptions/subscriptions.type';

export type SubscriptionEditorProps = {
  schoolId: string;
  state: SchoolSubscription;
  plan: SubscriptionPlan;
  blocked: boolean;
};

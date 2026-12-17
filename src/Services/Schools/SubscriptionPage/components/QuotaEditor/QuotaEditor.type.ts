import type {
  EffectiveLimits,
  SelectedLimits,
  SubscriptionPlan,
  SubscriptionUsage,
} from '@/Endpoints/Subscriptions/subscriptions.type';

export type QuotaField = keyof SelectedLimits;

export type QuotaEditorProps = {
  plan: SubscriptionPlan;
  limits: EffectiveLimits;
  usage: SubscriptionUsage;
  minimum: SelectedLimits;
  selection: SelectedLimits;
  onChange: (selection: SelectedLimits) => void;
  disabled: boolean;
};

export type QuotaRowProps = QuotaEditorProps & {
  field: QuotaField;
};

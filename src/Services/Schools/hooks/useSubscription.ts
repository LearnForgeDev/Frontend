import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import type { ApplicationDispatch } from '@/Storage/Application/application.type';
import { subscriptions } from '@/Storage/Subscriptions/subscriptions.slice';
import type { SchoolSubscription, SelectedLimits, SubscriptionPlan, SubscriptionUsage } from '@/Endpoints/Subscriptions/subscriptions.type';
import { checkoutDestination, minimumLimits, sameLimits, selectLimits } from '../SubscriptionPage/SubscriptionPage.utils';

const ORDER_ID = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

function useOrderId(schoolId: string) {
  const [params] = useSearchParams();
  const orderId = params.get('orderId');
  return orderId && ORDER_ID.test(orderId) && params.get('schoolPublicId') === schoolId ? orderId : null;
}

export function useSubscription(schoolId: string) {
  const [params, setParams] = useSearchParams();
  const orderId = useOrderId(schoolId);
  const state = subscriptions.useSubscriptionQuery({ schoolId, orderId });
  const current = state.currentData;
  const [confirm, confirmation] = subscriptions.useConfirmMockMutation();
  const order = current?.order ?? confirmation.data;
  const mock = order?.status === 'pending' && order.paymentMode === 'mock' && current?.paymentMode === 'mock';

  async function confirmPayment() {
    if (!mock || confirmation.isLoading || state.isFetching) {
      return;
    }
    await confirm({ schoolId, orderId: order.id });
  }

  return {
    state,
    order,
    confirmPayment: mock ? confirmPayment : undefined,
    confirmationFailed: mock && confirmation.isError,
    paymentReview: current?.orderError?.code === 'subscription_payment_review' ? current.orderError.orderId : null,
    checking: state.isFetching || confirmation.isLoading,
    orderFailed: (params.has('orderId') && !orderId && !order) || Boolean(current?.orderError),
    checkOrder: orderId || current?.pendingOrderId || order ? state.refetch : undefined,
    dismiss: () => {
      confirmation.reset();
      void setParams({}, { replace: true });
    },
  };
}

export function useSubscriptionEditor(schoolId: string, state: SchoolSubscription, plan: SubscriptionPlan, blocked: boolean) {
  const dispatch = useDispatch<ApplicationDispatch>();
  const orderId = useOrderId(schoolId);
  const [, setParams] = useSearchParams();
  const [draft, setDraft] = useState<SelectedLimits>();
  const [adjusted, setAdjusted] = useState(false);
  const minimum = useMemo(() => minimumLimits(plan, state.usage), [plan, state.usage]);
  const initial = useMemo(() => selectLimits(plan, minimum, state.status === 'active' ? state.limits : plan.defaults),
    [minimum, plan, state.status, state.limits]);
  const limits = useMemo(() => selectLimits(plan, minimum, draft ?? initial), [plan, minimum, draft, initial]);
  const possible = minimum.students <= plan.students.maximum && minimum.moderators <= plan.moderators.maximum &&
    minimum.storageGb <= plan.storageGb.maximum;
  const [debounced, setDebounced] = useState(limits);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(limits), 250);
    return () => clearTimeout(timer);
  }, [limits]);

  const selection = { planCode: plan.code, limits };
  const quote = subscriptions.useQuoteQuery(possible && sameLimits(debounced, limits) ? { schoolId, selection } : skipToken);
  const [start, checkout] = subscriptions.useCheckoutMutation();
  const checkoutId = useRef<string | null>(null);
  const busy = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const updateUsage = useCallback((usage: SubscriptionUsage) => {
    dispatch(subscriptions.util.updateQueryData('subscription', { schoolId, orderId }, current => {
      current.usage = usage;
    }));
    checkoutId.current = null;
  }, [dispatch, schoolId, orderId]);
  const conflict = quote.error?.code === 'subscription_below_usage' && 'usage' in quote.error ? quote.error.usage : undefined;
  useEffect(() => {
    if (conflict) {
      updateUsage(conflict);
    }
  }, [conflict, updateUsage]);

  function change(next?: SelectedLimits) {
    setDraft(next);
    setAdjusted(false);
    checkoutId.current = null;
    checkout.reset();
  }

  const price = quote.currentData;
  const paymentReview = checkout.error?.code === 'subscription_payment_review' && 'orderId' in checkout.error
    ? checkout.error.orderId : null;
  const priceChanged = checkout.error?.code === 'subscription_quote_changed';
  const disabled = blocked || checkout.isLoading || Boolean(paymentReview);
  const canPay = !disabled && ['yookassa', 'yookassa-test', 'mock'].includes(state.paymentMode) && price?.quoteId && price.amount > 0 &&
    !quote.isFetching && !quote.isError && price.planCode === plan.code && sameLimits(price.limits, limits);

  async function pay() {
    if (!canPay || busy.current) {
      return;
    }
    busy.current = true;
    checkoutId.current ??= crypto.randomUUID();
    const result = await start({ schoolId, checkout: { ...selection, quoteId: price.quoteId, checkoutId: checkoutId.current } });
    if (!mounted.current) {
      return;
    }
    if (result.data) {
      if (result.data.paymentMode === 'mock' || result.data.paymentMode !== state.paymentMode) {
        void setParams({ schoolPublicId: schoolId, orderId: result.data.id }, { replace: true });
        busy.current = false;
      }
      else {
        window.location.assign(checkoutDestination(schoolId, result.data, price));
      }
      return;
    }
    busy.current = false;
    if (result.error.code === 'subscription_quote_changed' && 'quote' in result.error) {
      checkoutId.current = null;
      const updated = result.error.quote;
      dispatch(subscriptions.util.updateQueryData('quote', { schoolId, selection }, () => updated));
    }
    if (result.error.code === 'subscription_below_usage' && 'usage' in result.error) {
      updateUsage(result.error.usage);
      checkout.reset();
      setAdjusted(true);
    }
  }

  return {
    minimum, limits, possible, disabled, change, pay, paymentReview,
    dirty: !sameLimits(initial, limits),
    canPay: Boolean(canPay),
    price: quote.isFetching || quote.isError ? undefined : price,
    adjusted: adjusted || Boolean(conflict) || Boolean(draft && !sameLimits(draft, limits)),
    quoteFailed: quote.isError,
    retry: quote.refetch,
    priceChanged,
    checkoutFailed: checkout.isError && !priceChanged && checkout.error?.code !== 'subscription_pending' && checkout.error?.code !== 'subscription_below_usage',
    unavailable: state.paymentMode === 'unavailable' || checkout.error?.code === 'payment_unavailable',
  };
}

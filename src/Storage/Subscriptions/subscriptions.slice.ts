import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react';
import { confirmMock, getCheckout, getQuote, getSubscription, startCheckout } from '@/Endpoints/Subscriptions/subscriptions';
import type { Checkout, CheckoutRequest, SchoolSubscription, SubscriptionError, SubscriptionQuote, SubscriptionSelection } from '@/Endpoints/Subscriptions/subscriptions.type';
import type { SubscriptionScope, SubscriptionView } from './subscriptions.type';

export const subscriptions = createApi({
  reducerPath: 'subscriptions',
  baseQuery: fakeBaseQuery<SubscriptionError>(),
  keepUnusedDataFor: 0,
  tagTypes: ['Subscription'],
  refetchOnMountOrArgChange: true,
  endpoints: build => ({
    storageQuota: build.query<SchoolSubscription, string>({
      queryFn: (schoolId, { signal }) => getSubscription(schoolId, signal),
      providesTags: (_result, _error, schoolId) => [{ type: 'Subscription', id: schoolId }],
    }),
    subscription: build.query<SubscriptionView, SubscriptionScope>({
      async queryFn({ schoolId, orderId }, { signal }) {
        let order = orderId ? await getCheckout(schoolId, orderId, signal) : undefined;
        let state = await getSubscription(schoolId, signal);
        const pending = state.data?.pendingOrderId;
        if (pending && pending !== orderId) {
          order = await getCheckout(schoolId, pending, signal);
          if (order.data?.status !== 'pending') {
            state = await getSubscription(schoolId, signal);
          }
        }
        if (state.error) {
          return { error: state.error };
        }
        return { data: { ...state.data, order: order?.data, orderError: order?.error } };
      },
      providesTags: (_result, _error, { schoolId }) => [{ type: 'Subscription', id: schoolId }],
    }),
    confirmMock: build.mutation<Checkout, { schoolId: string; orderId: string }>({
      queryFn: ({ schoolId, orderId }, { signal }) => confirmMock(schoolId, orderId, signal),
      invalidatesTags: (_result, _error, { schoolId }) => [{ type: 'Subscription', id: schoolId }],
    }),
    quote: build.query<SubscriptionQuote, { schoolId: string; selection: SubscriptionSelection }>({
      queryFn: ({ schoolId, selection }, { signal }) => getQuote(schoolId, selection, signal),
    }),
    checkout: build.mutation<Checkout, { schoolId: string; checkout: CheckoutRequest }>({
      queryFn: ({ schoolId, checkout }, { signal }) => startCheckout(schoolId, checkout, signal),
      invalidatesTags: (_result, error, { schoolId }) => error && error.code !== 'subscription_below_usage'
        ? [{ type: 'Subscription', id: schoolId }] : [],
    }),
  }),
});

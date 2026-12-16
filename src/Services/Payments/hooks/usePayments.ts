import { useState, useSyncExternalStore } from 'react';
import { getSchoolCapabilities } from '@/Services/AppShell/utils/getSchoolCapabilities';
import type { UserSchoolInfo } from '@/Endpoints/schools/schools.contract.type';
import { mockPaymentsEnabled } from '../payments.const';
import { readMockPayments, saveMockPayment, subscribeToMockPayments } from '../payments.storage';
import type { PaidServiceId } from '../payments.type';

const skipSubscription = () => () => undefined;

export function useServiceAccess(schoolPublicId?: string) {
  const enabled = mockPaymentsEnabled();
  const receiptIds = useSyncExternalStore(
    enabled ? subscribeToMockPayments : skipSubscription,
    () => enabled ? readMockPayments(schoolPublicId) : '',
    () => '',
  );
  return (serviceId: PaidServiceId) => !enabled || receiptIds.split(' ').includes(serviceId);
}

export function usePayments(school: UserSchoolInfo) {
  const canPay = getSchoolCapabilities(school.roles).canManageSchool;
  const hasPaid = useServiceAccess(school.schoolPublicId);
  const [paymentFailed, setPaymentFailed] = useState(false);

  const pay = (serviceId: PaidServiceId) => {
    if (canPay && !hasPaid(serviceId)) {
      setPaymentFailed(!saveMockPayment(school.schoolPublicId, serviceId));
    }
  };

  return { canPay, hasPaid, pay, paymentFailed };
}

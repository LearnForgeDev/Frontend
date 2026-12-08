import { useState, useSyncExternalStore } from 'react';
import { getSchoolCapabilities } from '@/Services/AppShell/utils/getSchoolCapabilities';
import type { UserSchoolInfo } from '@/Endpoints/schools/schools.contract.type';
import { readMockPayments, saveMockPayment, subscribeToMockPayments } from '../payments.storage';
import type { PaidServiceId } from '../payments.type';

export function useServiceAccess(schoolPublicId?: string) {
  const receiptIds = useSyncExternalStore(subscribeToMockPayments, () => readMockPayments(schoolPublicId), () => '');
  const paidServices = receiptIds.split(' ');
  return (serviceId: PaidServiceId) => paidServices.includes(serviceId);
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

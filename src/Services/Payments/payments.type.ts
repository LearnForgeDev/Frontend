import type { PAID_SERVICES } from './payments.const';

export type PaidService = (typeof PAID_SERVICES)[number];
export type PaidServiceId = PaidService['id'];

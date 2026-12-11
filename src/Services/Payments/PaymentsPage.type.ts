import type { UserSchoolInfo } from '@/Endpoints/schools/schools.contract.type';
import type { PaidService } from './payments.type';

export type PaymentsPageProps = {
  school: UserSchoolInfo;
  lockedService?: PaidService;
};

import type { HomeworkDto } from '@/Endpoints/Homework/homework.type';
import type { useHomework } from './hooks/useHomework';

export interface HomeworkCatalogueProps {
  view: Pick<ReturnType<typeof useHomework>, 'schoolPublicId' | 'userPublicId' | 'homeworks' | 'status' | 'error' | 'refresh'>;
  canTeach: boolean;
  canStudy: boolean;
}

export interface HomeworkListProps {
  homeworks: HomeworkDto[];
  showPublication: boolean;
}

export interface HomeworkRowProps {
  homework: HomeworkDto;
  showPublication: boolean;
}

import type { HomeworkDto } from '@/Endpoints/Homework/homework.type';
import type { CatalogueLayout } from '../../HomeworkPage.type';

export interface HomeworkItemProps {
  homework: HomeworkDto;
  layout: CatalogueLayout;
  audience: string;
  reviews: number;
  today: Date;
  canTeach: boolean;
}

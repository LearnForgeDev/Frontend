import type { ReactNode } from 'react';
import type { HomeworkDto } from '@/Endpoints/Homework/homework.type';

export interface HomeworkCalendarProps {
  homeworks: HomeworkDto[];
  today: Date;
  selected: string;
  onSelect: (date: string) => void;
  renderItem: (homework: HomeworkDto) => ReactNode;
}

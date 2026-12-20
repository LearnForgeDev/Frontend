import type { HomeworkDto, HomeworkReviewQueueItem } from '@/Endpoints/Homework/homework.type';
import { isSameDay } from '@/Services/Scheduling/utils/time.utils';

const plural = new Intl.PluralRules('ru');
const number = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 15 });
const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });
const clock = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });

export function quantity(value: number, one: string, few: string, many: string) {
  const form = plural.select(value);
  return `${number.format(value)} ${form === 'one' ? one : form === 'many' ? many : few}`;
}

export function deadlineText(iso: string | null, today: Date, timeOnly: boolean) {
  const date = new Date(iso ?? '');
  if (!Number.isFinite(date.getTime())) {
    return null;
  }
  const time = clock.format(date);
  const dueToday = isSameDay(date, today);
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const label = dueToday ? 'Сегодня' : isSameDay(date, tomorrow) ? 'Завтра'
    : today.getFullYear() === date.getFullYear() ? shortDate.format(date) : date.toLocaleDateString('ru-RU');
  return { dueToday, text: timeOnly ? time : `${label}, ${time}` };
}

export function audienceLabel(homework: HomeworkDto, groups: Map<number, string>) {
  if (!homework.canManage) {
    return '';
  }
  const names = homework.allowedGroupIds.map(id => groups.get(id) ?? 'Группа');
  if (homework.allowedUserIds.length || homework.allowedUserPublicIds?.length) {
    names.push('Индивидуально');
  }
  return names.join(', ') || 'Вся школа';
}

export function reviewCounts(items: HomeworkReviewQueueItem[]) {
  const counts = new Map<string, number>();
  for (const { homeworkPublicId } of items) {
    counts.set(homeworkPublicId, (counts.get(homeworkPublicId) ?? 0) + 1);
  }
  return counts;
}

function deadlineOrder({ deadlineUtc }: HomeworkDto) {
  const timestamp = Date.parse(deadlineUtc ?? '');
  return Number.isFinite(timestamp) ? timestamp : Number.MAX_SAFE_INTEGER;
}

export function catalogueOrder(sort: string, counts: Map<string, number>) {
  return (a: HomeworkDto, b: HomeworkDto) => {
    if (sort === 'title') {
      return a.title.localeCompare(b.title, 'ru', { numeric: true });
    }
    if (sort === 'new') {
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    }
    if (sort === 'reviews') {
      const difference = (counts.get(b.publicId) ?? 0) - (counts.get(a.publicId) ?? 0);
      if (difference) {
        return difference;
      }
    }
    return deadlineOrder(a) - deadlineOrder(b);
  };
}

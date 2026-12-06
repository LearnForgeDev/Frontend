const formatter = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });

export function formatHomeworkDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? formatter.format(date) : null;
}

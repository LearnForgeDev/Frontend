export const PAID_SERVICES = [
  { id: 'lessons', name: 'Статьи' },
  { id: 'courses', name: 'Курсы' },
  { id: 'homework', name: 'Домашние задания' },
  { id: 'schedule', name: 'Расписание и звонки' },
  { id: 'chats', name: 'Чаты' },
  { id: 'files', name: 'Файлы' },
  { id: 'students', name: 'Ученики' },
] as const;

export function mockPaymentsEnabled() {
  return process.env.NEXT_PUBLIC_MOCK_PAYMENTS === 'true';
}

export function getPaidService(section: string | undefined) {
  if (!mockPaymentsEnabled()) {
    return undefined;
  }
  return PAID_SERVICES.find(service => service.id === (section === 'calls' ? 'schedule' : section));
}

import { describe, expect, it } from 'vitest';
import { getSchoolCapabilities } from '../../src/Services/AppShell/utils/getSchoolCapabilities';
import { getVisibleNavigationItems } from '../../src/Services/AppShell/utils/getVisibleNavigationItems';
import { validateScheduleEventForm } from '../../src/Services/Scheduling/components/CreateEventModal/CreateEventModal.validation';
import { isoToLocalDateInput, isoToLocalTimeInput } from '../../src/Services/Scheduling/utils/time.utils';
import { validateSchoolName } from '../../src/Services/Onboarding/validation/onboarding.validation';
import { splitChatMessageText } from '../../src/Services/Chat/components/ChatThreadView/ChatThreadView.utils';
import { mapChatHistory } from '../../src/Services/Chat/hooks/useChatMessages/useChatMessages.utils';
import { haveSameNonEmptyIds } from '../../src/Services/Scheduling/utils/audience.utils';
import { persistActiveSchool } from '../../src/Storage/useGlobalContext/useGlobalContext.utils';

describe('Права доступа и формы', () => {
  it('ученик видит школу без преподавательских действий', () => {
    const capabilities = getSchoolCapabilities(['Student']);
    expect(capabilities).toEqual({ canAccessSchool: true, canTeach: false, canManageSchool: false });
    expect(getVisibleNavigationItems(capabilities).some((item) => item.requiredCapability)).toBe(false);
    expect(getSchoolCapabilities([]).canAccessSchool).toBe(false);
  });

  it('преподаватель ведёт занятия, владелец управляет школой', () => {
    expect(getSchoolCapabilities(['Teacher'])).toEqual({ canAccessSchool: true, canTeach: true, canManageSchool: false });
    expect(getSchoolCapabilities(['Owner'])).toEqual({ canAccessSchool: true, canTeach: true, canManageSchool: true });
    expect(getSchoolCapabilities(['Student', 'Teacher']).canTeach).toBe(true);
  });

  it.each([
    { title: ' ', date: '2026-10-18', startTime: '10:00', endTime: '11:00' },
    { title: 'Урок', date: '', startTime: '10:00', endTime: '11:00' },
    { title: 'Урок', date: '2026-10-18', startTime: '', endTime: '11:00' },
    { title: 'Урок', date: '2026-10-18', startTime: '12:00', endTime: '11:00' },
    { title: 'Урок', date: '2026-10-18', startTime: '11:00', endTime: '11:00' },
  ])('отклоняет некорректное занятие %j', (values) => {
    expect(validateScheduleEventForm(values).error).toBeTruthy();
  });

  it('преобразует корректное занятие в UTC', () => {
    const result = validateScheduleEventForm({ title: 'Урок', date: '2026-10-18', startTime: '10:00', endTime: '11:00' });
    expect(result.error).toBeNull();
    expect(new Date(result.endUtc!).getTime() - new Date(result.startUtc!).getTime()).toBe(3_600_000);
  });

  it.each([
    ['2030-11-03T06:30:00Z', '2030-11-03T07:30:00Z'],
    ['2030-03-11T03:30:00Z', '2030-03-11T04:30:00Z'],
    ['2027-01-01T10:30:17Z', '2027-01-01T11:30:17Z'],
  ])('preserves unchanged instants for a metadata edit at %s', (start, end) => {
    const form = {
      title: 'Новое название', date: isoToLocalDateInput(start),
      startTime: isoToLocalTimeInput(start), endTime: isoToLocalTimeInput(end),
    };
    expect(validateScheduleEventForm(form, { start, end })).toEqual({ error: null, startUtc: start, endUtc: end });
    expect(validateScheduleEventForm({ ...form, title: ' ' }, { start, end }).error).toBeTruthy();
    expect(validateScheduleEventForm({ ...form, date: '2031-02-01', startTime: '10:00', endTime: '11:00' }, { start, end }))
      .toEqual({ error: null, startUtc: new Date(2031, 1, 1, 10).toISOString(), endUtc: new Date(2031, 1, 1, 11).toISOString() });
  });

  it('проверяет название школы', () => {
    expect(validateSchoolName('  Школа  ')).toEqual({ value: 'Школа', error: null });
    expect(validateSchoolName(' ').error).toBeTruthy();
  });

  it('изменение школы сохраняет токены сессии', () => {
    localStorage.setItem('user_identity', JSON.stringify({ jwtToken: 'jwt', refreshToken: 'refresh', exp: 123 }));
    persistActiveSchool({ userPublicId: 'user', userName: 'Ученик', roles: [], activeSchoolPublicId: 'school' });
    expect(JSON.parse(localStorage.getItem('user_identity')!)).toMatchObject({ jwtToken: 'jwt', refreshToken: 'refresh', exp: 123 });
    expect(localStorage.getItem('learnforge.school.user')).toBe('school');
    localStorage.clear();
  });
});

describe('Чаты и участники', () => {
  it('разделяет текст и ссылки без потери содержимого', () => {
    const text = 'Материал https://example.com/lesson и https://example.org';
    const parts = splitChatMessageText(text);
    expect(parts.map((part) => part.value).join('')).toBe(text);
    expect(parts.filter((part) => part.type === 'link')).toHaveLength(2);
  });

  it('определяет авторство сообщений по идентификатору отправителя', () => {
    const history = [
      { publicId: 'own', senderPublicId: 'me', senderName: 'Алекс' },
      { PublicId: 'other', SenderPublicId: 'other', SenderName: 'Алекс' },
      { publicId: 'unknown', senderName: 'Алекс' },
    ];
    expect(mapChatHistory(history, 'school', 'me').map(message => message.isOwn)).toEqual([true, false, false]);
    expect(mapChatHistory(history, 'school').map(message => message.isOwn)).toEqual([false, false, false]);
    expect(mapChatHistory(history, 'school', 'other').map(message => message.isOwn)).toEqual([false, true, false]);
  });

  it('сравнивает участников независимо от порядка и повторов', () => {
    expect(haveSameNonEmptyIds(['a', 'b', 'a'], ['b', 'a'])).toBe(true);
    expect(haveSameNonEmptyIds(['a'], ['b'])).toBe(false);
    expect(haveSameNonEmptyIds([], [])).toBe(false);
  });
});

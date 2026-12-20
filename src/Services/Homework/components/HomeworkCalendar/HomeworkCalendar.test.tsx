import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { homeworkDefinition } from '../../homework.testUtils';
import { HomeworkCalendar } from './HomeworkCalendar';

const today = new Date(2026, 11, 31, 16);
const assignments = [
  new Date(2026, 11, 31, 0, 5).toISOString(),
  new Date(2026, 11, 31, 23, 55).toISOString(),
  new Date(2027, 0, 1, 0, 1).toISOString(),
  new Date(2027, 0, 10, 12).toISOString(),
  'invalid',
  null,
].map((deadlineUtc, i) => homeworkDefinition({ publicId: String(i), title: `Задание ${i + 1}`, deadlineUtc }));

function Calendar() {
  const [day, setDay] = useState('');
  return <HomeworkCalendar homeworks={assignments} today={today} selected={day} onSelect={setDay}
    renderItem={item => <li key={item.publicId}>{item.title}</li>} />;
}

afterEach(cleanup);

describe('Homework calendar', () => {
  it('groups deadlines on local days, keeping invalid and missing dates distinct', () => {
    render(<Calendar />);
    const list = (name: string | RegExp) => within(screen.getByRole('list', { name }));
    expect(list('Сегодня').getAllByRole('listitem').map(item => item.textContent)).toEqual(['Задание 1', 'Задание 2']);
    expect(list('Завтра').getByText('Задание 3')).toBeTruthy();
    expect(list(/10 января 2027/).getByText('Задание 4')).toBeTruthy();
    expect(list('Срок недоступен').getByText('Задание 5')).toBeTruthy();
    expect(list('Без срока').getByText('Задание 6')).toBeTruthy();
    expect(screen.getByRole('button', { name: /30 декабря/ }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: /31 декабря/ }).getAttribute('aria-current')).toBe('date');
  });

  it('selects one deadline day and clears it on a second click, reset or month navigation', () => {
    render(<Calendar />);
    const button = (name: string | RegExp) => screen.getByRole('button', { name });
    fireEvent.click(button(/31 декабря/));
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(button('Следующий месяц'));
    expect(screen.getByRole('heading', { name: 'Январь 2027' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    fireEvent.click(button(/10 января/));
    expect(button(/10 января/).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('listitem').textContent).toBe('Задание 4');
    fireEvent.click(button('Все сроки'));
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    fireEvent.click(button(/10 января/));
    fireEvent.click(button(/10 января/));
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    fireEvent.click(button('Предыдущий месяц'));
    expect(screen.getByRole('heading', { name: 'Декабрь 2026' })).toBeTruthy();
  });
});

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { CourseBlock, CourseResourceOption } from '../../Courses.type';
import { makeCourseInput, makeCourseItem, makeSupportedBlock } from '../../utils/course.fixtures';
import { toCourseBlock } from '../../utils/courseProgram.conversion';
import CourseProgramBuilder from './CourseProgramBuilder';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('adds a repeated source and edits, reorders and removes its independent occurrence', () => {
  const reference = makeSupportedBlock();
  let blocks: CourseBlock[] = [reference];
  const resources: CourseResourceOption[] = [{ key: 'lesson', title: 'Статья школы', reference: reference.input }];
  const changed = vi.fn((next: CourseBlock[]) => {
    blocks = next;
  });
  const props = { resources, disabled: false, onChange: changed };
  const view = render(<CourseProgramBuilder {...props} blocks={blocks} />);

  fireEvent.click(screen.getByRole('button', { name: 'Добавить блок' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Статья школы' }));
  fireEvent.click(screen.getByRole('button', { name: 'Добавить в программу' }));
  expect(blocks).toHaveLength(2);
  expect(blocks[1].clientId).not.toBe(blocks[0].clientId);
  expect(blocks[1].publicId).toBeNull();

  view.rerender(<CourseProgramBuilder {...props} blocks={blocks} />);
  expect(screen.getByRole('radio', { name: 'Статья школы' })).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Урок, статья, блок 2' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Название блока' }), { target: { value: 'Повторение' } });
  view.rerender(<CourseProgramBuilder {...props} blocks={blocks} />);
  const moveUp = screen.getByRole('button', { name: 'Переместить «Повторение» выше' });
  moveUp.focus();
  fireEvent.click(moveUp);
  expect(blocks[0].kind === 'supported' && blocks[0].input.title).toBe('Повторение');

  view.rerender(<CourseProgramBuilder {...props} blocks={blocks} />);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Изменить позицию блока «Повторение»' }));
  expect(screen.getByRole('textbox', { name: 'Название блока' }).getAttribute('value')).toBe('Повторение');
  fireEvent.click(screen.getByRole('button', { name: 'Убрать «Повторение» из курса' }));
  expect(blocks).toEqual([reference]);
});

it('keeps the existing optionality, description and availability controls in the inspector', () => {
  const blocks = makeCourseInput().blocks;
  const changed = vi.fn();
  render(<CourseProgramBuilder blocks={blocks} resources={[]} disabled={false} onChange={changed} />);

  fireEvent.change(screen.getByRole('textbox', { name: 'Описание блока' }), { target: { value: 'Для повторения' } });
  expect(changed).toHaveBeenLastCalledWith([expect.objectContaining({ input: expect.objectContaining({ description: 'Для повторения' }) })]);
  fireEvent.change(screen.getByRole('combobox', { name: 'Условие прохождения' }), { target: { value: '0' } });
  expect(changed).toHaveBeenLastCalledWith([expect.objectContaining({ input: expect.objectContaining({ isRequired: false }) })]);
  fireEvent.change(screen.getByLabelText('Доступен с'), { target: { value: '2026-11-17T10:00' } });
  expect(changed).toHaveBeenLastCalledWith([expect.objectContaining({ input: expect.objectContaining({ availableFromUtc: expect.stringContaining('2026-11-17') }) })]);
  fireEvent.change(screen.getByLabelText('Доступен до'), { target: { value: '2026-11-18T10:00' } });
  expect(changed).toHaveBeenLastCalledWith([expect.objectContaining({ input: expect.objectContaining({ availableUntilUtc: expect.stringContaining('2026-11-18') }) })]);
});

it('animates rows when reordering by keyboard and cancels overlapping animations', () => {
  const reference = makeSupportedBlock();
  const nextBlock = { ...reference, clientId: 'second', input: { ...reference.input, title: 'Ещё статья' } };
  let blocks: CourseBlock[] = [reference, nextBlock];
  const onChange = (next: CourseBlock[]) => {
    blocks = next;
  };
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const index = Array.from(this.parentElement?.children ?? []).indexOf(this);
    return new DOMRect(0, index * 64, 300, 64);
  });
  const cancel = vi.fn();
  const animate = vi.fn(() => ({ cancel }));
  const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate');
  Object.defineProperty(HTMLElement.prototype, 'animate', { value: animate, configurable: true });

  try {
    const view = render(<CourseProgramBuilder blocks={blocks} resources={[]} disabled={false} onChange={onChange} />);
    const handle = screen.getByRole('button', { name: 'Изменить позицию блока «Урок»' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    expect(blocks[1].clientId).toBe(reference.clientId);
    view.rerender(<CourseProgramBuilder blocks={blocks} resources={[]} disabled={false} onChange={onChange} />);
    expect(animate).toHaveBeenCalledWith(
      [{ transform: 'translateY(-64px)' }, { transform: 'translateY(0)' }],
      expect.objectContaining({ duration: 210 }),
    );
    expect(cancel).not.toHaveBeenCalled();

    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    view.rerender(<CourseProgramBuilder blocks={blocks} resources={[]} disabled={false} onChange={onChange} />);
    expect(cancel).toHaveBeenCalledTimes(2);
    view.unmount();
    expect(cancel).toHaveBeenCalledTimes(4);
  } finally {
    if (originalAnimate) {
      Object.defineProperty(HTMLElement.prototype, 'animate', originalAnimate);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    }
  }
});

it('переводит фокус к настройкам выбранного блока в узком окне', () => {
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
  try {
    const reference = makeSupportedBlock();
    const nextBlock = { ...reference, clientId: 'second', input: { ...reference.input, title: 'Вторая статья' } };
    render(<CourseProgramBuilder blocks={[reference, nextBlock]} resources={[]} disabled={false} onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Вторая статья, статья, блок 2' }));
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Панель блока' }));
    expect(screen.getByDisplayValue('Вторая статья')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Добавить блок' }));
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Панель блока' }));
    expect(screen.getByRole('searchbox', { name: 'Поиск статей' })).toBeTruthy();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps the selected occurrence when a new server order arrives and searches by its displayed date', () => {
  const block = toCourseBlock(makeCourseItem({ itemType: 1, scheduleEventPublicId: 'early', lessonId: null, title: 'Алгебра' }));
  if (block.kind !== 'supported' || block.input.itemType !== 1) {
    throw new Error('Unsupported fixture');
  }
  const early = { key: 'call:early', title: 'Алгебра', startLabel: '15.12.2026, 12:00', reference: block.input };
  const late = { ...early, key: 'call:late', startLabel: '22.12.2026, 12:00', reference: { ...block.input, scheduleEventPublicId: 'late' } };
  const props = { blocks: [], disabled: false, onChange: vi.fn(), onSortEvents: vi.fn() };
  const view = render(<CourseProgramBuilder {...props} resources={[early, late]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Добавить блок' }));
  expect(screen.queryByRole('combobox', { name: 'Сортировка занятий по дате' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Занятие' }));
  const search = screen.getByRole('searchbox');
  fireEvent.change(search, { target: { value: '12.2026' } });
  fireEvent.click(screen.getByRole('radio', { name: /Алгебра 15.12/ }));
  view.rerender(<CourseProgramBuilder {...props} eventsDescending resources={[late, early]} />);
  const radios = screen.getAllByRole<HTMLInputElement>('radio');
  expect(radios.map(radio => radio.value)).toEqual(['call:late', 'call:early']);
  expect(radios[1].checked).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Добавить в программу' }));
  expect(props.onChange).toHaveBeenCalledWith([expect.objectContaining({ input: block.input })]);
  fireEvent.change(search, { target: { value: '22.12' } });
  expect(screen.getByRole<HTMLInputElement>('radio').value).toBe('call:late');
});

it.each([
  { name: 'Занятие', action: 'Создать занятие', itemType: 1, scheduleEventPublicId: 'event' },
  { name: 'Домашнее задание', action: 'Создать задание', itemType: 3, homeworkId: 7 },
])('allows creating a source and adding it on return for $name', ({ name, action, ...source }) => {
  const block = toCourseBlock(makeCourseItem({ ...source, lessonId: null, title: 'Новый ресурс' }));
  if (block.kind !== 'supported') {
    throw new Error('Unsupported fixture');
  }
  const onOpenCreator = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  const onChange = vi.fn();
  const props = { blocks: [], disabled: false, onChange, onOpenCreator };
  const view = render(<CourseProgramBuilder {...props} resources={[]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Добавить блок' }));
  fireEvent.click(screen.getByRole('button', { name }));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Старый запрос' } });
  fireEvent.click(screen.getByRole('button', { name: action }));
  expect(screen.getByDisplayValue('Старый запрос')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: action }));
  expect(onOpenCreator).toHaveBeenCalledWith(source.itemType);
  expect(onChange).not.toHaveBeenCalled();
  view.rerender(<CourseProgramBuilder {...props} resources={[{ key: 'new', title: block.input.title, reference: block.input }]} />);
  fireEvent.click(screen.getByRole('radio', { name: 'Новый ресурс' }));
  fireEvent.click(screen.getByRole('button', { name: 'Добавить в программу' }));
  expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ publicId: null, input: block.input })]);
});

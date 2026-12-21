import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCourse } from '../../utils/course.fixtures';
import { toCourseDetail } from '../../utils/courseMapping';
import CourseEditorWorkspace from './CourseEditorWorkspace';

const { read, save, state, homework, createArticle } = vi.hoisted(() => {
  function mutableOptions(): { students: never[]; groups: never[] } | null {
    return { students: [], groups: [] };
  }
  return {
    read: vi.fn(), save: vi.fn(),
    state: { requests: { options: { status: 'success' } }, options: mutableOptions(), operations: {} },
    homework: { status: 'ready', refresh: vi.fn() },
    createArticle: vi.fn(),
  };
});
vi.mock('../../hooks/useCourses', () => ({ useCourses: () => ({ read, save, resources: [], state, homework }) }));
vi.mock('../../hooks/useCourseResourceCreation', () => ({
  useCourseResourceCreation: (_school: string, onRefreshEvents: () => void) => ({ onRefreshEvents, onCreateArticle: createArticle, isCreatingArticle: false }),
}));
vi.mock('@/Storage/useToastStore', () => ({ useToast: () => ({ error: vi.fn(), success: vi.fn() }) }));

const course = toCourseDetail(makeCourse());

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  state.requests.options = { status: 'success' };
  state.options = { students: [], groups: [] };
  homework.status = 'ready';
  save.mockResolvedValue(course);
});

describe('Рабочее место конструктора курса', () => {
  it('сохраняет общий черновик при переключении вкладок и показывает ошибки выбранной секции', async () => {
    const onSaved = vi.fn();
    render(<CourseEditorWorkspace schoolPublicId="school" onClose={vi.fn()} onSaved={onSaved} />);
    expect(screen.getByRole('tab', { name: 'Основное' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'Программа' }));
    fireEvent.click(screen.getByRole('button', { name: 'Создать курс' }));
    expect(screen.getByText('Введите название курса')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Основное' }).getAttribute('aria-selected')).toBe('true');
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: /Название курса/ }), { target: { value: 'Мой курс' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Описание' }), { target: { value: 'Описание курса' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Доступ' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Всей школе' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Программа' }));
    fireEvent.click(screen.getByRole('button', { name: 'Добавить блок' }));
    fireEvent.click(screen.getByRole('button', { name: 'Создать статью' }));
    expect(createArticle).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Создать курс' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(course));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ title: 'Мой курс', description: 'Описание курса', accessMode: 'school' }), undefined, expect.any(Function), expect.any(Function));
  });

  it('просит подтверждение перед закрытием изменённого курса', async () => {
    const onClose = vi.fn();
    render(<CourseEditorWorkspace schoolPublicId="school" course={course} onClose={onClose} onSaved={vi.fn()} />);
    expect(screen.getByRole('tab', { name: 'Программа' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'Основное' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Название курса/ }), { target: { value: 'Новое название' } });
    fireEvent.click(screen.getByRole('button', { name: 'К курсу' }));
    const confirmation = within(screen.getByRole('dialog', { name: 'Закрыть без сохранения?' }));
    const continueButton = confirmation.getByRole('button', { name: 'Продолжить' });
    expect(document.activeElement).toBe(continueButton);
    fireEvent.keyDown(continueButton, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByDisplayValue('Новое название')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'К курсу' }));
    const reopened = within(screen.getByRole('dialog', { name: 'Закрыть без сохранения?' }));
    fireEvent.click(reopened.getByRole('button', { name: 'Не сохранять' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('передаёт выбор о сбросе отметок при редактировании блока', async () => {
    const onSaved = vi.fn();
    render(<CourseEditorWorkspace schoolPublicId="school" course={course} onClose={vi.fn()} onSaved={onSaved} />);
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Время в статье, минут' }), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    const confirmation = within(screen.getByRole('dialog', { name: 'Сохранить отметки о прохождении?' }));
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(confirmation.getByRole('button', { name: 'Сбросить прохождение' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(course));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ keepCompletion: false }), course.publicId, expect.any(Function), expect.any(Function));
  });

  it('не сбрасывает правую панель при ошибке фонового обновления ресурсов', () => {
    const props = { schoolPublicId: 'school', course, onClose: vi.fn(), onSaved: vi.fn() };
    const { rerender } = render(<CourseEditorWorkspace {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Добавить блок' }));
    const search = screen.getByRole('searchbox', { name: 'Поиск статей' });
    fireEvent.change(search, { target: { value: 'css' } });
    state.requests.options.status = 'error';
    rerender(<CourseEditorWorkspace {...props} />);
    expect(screen.getByText(/Не удалось обновить состав курса/)).toBeTruthy();
    expect(screen.getByDisplayValue('css')).toBe(search);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Сохранить' }).disabled).toBe(false);
  });

  it('оставляет повторную загрузку после ошибки и позволяет продолжать при сбое только домашних заданий', () => {
    state.requests.options.status = 'error';
    state.options = null;
    const onClose = vi.fn();
    const { rerender } = render(<CourseEditorWorkspace schoolPublicId="school" course={course} onClose={onClose} onSaved={vi.fn()} />);
    expect(screen.getByText('Не удалось загрузить состав курса')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Сохранить' }).disabled).toBe(true);
    const calls = read.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(read).toHaveBeenCalledTimes(calls + 1);
    expect(homework.refresh).toHaveBeenCalledOnce();
    state.requests.options.status = 'success';
    state.options = { students: [], groups: [] };
    homework.status = 'error';
    rerender(<CourseEditorWorkspace schoolPublicId="school" course={course} onClose={onClose} onSaved={vi.fn()} />);
    expect(screen.getByText(/Не удалось загрузить домашние задания/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Программа курса' })).toBeTruthy();
  });
});

it('refreshes scheduled classes without replacing the picker search or unsaved course title', () => {
  const props = { schoolPublicId: 'school', onClose: vi.fn(), onSaved: vi.fn() };
  const { rerender } = render(<CourseEditorWorkspace {...props} />);
  fireEvent.change(screen.getByRole('textbox', { name: /Название курса/ }), { target: { value: 'Мой черновик' } });
  fireEvent.click(screen.getByRole('tab', { name: 'Программа' }));
  fireEvent.click(screen.getByRole('button', { name: 'Добавить блок' }));
  fireEvent.click(screen.getByRole('button', { name: 'Занятие' }));
  const search = screen.getByRole('searchbox', { name: 'Поиск занятий' });
  fireEvent.change(search, { target: { value: 'Физика' } });
  const sort = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Сортировка занятий по дате' });
  expect(sort.value).toBe('asc');
  read.mockClear();
  fireEvent.change(sort, { target: { value: 'desc' } });
  expect(read).toHaveBeenCalledWith({ kind: 'options', refresh: true, sortEventsDescending: true });
  const failure = { status: 'error', sortEventsDescending: true };
  state.requests.options = failure;
  rerender(<CourseEditorWorkspace {...props} />);
  expect(sort.value).toBe('asc');
  read.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
  expect(read).toHaveBeenCalledWith({ kind: 'options', refresh: true, sortEventsDescending: true });
  const sorted = { students: [], groups: [], eventsDescending: true };
  state.options = sorted;
  state.requests.options = { status: 'success' };
  rerender(<CourseEditorWorkspace {...props} />);
  expect(sort.value).toBe('desc');
  read.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Обновить список' }));
  expect(read).toHaveBeenCalledWith({ kind: 'options', refresh: true });
  state.requests.options.status = 'pending';
  rerender(<CourseEditorWorkspace {...props} />);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Обновляем список…' }).disabled).toBe(true);
  expect(sort.disabled).toBe(true);
  state.requests.options.status = 'error';
  rerender(<CourseEditorWorkspace {...props} />);
  expect(screen.getByText(/Не удалось обновить состав курса/)).toBeTruthy();
  expect(sort.disabled).toBe(true);
  read.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
  expect(read).toHaveBeenCalledWith({ kind: 'options', refresh: true });
  state.requests.options.status = 'success';
  rerender(<CourseEditorWorkspace {...props} />);
  expect(sort.disabled).toBe(false);
  expect(screen.getByDisplayValue('Физика')).toBe(search);
  expect(screen.getByDisplayValue('Мой черновик')).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
});

import WorkspaceFrame from '@/Services/AppShell/components/WorkspaceFrame/WorkspaceFrame';
import type { StudentGroupDto } from '@/Endpoints/students';
import HomeworkPage from '@/Services/Homework/HomeworkPage';
import { HOMEWORK_TEST_TIME, homeworkDefinition } from '@/Services/Homework/homework.testUtils';
import type { HomeworkReviewQueueItem } from '@/Endpoints/Homework/homework.type';
import type { useHomework } from '@/Services/Homework/hooks/useHomework';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let canTeach: boolean;
const queue = { items: [] as HomeworkReviewQueueItem[], status: 'ready', refresh: vi.fn() };
const queueHook = vi.fn((enabled: boolean) => enabled ? queue : { ...queue, items: [] });
let homeworkView: Pick<ReturnType<typeof useHomework>, 'scope' | 'schoolPublicId' | 'userPublicId' | 'homeworks' | 'status' | 'error' | 'refresh'>;
let groupsView: { data?: StudentGroupDto[]; isPending: boolean; isError: boolean; refetch: () => Promise<unknown> };

vi.mock('@/Services/AppShell/hooks/useCurrentSchool', () => ({
  useCurrentSchool: () => ({ capabilities: { canTeach } }),
}));
vi.mock('@/Services/Homework/hooks/useHomeworkReviewQueue', () => ({ useHomeworkReviewQueue: (enabled: boolean) => queueHook(enabled) }));
vi.mock('@/Services/Homework/hooks/useHomework', () => ({ useHomework: () => homeworkView }));
vi.mock('@/Services/Homework/hooks/useHomeworkGroups', () => ({ useHomeworkGroups: () => groupsView }));

function HomeworkCatalogueRoute() {
  return <MemoryRouter initialEntries={['/app/homework']}>
    <WorkspaceFrame>
      <Routes>
        <Route path="/app/homework" element={<HomeworkPage />} />
        <Route path="/app/homework/new" element={<h2>Редактор задания</h2>} />
      </Routes>
    </WorkspaceFrame>
  </MemoryRouter>;
}

function assignmentLinks() {
  return within(screen.getByRole('list', { name: 'Список заданий' })).getAllByRole('link');
}

beforeEach(() => {
  canTeach = true;
  queue.items = [];
  queue.status = 'ready';
  homeworkView = {
    scope: 'student-1:school', schoolPublicId: 'school', userPublicId: 'student-1',
    homeworks: [homeworkDefinition({ canManage: true })], status: 'ready', error: null,
    refresh: vi.fn(async () => undefined),
  };
  groupsView = {
    data: [{ id: 11, name: '7 А' }, { id: 22, name: '7 Б' }],
    isPending: false, isError: false, refetch: vi.fn(async () => undefined),
  };
});

afterEach(cleanup);

describe('Homework catalogue', () => {
  it('links to assignments, exposes teacher creation and keeps rows after a failed read', () => {
    const view = render(<HomeworkCatalogueRoute />);
    expect(screen.getByRole('link', { name: 'Домашняя работа' }).getAttribute('href')).toBe('/app/homework/homework-1');
    expect(screen.getByRole('link', { name: 'На проверку' }).getAttribute('href')).toBe('/app/homework/review-queue');

    homeworkView.status = 'error';
    homeworkView.error = 'Не удалось загрузить';
    view.rerender(<HomeworkCatalogueRoute />);
    expect(screen.getByRole('link', { name: 'Домашняя работа' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(homeworkView.refresh).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Создать задание' }));
    expect(screen.getByRole('heading', { name: 'Редактор задания' })).toBeTruthy();
  });

  it('distinguishes loading and empty student views', () => {
    canTeach = false;
    homeworkView.homeworks = [];
    homeworkView.status = 'loading';
    const view = render(<HomeworkCatalogueRoute />);
    expect(screen.getByRole('progressbar')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Создать задание' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'На проверку' })).toBeNull();
    expect(screen.queryByText('Здесь появятся домашние задания')).toBeNull();

    homeworkView.status = 'ready';
    view.rerender(<HomeworkCatalogueRoute />);
    expect(screen.getByText('Здесь появятся домашние задания')).toBeTruthy();

    homeworkView.homeworks = [homeworkDefinition({ allowedGroupIds: [22] })];
    view.rerender(<HomeworkCatalogueRoute />);
    expect(screen.getByRole('link', { name: 'Домашняя работа' })).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Группа' })).toBeNull();
  });

  it('combines search with the manage-only publication filter and clears both', () => {
    homeworkView.homeworks = [
      homeworkDefinition({ title: 'Уравнения', description: 'Графики функций', canManage: true, deadlineUtc: HOMEWORK_TEST_TIME }),
      homeworkDefinition({ publicId: 'draft', title: 'Параболы', canManage: true, publicationState: 'Draft' }),
      homeworkDefinition({ publicId: 'shared', title: 'Неравенства', deadlineUtc: 'invalid' }),
    ];
    render(<HomeworkCatalogueRoute />);

    const published = screen.getByRole('link', { name: 'Уравнения' });
    expect(published.querySelector('time')?.getAttribute('datetime')).toBe(HOMEWORK_TEST_TIME);
    expect(within(published).getByText('Опубликовано')).toBeTruthy();
    const shared = screen.getByRole('link', { name: 'Неравенства' });
    expect(within(shared).queryByText('Опубликовано')).toBeNull();
    expect(within(shared).getByText('Срок недоступен')).toBeTruthy();
    expect(shared.querySelector('time')).toBeNull();

    fireEvent.change(screen.getByRole('combobox', { name: 'Публикация' }), { target: { value: 'Published' } });
    expect(assignmentLinks()).toEqual([screen.getByRole('link', { name: 'Уравнения' })]);
    const searchBox = screen.getByLabelText('Поиск по заданиям');
    fireEvent.change(searchBox, { target: { value: '  ГРАФИКИ  ' } });
    expect(screen.getByRole('link', { name: 'Уравнения' })).toBeTruthy();
    fireEvent.change(searchBox, { target: { value: 'Параболы' } });
    expect(screen.getByText('Задания не найдены')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Сбросить фильтры' }));
    expect(assignmentLinks()).toHaveLength(3);
    expect(document.activeElement).toBe(searchBox);
    fireEvent.change(searchBox, { target: { value: '  ПАРАБОЛЫ  ' } });
    expect(assignmentLinks()).toEqual([screen.getByRole('link', { name: 'Параболы' })]);
  });

  it('filters manageable assignments by explicit group and combines all three filters', () => {
    homeworkView.homeworks = [
      homeworkDefinition({ title: 'Уравнения', canManage: true, allowedGroupIds: [11, 22] }),
      homeworkDefinition({ publicId: 'draft', title: 'Параболы', canManage: true, allowedGroupIds: [22], publicationState: 'Draft' }),
      homeworkDefinition({ publicId: 'shared', title: 'Неравенства', allowedGroupIds: [22] }),
      homeworkDefinition({ publicId: 'school', title: 'Для всей школы', canManage: true }),
      homeworkDefinition({ publicId: 'individual', title: 'Индивидуальная работа', canManage: true, allowedUserIds: [37] }),
    ];
    render(<HomeworkCatalogueRoute />);

    const group = screen.getByRole('combobox', { name: 'Группа' });
    expect(within(group).getByRole('option', { name: 'Все группы' })).toHaveProperty('value', 'all');
    expect(within(group).getByRole('option', { name: '7 Б' })).toHaveProperty('value', '22');
    expect(assignmentLinks()).toHaveLength(5);
    fireEvent.change(group, { target: { value: '22' } });
    expect(assignmentLinks()).toEqual([
      screen.getByRole('link', { name: 'Уравнения' }), screen.getByRole('link', { name: 'Параболы' }),
    ]);

    const publication = screen.getByRole('combobox', { name: 'Публикация' });
    fireEvent.change(publication, { target: { value: 'Published' } });
    expect(assignmentLinks()).toEqual([screen.getByRole('link', { name: 'Уравнения' })]);
    const searchBox = screen.getByLabelText('Поиск по заданиям');
    fireEvent.change(searchBox, { target: { value: 'Параболы' } });
    expect(screen.getByText('Задания не найдены')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Сбросить фильтры' }));
    expect(group).toHaveProperty('value', 'all');
    expect(publication).toHaveProperty('value', 'all');
    expect(searchBox).toHaveProperty('value', '');
    expect(assignmentLinks()).toHaveLength(5);
  });

  it('keeps assignments visible while the group directory loads or after it fails', () => {
    groupsView = { ...groupsView, data: undefined, isPending: true };
    const view = render(<HomeworkCatalogueRoute />);
    expect(screen.getByRole('link', { name: 'Домашняя работа' })).toBeTruthy();

    groupsView = { ...groupsView, isPending: false, isError: true };
    view.rerender(<HomeworkCatalogueRoute />);
    expect(screen.getByText('Не удалось загрузить группы.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Домашняя работа' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Повторить загрузку групп' }));
    expect(groupsView.refetch).toHaveBeenCalledOnce();
    expect(homeworkView.refresh).not.toHaveBeenCalled();
  });

  it('clears catalogue filters when the school or account changes', () => {
    const view = render(<HomeworkCatalogueRoute />);
    fireEvent.change(screen.getByLabelText('Поиск по заданиям'), { target: { value: 'Другое задание' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Публикация' }), { target: { value: 'Queued' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Группа' }), { target: { value: '22' } });

    homeworkView = { ...homeworkView, schoolPublicId: 'another-school', scope: 'student-1:another-school' };
    view.rerender(<HomeworkCatalogueRoute />);
    expect(screen.getByRole('link', { name: 'Домашняя работа' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Группа' })).toHaveProperty('value', 'all');

    fireEvent.change(screen.getByLabelText('Поиск по заданиям'), { target: { value: 'Другое задание' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Группа' }), { target: { value: '22' } });
    homeworkView = { ...homeworkView, userPublicId: 'student-2', scope: 'student-2:another-school', homeworks: [homeworkDefinition()] };
    view.rerender(<HomeworkCatalogueRoute />);
    expect(screen.getByRole('link', { name: 'Домашняя работа' })).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Публикация' })).toBeNull();
  });

  it('switches layouts while keeping search and sorts assignments without changing the source order', () => {
    const today = new Date();
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1, 13);
    const later = homeworkDefinition({ publicId: 'later', title: 'Алгебра', deadlineUtc: tomorrow.toISOString(), canManage: true });
    const first = homeworkDefinition({ publicId: 'first', title: 'Функции', deadlineUtc: today.toISOString(), canManage: true, createdAt: '2029-01-02T10:00:00Z' });
    homeworkView.homeworks = [later, first, homeworkDefinition({ publicId: 'extra', title: 'Геометрия', description: '' })];
    render(<HomeworkCatalogueRoute />);
    const sort = screen.getByRole('combobox', { name: 'Сортировка' });
    const titles = () => assignmentLinks().map(link => link.getAttribute('href')?.split('/').pop());
    expect(titles()).toEqual(['first', 'later', 'extra']);
    expect(screen.getByText(/Сегодня,/)).toBeTruthy();
    expect(screen.getByText(/Завтра,/)).toBeTruthy();
    fireEvent.change(sort, { target: { value: 'title' } });
    expect(titles()).toEqual(['later', 'extra', 'first']);
    fireEvent.change(sort, { target: { value: 'new' } });
    expect(titles()[0]).toBe('first');
    fireEvent.keyDown(document, { key: '/' });
    const search = screen.getByLabelText('Поиск по заданиям');
    expect(document.activeElement).toBe(search);
    fireEvent.change(search, { target: { value: 'Практика' } });
    fireEvent.click(screen.getByRole('button', { name: 'Карточки' }));
    expect(titles()).toEqual(['first', 'later']);
    fireEvent.click(screen.getByRole('button', { name: 'Календарь' }));
    expect(screen.queryByRole('combobox', { name: 'Сортировка' })).toBeNull();
    expect(within(screen.getByRole('list', { name: 'Сегодня' })).getByRole('link', { name: 'Функции' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Геометрия' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Список' }));
    expect(screen.getByRole('combobox', { name: 'Сортировка' })).toHaveProperty('value', 'new');
    expect(homeworkView.homeworks[0]).toBe(later);
  });

  it('counts a selected day, clears it on reset and forgets it when filters remove that day', () => {
    const today = new Date();
    homeworkView.homeworks = [
      homeworkDefinition({ publicId: 'now', title: 'Графики', deadlineUtc: today.toISOString() }),
      homeworkDefinition({ publicId: 'later', title: 'Задачи' }),
    ];
    render(<HomeworkCatalogueRoute />);
    fireEvent.click(screen.getByRole('button', { name: 'Календарь' }));
    const search = screen.getByLabelText('Поиск по заданиям');
    fireEvent.change(search, { target: { value: 'практика' } });
    const date = screen.getByRole('button', { name: today.toLocaleDateString('ru-RU', { dateStyle: 'full' }) });
    fireEvent.click(date);
    expect(screen.getByRole('status').textContent).toBe('Показано 1 из 2');
    expect(screen.queryByText('Задачи')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Сбросить фильтры' }));
    expect(search).toHaveProperty('value', '');
    expect(screen.getByText('Задачи')).toBeTruthy();
    expect(date.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(date);
    fireEvent.change(search, { target: { value: 'Задачи' } });
    expect(screen.getByText('Задачи')).toBeTruthy();
    fireEvent.change(search, { target: { value: '' } });
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Все сроки' })).toBeNull();
  });

  it('counts waiting submissions separately from publication and offers a scoped review link', () => {
    const id = 'a+b';
    homeworkView.homeworks = [
      homeworkDefinition({ publicId: 'other', title: 'Другое', canManage: true, publicationState: 'Draft' }),
      homeworkDefinition({ publicId: id, title: 'Сумма', canManage: true, allowedGroupIds: [11, 22], allowedUserPublicIds: ['student'] }),
    ];
    queue.items = [1, 2].map(n => ({
      homeworkPublicId: id, homeworkTitle: 'Сумма', attemptPublicId: String(n), studentName: 'Имя', submittedAtUtc: HOMEWORK_TEST_TIME, status: 1,
    }));
    const view = render(<HomeworkCatalogueRoute />);
    expect(queueHook).toHaveBeenCalledWith(true);
    expect(screen.getByRole('link', { name: 'На проверку' }).textContent).toContain('2');
    fireEvent.change(screen.getByRole('combobox', { name: 'Сортировка' }), { target: { value: 'reviews' } });
    expect(assignmentLinks()[0].textContent).toContain('Сумма');
    expect(assignmentLinks()[0].textContent).toContain('7 А, 7 Б, Индивидуально');
    const link = screen.getByRole('link', { name: /Проверить работы по заданию/ });
    expect(link.getAttribute('href')).toBe('/app/homework/review-queue?homework=a%2Bb');
    expect(link.textContent).toContain('2 работы');
    fireEvent.click(screen.getByRole('button', { name: /Черновики/ }));
    expect(screen.queryByRole('link', { name: /Проверить работы по заданию/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Другое' })).toBeTruthy();
    queue.status = 'error';
    view.rerender(<HomeworkCatalogueRoute />);
    fireEvent.click(screen.getByRole('button', { name: 'Обновить очередь проверки' }));
    expect(queue.refresh).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'Другое' })).toBeTruthy();
  });

  it('shows students descriptions without group, publication, authoring or queue controls', () => {
    canTeach = false;
    homeworkView.homeworks = [homeworkDefinition({ allowedGroupIds: [11], description: 'Прочитайте главу' })];
    render(<HomeworkCatalogueRoute />);
    expect(queueHook).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole('button', { name: 'Карточки' }));
    expect(screen.getByText('Прочитайте главу')).toBeTruthy();
    expect(screen.queryByText('7 А')).toBeNull();
    expect(screen.queryByText('Опубликовано')).toBeNull();
    expect(screen.queryByText('На проверку')).toBeNull();
    expect(screen.queryByText('Создать задание')).toBeNull();
    expect(screen.queryByText('По числу работ')).toBeNull();
  });
});

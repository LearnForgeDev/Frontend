import WorkspaceFrame from '@/Services/AppShell/components/WorkspaceFrame/WorkspaceFrame';
import type { StudentGroupDto } from '@/Endpoints/students';
import HomeworkPage from '@/Services/Homework/HomeworkPage';
import { HOMEWORK_TEST_TIME, homeworkDefinition } from '@/Services/Homework/homework.testUtils';
import type { useHomework } from '@/Services/Homework/hooks/useHomework';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let canTeach: boolean;
let homeworkView: Pick<ReturnType<typeof useHomework>, 'scope' | 'schoolPublicId' | 'userPublicId' | 'homeworks' | 'status' | 'error' | 'refresh'>;
let groupsView: { data?: StudentGroupDto[]; isPending: boolean; isError: boolean; refetch: () => Promise<unknown> };

vi.mock('@/Services/AppShell/hooks/useCurrentSchool', () => ({
  useCurrentSchool: () => ({ capabilities: { canTeach }, school: { roles: [canTeach ? 'Teacher' : 'Student'] } }),
}));
vi.mock('@/Services/Homework/hooks/useHomework', () => ({ useHomework: () => homeworkView }));
vi.mock('@/Services/Homework/hooks/useHomeworkGroups', () => ({ useHomeworkGroups: () => groupsView }));
vi.mock('@/Services/Homework/components/HomeworkReminders/HomeworkReminders', () => ({ default: () => null }));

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
    expect(within(group).getByRole('option', { name: 'Все задания' })).toHaveProperty('value', 'all');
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
});

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import WorkspaceFrame from '@/Services/AppShell/components/WorkspaceFrame/WorkspaceFrame';
import type { useCoursesQuery } from '../../hooks/useCourseQueries';
import { makeCourse } from '../../utils/course.fixtures';
import { toCourseDetail, toCourseSummary } from '../../utils/courseMapping';
import type { CourseEditorWorkspaceProps } from '../CourseEditorWorkspace/CourseEditorWorkspace.type';
import CoursesWorkspace from './CoursesWorkspace';

const webCourse = makeCourse({ publicId: 'web', title: 'Веб-разработка', description: 'Теги и семантика HTML' });
const designCourse = makeCourse({ publicId: 'design', title: 'Дизайн интерфейсов', description: null });
const refetch = vi.fn(async () => {});
let canTeach: boolean;
let query: Omit<ReturnType<typeof useCoursesQuery>, 'feature'>;

vi.mock('@/Services/AppShell/hooks/useCurrentSchool', () => ({ useCurrentSchool: () => ({ capabilities: { canTeach } }) }));
vi.mock('../../hooks/useCourseQueries', () => ({ useCoursesQuery: () => query }));
vi.mock('../CourseEditorWorkspace/CourseEditorWorkspace', () => ({
  default: ({ onClose, onSaved }: CourseEditorWorkspaceProps) => <>
    <h1>Новый курс</h1>
    <button onClick={onClose}>Отмена</button>
    <button onClick={() => onSaved(toCourseDetail(webCourse))}>Сохранить</button>
  </>,
}));

beforeEach(() => {
  canTeach = true;
  query = {
    data: [toCourseSummary(webCourse), toCourseSummary(designCourse)],
    isBlocked: false,
    isError: false,
    isFetching: false,
    isPending: false,
    refetch,
  };
});

afterEach(cleanup);

function CatalogueRoutes() {
  return (
    <MemoryRouter initialEntries={['/app/courses']}>
      <WorkspaceFrame>
        <Routes>
          <Route path="/app/courses" element={<CoursesWorkspace schoolPublicId="school" />} />
          <Route path="/app/courses/web" element={<h1>Открыт курс «Веб-разработка»</h1>} />
        </Routes>
      </WorkspaceFrame>
    </MemoryRouter>
  );
}

it('filters the catalogue by title and description and reports the visible course count', () => {
  render(<CatalogueRoutes />);
  const search = screen.getByRole('searchbox', { name: 'Поиск курсов' });
  const courses = screen.getByRole('list', { name: 'Курсы школы' });
  expect(within(courses).getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByRole('status').textContent).toBe('2 курса');
  fireEvent.change(search, { target: { value: '  HTML  ' } });
  expect(screen.getByRole('status').textContent).toBe('1 курс');
  expect(within(courses).getByRole('button', { name: 'Открыть курс «Веб-разработка»' })).toBeTruthy();
  fireEvent.change(search, { target: { value: 'Интерфейсов' } });
  expect(within(courses).getByRole('button', { name: 'Открыть курс «Дизайн интерфейсов»' })).toBeTruthy();
  fireEvent.change(search, { target: { value: 'Неизвестный курс' } });
  expect(screen.getByText('0 курсов').getAttribute('role')).toBe('status');
  expect(screen.getByRole('heading', { name: 'Ничего не найдено' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Сбросить поиск' }));
  expect(screen.getByRole('status').textContent).toBe('2 курса');
});

it('opens and closes the builder from the teacher catalogue and opens the saved course', () => {
  render(<CatalogueRoutes />);
  fireEvent.click(screen.getByRole('button', { name: 'Создать курс' }));
  expect(screen.getByRole('heading', { name: 'Новый курс' })).toBeTruthy();
  expect(screen.queryByRole('banner')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
  expect(screen.getByRole('heading', { name: 'Курсы' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Создать курс' }));
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  expect(screen.getByRole('heading', { name: 'Открыт курс «Веб-разработка»' })).toBeTruthy();
});

it('shows only confirmed learner progress and opens the selected course', () => {
  canTeach = false;
  query.data = [
    { ...toCourseSummary(webCourse), completedLessonCount: 0, progressPercent: 0 },
    toCourseSummary(designCourse),
  ];
  render(<CatalogueRoutes />);
  expect(screen.queryByRole('button', { name: 'Создать курс' })).toBeNull();
  const progress = screen.getByRole('progressbar', { name: 'Прогресс курса' });
  expect(progress.getAttribute('aria-valuenow')).toBe('0');
  expect(screen.getByText('Пройдено 0 из 1')).toBeTruthy();
  const unknownProgress = screen.getByRole('button', { name: 'Открыть курс «Дизайн интерфейсов»' });
  expect(within(unknownProgress).queryByRole('progressbar')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Открыть курс «Веб-разработка»' }));
  expect(screen.getByRole('heading', { name: 'Открыт курс «Веб-разработка»' })).toBeTruthy();
});

it('offers teachers to create their first course and shows students that none are assigned', () => {
  query.data = [];
  const catalogue = render(<CatalogueRoutes />);
  expect(screen.getByRole('heading', { name: 'Создайте первый курс' })).toBeTruthy();
  expect(screen.getAllByRole('button', { name: 'Создать курс' })).toHaveLength(2);
  canTeach = false;
  catalogue.rerender(<CatalogueRoutes />);
  expect(screen.getByRole('heading', { name: 'Вам пока не назначены курсы' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Создать курс' })).toBeNull();
  expect(screen.queryByRole('searchbox')).toBeNull();
});

it('distinguishes loading, cached results and a blocked catalogue and lets the user retry', () => {
  const courses = query.data;
  query = { ...query, data: undefined, isPending: true };
  const catalogue = render(<CatalogueRoutes />);
  expect(screen.getByRole('heading', { name: 'Загружаем курсы' })).toBeTruthy();
  query = { ...query, data: courses, isError: true, isPending: false, isFetching: true };
  catalogue.rerender(<CatalogueRoutes />);
  expect(screen.getByText('Не удалось обновить курсы. Показываем сохранённые данные.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Повторить' }).hasAttribute('disabled')).toBe(true);
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  query = { ...query, isFetching: false };
  catalogue.rerender(<CatalogueRoutes />);
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
  expect(refetch).toHaveBeenCalledOnce();
  query = { ...query, data: undefined, isBlocked: true };
  catalogue.rerender(<CatalogueRoutes />);
  expect(screen.getByRole('heading', { name: 'Курсы сейчас недоступны' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Создать курс' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
  expect(refetch).toHaveBeenCalledTimes(2);
});

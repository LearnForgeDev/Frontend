import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import NextRouterBridge from '@/Router/NextRouterBridge';
import SchoolAccessGuard from '@/Router/SchoolAccessGuard';
import SchoolsPage from '@/Services/AdminPanel/SchoolsPage/SchoolsPage';
import AppShell from '@/Services/AppShell/AppShell';
import { createApplicationStore } from '@/Storage/Application/application.store';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { schoolLinkQueryKey } from '@/Services/Schools/schools.links';
import HomeworkEditorPage from './HomeworkEditorPage';
import { homeworkDefinition } from './homework.testUtils';

const router = vi.hoisted(() => ({ asPath: '', push: vi.fn(), replace: vi.fn(), events: { on: vi.fn(), off: vi.fn() } }));
const homework = vi.hoisted(() => ({ create: vi.fn(), metadata: vi.fn(), access: vi.fn(), saveQuestion: vi.fn() }));
vi.mock('next/router', () => ({ useRouter: () => router }));
vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('@/Services/Chat/components/ChatWidget/ChatWidget', () => ({ default: () => null }));
vi.mock('@/Endpoints/SchoolLinks/schoolLinks', () => ({ resolveSchoolLink: async () => link }));
vi.mock('@/Services/Auth/hooks/useUser', () => ({ useUser: () => ({ user: { userPublicId: 'teacher' } }) }));
vi.mock('@/Services/Schools/hooks/useMySchools', () => ({ useMySchools: () => ({ data: [
  { schoolPublicId: 'one', schoolName: 'Первая школа', roles: ['Teacher'] },
  { schoolPublicId: 'two', schoolName: 'Вторая школа', roles: ['Teacher'] },
] }) }));
vi.mock('./hooks/useHomeworkRealtime', () => ({ useHomeworkRealtime: vi.fn() }));
vi.mock('./hooks/useHomeworkAudience', () => ({ useHomeworkAudience: () => ({ students: [{ publicId: 'student', name: 'Анна' }], groups: [] }) }));
vi.mock('./hooks/useHomework', () => ({ useHomework: () => ({
  ...homework, definition: homeworkDefinition({ canManage: true, canEditDefinition: true }), busy: false,
}) }));

const link = { id: 'token', target: 'homework-edit/homework-1', schoolPublicId: 'one' };

function openPage(path = '/app/homework/homework-1/edit?share=token#question') {
  router.asPath = path;
  window.history.replaceState({}, '', path);
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const client = new QueryClient();
  client.setQueryData(schoolLinkQueryKey('teacher', link.id), link);
  render(<QueryClientProvider client={client}><Provider store={createApplicationStore()}><NextRouterBridge initialPath={path}>
    <Routes><Route path="/app" element={<AppShell />}>
      <Route element={<SchoolAccessGuard />}>
        <Route path="homework/new" element={<HomeworkEditorPage />} />
        <Route path="homework/:homeworkPublicId/edit" element={<HomeworkEditorPage />} />
      </Route>
      <Route path="schools" element={<SchoolsPage />} />
    </Route></Routes>
  </NextRouterBridge></Provider></QueryClientProvider>);
  return confirm;
}

async function chooseSchool(name: RegExp) {
  const sidebar = within(screen.getByRole('complementary'));
  fireEvent.click(sidebar.getByRole('button', { name: /Первая школа/, hidden: true }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
}

function canUnload() {
  return window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
}

beforeEach(() => {
  useGlobalContext.getState().auth.setUser({
    userPublicId: 'teacher', userName: 'Учитель', jwtToken: 'token', refreshToken: 'refresh', exp: 0,
    userRoles: [], activeSchoolPublicId: 'one',
  });
});

afterEach(() => {
  cleanup();
  useGlobalContext.getState().auth.logout();
  localStorage.clear();
});

it('keeps unsaved settings on same-school selection and canceled school, sidebar and header navigation', async () => {
  const confirm = openPage();
  const title = screen.getByRole('textbox', { name: 'Название' });
  fireEvent.change(title, { target: { value: 'Сохранить позже' } });
  await chooseSchool(/Первая школа/);
  expect(confirm).not.toHaveBeenCalled();
  expect(router.push).not.toHaveBeenCalled();
  await chooseSchool(/Вторая школа/);
  expect(confirm).toHaveBeenCalledOnce();
  expect(useGlobalContext.getState().auth.user?.activeSchoolPublicId).toBe('one');
  expect(localStorage.getItem('learnforge.school.teacher')).toBe('one');
  fireEvent.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'Расписание', hidden: true }));
  fireEvent.click(screen.getByRole('button', { name: 'К заданию' }));
  expect(confirm).toHaveBeenCalledTimes(3);
  expect(router.push).not.toHaveBeenCalled();
  expect(title).toHaveProperty('value', 'Сохранить позже');
  expect(canUnload()).toBe(false);
  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByRole('button', { name: 'К заданию' }));
  expect(router.push).toHaveBeenCalledWith('/app/homework/homework-1', undefined, expect.anything());
});

it('confirms once before changing schools even with blocked storage and multiple dirty forms', async () => {
  const confirm = openPage();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Ученики' }));
  fireEvent.click(screen.getByRole('option', { name: 'Анна' }));
  expect(canUnload()).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Изменить' }));
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Максимум баллов' }), { target: { value: '3' } });
  vi.spyOn(Object.getPrototypeOf(localStorage) as Storage, 'setItem').mockImplementation(() => {
    throw new Error('Storage unavailable');
  });
  confirm.mockReturnValue(true);
  await chooseSchool(/Вторая школа/);
  expect(confirm).toHaveBeenCalledOnce();
  expect(useGlobalContext.getState().auth.user?.activeSchoolPublicId).toBe('two');
  expect(router.push).toHaveBeenCalledWith('/app/today', undefined, expect.anything());
  expect(canUnload()).toBe(true);
});

it('protects only edited questions and releases the warning on revert, save or cancel', async () => {
  openPage();
  fireEvent.click(screen.getByRole('button', { name: 'Изменить' }));
  expect(canUnload()).toBe(true);
  const points = screen.getByRole('spinbutton', { name: 'Максимум баллов' });
  fireEvent.change(points, { target: { value: '3' } });
  expect(canUnload()).toBe(false);
  fireEvent.change(points, { target: { value: '1' } });
  expect(canUnload()).toBe(true);
  fireEvent.change(points, { target: { value: '2' } });
  homework.saveQuestion.mockResolvedValueOnce(null).mockResolvedValueOnce(true);
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить вопрос' }));
  await waitFor(() => expect(homework.saveQuestion).toHaveBeenCalledOnce());
  expect(canUnload()).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить вопрос' }));
  await waitFor(() => expect(canUnload()).toBe(true));
  fireEvent.click(screen.getByRole('button', { name: 'Добавить вопрос' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Обязательный вопрос' }));
  expect(canUnload()).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
  expect(canUnload()).toBe(true);
});

it('retains failed creation and enters a successfully created draft without prompting', async () => {
  const confirm = openPage('/app/homework/new');
  expect(canUnload()).toBe(true);
  fireEvent.change(screen.getByRole('textbox', { name: 'Название' }), { target: { value: 'Черновик' } });
  homework.create.mockResolvedValueOnce(null).mockResolvedValueOnce(homeworkDefinition());
  const create = screen.getByRole('button', { name: 'Создать домашнее задание' });
  fireEvent.click(create);
  await waitFor(() => expect(homework.create).toHaveBeenCalledOnce());
  expect(canUnload()).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Все задания' }));
  expect(confirm).toHaveBeenCalledOnce();
  expect(router.push).not.toHaveBeenCalled();
  fireEvent.click(create);
  await waitFor(() => expect(router.push).toHaveBeenCalledWith('/app/homework/homework-1/edit', undefined, expect.anything()));
  expect(confirm).toHaveBeenCalledOnce();
  expect(canUnload()).toBe(true);
});

it('still opens Today for an explicit Continue on the school list', () => {
  const confirm = openPage('/app/schools');
  fireEvent.click(screen.getByRole('button', { name: 'Продолжить работу' }));
  expect(router.push).toHaveBeenCalledWith('/app/today', undefined, expect.anything());
  expect(confirm).not.toHaveBeenCalled();
});

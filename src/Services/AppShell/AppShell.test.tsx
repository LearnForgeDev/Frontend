import { lazy, Suspense } from 'react';
import WorkspaceFrame from './components/WorkspaceFrame/WorkspaceFrame';
import { useHeader } from './hooks/useHeader';
import { useWorkspaceExitGuard } from './hooks/useWorkspaceExit';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, MemoryRouter, Route, Routes, useLocation, useRoutes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/Router/RouteTree';
import type { SchoolRole, UserSchoolInfo } from '@/Endpoints/schools/schools.contract.type';
import SchoolAccessGuard from '@/Router/SchoolAccessGuard';
import CoursePage from '@/Services/Courses/CoursePage';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import AppShell from './AppShell';

const mocks = vi.hoisted(() => ({ schools: vi.fn(), showSubscription: vi.fn(), course: vi.fn(), createLink: vi.fn(), resolveLink: vi.fn() }));
vi.mock('@/Services/Schools/hooks/useMySchools', () => ({ useMySchools: mocks.schools }));
vi.mock('@/Services/Courses/hooks/useCoursePage', () => ({ useCoursePage: mocks.course }));
vi.mock('@/Services/Courses/components/CourseEditorWorkspace/CourseEditorWorkspace', () => ({ default: () => null }));
vi.mock('@/Endpoints/SchoolLinks/schoolLinks', () => ({
  createSchoolLink: mocks.createLink,
  resolveSchoolLink: mocks.resolveLink,
}));
vi.mock('@/Services/Chat/components/ChatWidget/ChatWidget', () => ({ default: () => null }));
vi.mock('@/Services/Auth/hooks/useUser', () => ({ useUser: () => ({ isRestoring: false, isRestoreError: false }) }));
vi.mock('@/Services/Chat/components/ChatProvider/ChatProvider', () => ({ ChatProvider: () => null }));
vi.mock('@/Services/Today/TodayPage', () => ({ default: () => <h1>Сегодня в школе</h1> }));
vi.mock('@/Services/Schools/SubscriptionPage/SubscriptionPage', () => ({
  default: () => {
    mocks.showSubscription();
    return <h1>Подписка школы</h1>;
  },
}));

const school: UserSchoolInfo = { schoolPublicId: 'school', schoolName: 'Тестовая школа', roles: ['Teacher'] };
const clients = new Set<QueryClient>();

function CurrentPath() {
  const location = useLocation();
  return <output data-testid="current-path">{location.pathname}{location.search}{location.hash}</output>;
}

function renderShell(path = '/app/today') {
  return render(<MemoryRouter initialEntries={[path]}><CurrentPath /><Routes>
    <Route path="/app/schools/:schoolPublicId/*" element={<AppShell />} />
    <Route path="*" element={<AppShell />} />
  </Routes></MemoryRouter>);
}

function RegisteredRoutes() {
  return useRoutes(routes);
}

function renderWorkspace(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.add(client);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <CurrentPath />
        <Suspense fallback={null}><RegisteredRoutes /></Suspense>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.schools.mockReturnValue({ data: [school] });
  useGlobalContext.getState().auth.setUser({
    userPublicId: 'user', userName: 'Учитель', jwtToken: 'token', refreshToken: 'refresh', exp: 0, userRoles: [],
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  clients.forEach(client => client.clear());
  clients.clear();
  useGlobalContext.getState().auth.logout();
  localStorage.clear();
});

describe('App navigation', () => {
  it('updates the shared title and actions and clears them on navigation', () => {
    const back = vi.fn();
    function Detail({ title }: { title: string }) {
      useHeader({ title, back: { label: 'К списку', onClick: back }, actions: <button>Изменить</button> });
      return null;
    }
    const page = render(<WorkspaceFrame><Detail title="Статья" /></WorkspaceFrame>);
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('heading', { level: 1, name: 'Статья' })).toBeTruthy();
    fireEvent.click(within(header).getByRole('button', { name: 'К списку' }));
    expect(back).toHaveBeenCalledOnce();
    page.rerender(<WorkspaceFrame><Detail title="Алгебра" /></WorkspaceFrame>);
    expect(within(header).getByRole('heading', { name: 'Алгебра' })).toBeTruthy();
    expect(within(header).getByRole('button', { name: 'Изменить' })).toBeTruthy();
    page.rerender(<WorkspaceFrame><p>Загрузка</p></WorkspaceFrame>);
    expect(screen.queryByRole('banner')).toBeNull();
    expect(screen.getByRole('banner', { hidden: true })).toBe(header);
  });

  it('keeps the workspace mounted while the Files route loads', async () => {
    function TodayPage() {
      useHeader({ title: 'Сегодня', actions: <button>Создать занятие</button> });
      return <p>План на день</p>;
    }
    function FilesPage() {
      useHeader({ title: 'Файлы', actions: <button>Загрузить файл</button> });
      return <p>Список файлов</p>;
    }
    let finishLoading: () => void = () => undefined;
    const LazyFilesPage = lazy(() => new Promise<{ default: typeof FilesPage }>((resolve) => {
      finishLoading = () => resolve({ default: FilesPage });
    }));

    render(<MemoryRouter initialEntries={['/app/today']} useTransitions={false}><Suspense fallback={<p>Загрузка приложения…</p>}><Routes>
      <Route path="/app" element={<AppShell />}>
        <Route path="today" element={<TodayPage />} />
        <Route path="files" element={<LazyFilesPage />} />
      </Route>
    </Routes></Suspense></MemoryRouter>);

    const sidebar = screen.getByRole('complementary');
    const header = screen.getByRole('banner');
    const main = screen.getByRole('main');
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Свернуть меню', hidden: true }));
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Файлы', hidden: true }));

    expect(screen.getByRole('complementary')).toBe(sidebar);
    expect(screen.getByRole('banner')).toBe(header);
    expect(screen.getByRole('main')).toBe(main);
    expect(within(main).getByRole('status').textContent).toBe('Загрузка раздела…');
    expect(within(header).getByRole('heading', { name: 'Файлы' })).toBeTruthy();
    expect(within(header).queryByRole('button', { name: 'Создать занятие' })).toBeNull();

    await act(async () => finishLoading());

    expect(screen.getByRole('complementary')).toBe(sidebar);
    expect(screen.getByRole('banner')).toBe(header);
    expect(screen.getByRole('main')).toBe(main);
    expect(within(sidebar).getByRole('button', { name: 'Развернуть меню', hidden: true })).toBeTruthy();
    expect(within(header).getByRole('button', { name: 'Загрузить файл' })).toBeTruthy();
    expect(within(main).getByText('Список файлов')).toBeTruthy();
    expect(within(main).queryByRole('status')).toBeNull();
  });

  it('keeps the sidebar and header visible while opening a course', async () => {
    const link = { id: 'opaque', schoolPublicId: school.schoolPublicId, target: 'course/course' };
    const client = new QueryClient();
    let finishLink: () => void = () => undefined;
    let finishLoading: () => void = () => undefined;
    mocks.createLink.mockReturnValue(new Promise(resolve => {
      finishLink = () => resolve(link);
    }));
    mocks.resolveLink.mockResolvedValue(link);
    mocks.course.mockReturnValue({
      course: { title: 'Алгебра', canManage: true, itemCount: 0, items: [] },
      query: {},
      tab: 'lessons',
      audienceQuery: {},
      progress: {},
    });
    const LazyCourse = lazy(() => new Promise<{ default: typeof CoursePage }>(resolve => {
      finishLoading = () => resolve({ default: CoursePage });
    }));
    useGlobalContext.getState().auth.setActiveSchoolPublicId(school.schoolPublicId);
    function Catalogue() {
      useHeader({ title: 'Курсы', actions: <button>Создать курс</button> });
      return <Link to="/app/courses/course">Открыть алгебру</Link>;
    }

    const page = render(<QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/app/courses']} useTransitions={false}>
        <CurrentPath />
        <Suspense fallback={<p>Загрузка приложения</p>}><Routes>
          <Route path="/app" element={<AppShell />}>
            <Route element={<SchoolAccessGuard />}>
              <Route path="courses" element={<Catalogue />} />
              <Route path="courses/:coursePublicId" element={<LazyCourse />} />
            </Route>
          </Route>
        </Routes></Suspense>
      </MemoryRouter>
    </QueryClientProvider>);
    const sidebar = screen.getByRole('complementary');
    const header = screen.getByRole('banner');
    fireEvent.click(screen.getByRole('link', { name: 'Открыть алгебру' }));
    expect(await within(screen.getByRole('main')).findByRole('status')).toBeTruthy();
    expect(screen.getByRole('banner')).toBe(header);
    expect(within(header).queryByRole('button', { name: 'Создать курс' })).toBeNull();
    await act(async () => finishLink());
    await within(screen.getByRole('main')).findByText('Загрузка раздела…');
    await waitFor(() => expect(screen.getByTestId('current-path').textContent).toBe('/app/courses/course?share=opaque'));
    expect(screen.getByRole('complementary')).toBe(sidebar);
    expect(screen.getByRole('banner')).toBe(header);
    expect(within(header).getByRole('heading', { name: 'Курсы' })).toBeTruthy();
    await act(async () => finishLoading());
    expect(await within(header).findByRole('heading', { name: 'Алгебра' })).toBeTruthy();
    expect(within(header).getByRole('button', { name: 'Настройки' })).toBeTruthy();
    const courseTabs = within(screen.getByRole('group', { name: 'Раздел курса' }));
    expect(courseTabs.getAllByRole('button').map(button => button.textContent)).toEqual(['Программа', 'Прогресс']);
    page.unmount();
    client.clear();
  });

  it('keeps named navigation and school selection available after collapsing', async () => {
    renderShell();
    const sidebar = screen.getByRole('complementary');
    const navigation = within(sidebar).getByRole('navigation', { name: 'Разделы школы' });
    const collapse = screen.getByRole('button', { name: 'Свернуть меню', hidden: true });
    expect(collapse.textContent).toBe('Свернуть меню');
    fireEvent.click(collapse);
    const expand = screen.getByRole('button', { name: 'Развернуть меню', hidden: true });
    expect(expand.getAttribute('aria-expanded')).toBe('false');
    expect(expand.textContent).toBe('');
    expect(navigation.textContent).toBe('');
    const profile = within(sidebar).getByRole('button', { name: 'Открыть профиль', hidden: true });
    expect(within(profile).queryByText('Профиль')).toBeNull();
    fireEvent.click(within(navigation).getByRole('button', { name: 'Расписание', hidden: true }));
    expect(screen.getByTestId('current-path').textContent).toBe('/app/schedule');
    fireEvent.click(within(sidebar).getByRole('button', { name: school.schoolName, hidden: true }));
    await waitFor(() => expect(screen.getByRole('menuitem', { name: /Тестовая школа/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('menuitem', { name: /Тестовая школа/ }));
    expect(useGlobalContext.getState().auth.user?.activeSchoolPublicId).toBeUndefined();
    expect(screen.getByTestId('current-path').textContent).toBe('/app/schedule');
    fireEvent.click(screen.getByRole('button', { name: 'Развернуть меню', hidden: true }));
    expect(within(navigation).getByText('Расписание')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Свернуть меню', hidden: true }).getAttribute('aria-expanded')).toBe('true');
  });

  it('guards section and profile navigation and ignores selection of the current school', async () => {
    const guarded = vi.fn<(action: () => void) => void>();
    function Editor() {
      useWorkspaceExitGuard(guarded);
      return null;
    }
    render(<MemoryRouter initialEntries={['/app/today']}><CurrentPath /><Routes>
      <Route path="/app" element={<AppShell />}>
        <Route path="today" element={<Editor />} />
        <Route path="schedule" element={<div />} />
      </Route>
    </Routes></MemoryRouter>);
    const sidebar = within(screen.getByRole('complementary'));
    fireEvent.click(sidebar.getByRole('button', { name: /Тестовая школа/, hidden: true }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Тестовая школа/ }));
    expect(guarded).not.toHaveBeenCalled();
    fireEvent.click(sidebar.getByRole('button', { name: 'Открыть профиль', hidden: true }));
    expect(guarded).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('current-path').textContent).toBe('/app/today');
    fireEvent.click(sidebar.getByRole('button', { name: 'Расписание', hidden: true }));
    expect(guarded).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('current-path').textContent).toBe('/app/today');
    act(() => guarded.mock.calls[1][0]());
    expect(screen.getByTestId('current-path').textContent).toBe('/app/schedule');
  });

  it('opens the school list from the switcher', async () => {
    renderShell();
    const sidebar = screen.getByRole('complementary');
    fireEvent.click(within(sidebar).getByRole('button', { name: /Тестовая школа/, hidden: true }));
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Все школы' })).toBeTruthy());
    fireEvent.click(screen.getByRole('menuitem', { name: 'Все школы' }));
    expect(screen.getByTestId('current-path').textContent).toBe('/app/schools');
  });

  it('hides empty school switchers on an account page', () => {
    mocks.schools.mockReturnValue({ data: [] });
    renderShell('/app/profile');
    expect(screen.queryByRole('button', { name: 'Выберите школу', hidden: true })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Профиль' })).toBeTruthy();
    fireEvent.click(screen.getByTestId('nav-mobile-more'));
    expect(screen.getByRole('button', { name: 'Открыть профиль' })).toBeTruthy();
  });

  it('retains the confirmed route school when opening profile from a direct school URL', () => {
    useGlobalContext.getState().auth.setActiveSchoolPublicId('previous-school');
    renderShell('/app/lessons?view=recent#lesson');
    fireEvent.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'Открыть профиль', hidden: true }));
    expect(screen.getByTestId('current-path').textContent).toBe('/app/profile');
    expect(useGlobalContext.getState().auth.user?.activeSchoolPublicId).toBe(school.schoolPublicId);
    expect(within(screen.getByRole('complementary')).getByRole('button', { name: /Тестовая школа/, hidden: true })).toBeTruthy();
    expect(within(screen.getByRole('navigation', { name: 'Разделы школы' })).getByRole('button', { name: 'Расписание', hidden: true })).toBeTruthy();
  });
});

it.each([undefined, 'false', '1'])('keeps school navigation free of mock payments with flag %s', flag => {
  vi.stubEnv('NEXT_PUBLIC_MOCK_PAYMENTS', flag);
  const read = vi.spyOn(Storage.prototype, 'getItem');
  renderShell();
  expect(screen.queryByTestId('nav-desktop-payments')).toBeNull();
  expect(screen.getByTestId('nav-desktop-schedule')).toBeTruthy();
  expect(read.mock.calls.some(([key]) => key.startsWith('learnforge.mock-payment.'))).toBe(false);
});

it('lists the payment catalogue and leaves unpaid sections out of navigation', () => {
  vi.stubEnv('NEXT_PUBLIC_MOCK_PAYMENTS', 'true');
  renderShell();
  const navigation = within(screen.getByRole('complementary')).getByRole('navigation', { name: 'Разделы школы' });
  expect(within(navigation).queryByTestId('nav-desktop-schedule')).toBeNull();
  fireEvent.click(within(navigation).getByTestId('nav-desktop-payments'));
  expect(screen.getByTestId('current-path').textContent).toBe('/app/payments');
});

describe('School subscription access', () => {
  it.each(['desktop', 'mobile'])('opens school settings for the owner from %s navigation', async navigation => {
    mocks.schools.mockReturnValue({ data: [{ ...school, roles: ['Owner'] }] });
    renderWorkspace('/app/today');
    await screen.findByRole('heading', { name: 'Сегодня в школе' });

    let menu = screen.getByRole('complementary');
    if (navigation === 'mobile') {
      fireEvent.click(screen.getByTestId('nav-mobile-more'));
      menu = await screen.findByRole('dialog', { name: 'Разделы' });
    }
    fireEvent.click(within(menu).getByRole('button', { name: 'Настройки школы', hidden: navigation === 'desktop' }));

    expect(await screen.findByRole('heading', { name: 'Подписка школы' })).toBeTruthy();
    expect(screen.getByTestId('current-path').textContent).toBe('/app/subscription');
  });

  it.each(['Teacher', 'Student'] satisfies SchoolRole[])('redirects a %s who owns a different school', async role => {
    mocks.schools.mockReturnValue({
      data: [
        { ...school, roles: [role] },
        { schoolPublicId: 'other', schoolName: 'Другая школа', roles: ['Owner'] },
      ],
    });
    useGlobalContext.getState().auth.setActiveSchoolPublicId(school.schoolPublicId);
    renderWorkspace('/app/subscription');

    expect(await screen.findByRole('heading', { name: 'Сегодня в школе' })).toBeTruthy();
    expect(screen.getByTestId('current-path').textContent).toBe('/app/today');
    expect(mocks.showSubscription).not.toHaveBeenCalled();
    const sidebar = screen.getByRole('complementary');
    expect(within(sidebar).queryByRole('button', { name: 'Настройки школы', hidden: true })).toBeNull();
    fireEvent.click(screen.getByTestId('nav-mobile-more'));
    const menu = await screen.findByRole('dialog', { name: 'Разделы' });
    expect(within(menu).queryByRole('button', { name: 'Настройки школы' })).toBeNull();
  });
});

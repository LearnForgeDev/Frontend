import { lazy, Suspense } from 'react';
import WorkspaceFrame from './components/WorkspaceFrame/WorkspaceFrame';
import { useHeader } from './hooks/useHeader';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserSchoolInfo } from '@/Endpoints/schools/schools.contract.type';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import AppShell from './AppShell';

const mocks = vi.hoisted(() => ({ schools: vi.fn() }));
vi.mock('@/Services/Schools/hooks/useMySchools', () => ({ useMySchools: mocks.schools }));

const school: UserSchoolInfo = { schoolPublicId: 'school', schoolName: 'Тестовая школа', roles: ['Teacher'] };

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

beforeEach(() => {
  vi.resetAllMocks();
  mocks.schools.mockReturnValue({ data: [school] });
  useGlobalContext.getState().auth.setUser({
    userPublicId: 'user', userName: 'Учитель', jwtToken: 'token', refreshToken: 'refresh', exp: 0, userRoles: [],
  });
});

afterEach(() => {
  cleanup();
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
    expect(useGlobalContext.getState().auth.user?.activeSchoolPublicId).toBe(school.schoolPublicId);
    expect(screen.getByTestId('current-path').textContent).toBe('/app/today');
    fireEvent.click(screen.getByRole('button', { name: 'Развернуть меню', hidden: true }));
    expect(within(navigation).getByText('Расписание')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Свернуть меню', hidden: true }).getAttribute('aria-expanded')).toBe('true');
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

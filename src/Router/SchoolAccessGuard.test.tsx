import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { useSchoolId } from '@/Services/Schools/hooks/useSchoolId';
import SchoolAccessGuard from './SchoolAccessGuard';
import SchoolCapabilityGuard from './SchoolCapabilityGuard';
import LegacySchoolRedirect from './LegacySchoolRedirect';

const mocks = vi.hoisted(() => ({ issue: vi.fn(), resolve: vi.fn(), schools: vi.fn() }));
vi.mock('@/Endpoints/SchoolLinks/schoolLinks', () => ({ createSchoolLink: mocks.issue, resolveSchoolLink: mocks.resolve }));
vi.mock('@/Services/Schools/hooks/useMySchools', () => ({ useMySchools: mocks.schools }));
const memberships = ['first', 'second'].map(schoolPublicId => ({ schoolPublicId, schoolName: schoolPublicId, roles: ['Teacher'] }));
const link = { id: 'opaque', schoolPublicId: 'second', target: 'lesson/7' };
const clients = new Set<QueryClient>();
const identity = { userPublicId: 'reader', userName: 'Читатель', jwtToken: 'jwt', refreshToken: 'refresh', exp: 0, userRoles: [] };

function Location() {
  const location = useLocation();
  return <output data-testid="address">{location.pathname}{location.search}{location.hash}</output>;
}

function Detail() {
  const id = useSchoolId();
  const { lessonId } = useParams();
  return <div>{id} / {lessonId}</div>;
}

function visit(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.add(client);
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Location /><Routes>
    <Route path="/app/schools/:schoolPublicId/*" element={<LegacySchoolRedirect />} />
    <Route path="/app/schools" element={<div>Школы</div>} />
    <Route element={<SchoolAccessGuard />}>
      <Route path="/app/lessons/:lessonId" element={<Detail />} />
      <Route path="/app/schedule" element={<div>Расписание</div>} />
      <Route path="/app/chats" element={<div>Диалог</div>} />
      <Route element={<SchoolCapabilityGuard capability="canTeach" />}>
        <Route path="/app/homework/new" element={<div>Новое задание</div>} />
        <Route path="/app/homework/review-queue" element={<div>На проверку</div>} />
      </Route>
    </Route>
  </Routes></MemoryRouter></QueryClientProvider>);
}

beforeEach(() => {
  localStorage.clear();
  useGlobalContext.getState().auth.setUser(identity);
  mocks.schools.mockReturnValue({ data: memberships });
  mocks.resolve.mockResolvedValue(link);
  mocks.issue.mockResolvedValue(link);
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  clients.forEach(client => client.clear());
  clients.clear();
  useGlobalContext.getState().auth.logout();
});

it('restores a copied detail in its verified school and keeps its locator in the address', async () => {
  visit('/app/lessons/7?share=opaque#reading');
  expect(await screen.findByText('second / 7')).toBeTruthy();
  expect(screen.getByTestId('address').textContent).toBe('/app/lessons/7?share=opaque#reading');
  expect(localStorage.getItem('learnforge.school.reader')).toBe('second');
  expect(mocks.issue).not.toHaveBeenCalled();
});

it('normalizes an authorized legacy detail and preserves its search and fragment', async () => {
  visit('/app/schools/second/lessons/7?edit=true#reading');
  await waitFor(() => expect(screen.getByTestId('address').textContent).toBe('/app/lessons/7?edit=true&share=opaque#reading'));
  expect(await screen.findByText('second / 7')).toBeTruthy();
  expect(mocks.issue).toHaveBeenCalledWith('second', 'lesson/7');
});

it('rejects a token for another resource without switching school', async () => {
  useGlobalContext.getState().auth.setActiveSchoolPublicId('first');
  visit('/app/lessons/8?share=opaque');
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByText('first / 8')).toBeNull();
  expect(localStorage.getItem('learnforge.school.reader')).toBe('first');
});

it('rejects a foreign legacy school and does not issue a token in the current school', async () => {
  useGlobalContext.getState().auth.setActiveSchoolPublicId('first');
  visit('/app/schools/unknown/lessons/7');
  expect(await screen.findByText('Школы')).toBeTruthy();
  expect(mocks.issue).not.toHaveBeenCalled();
});

it('avoids selecting a school by guesswork when an unscoped detail has multiple candidates', async () => {
  visit('/app/lessons/7');
  expect(await screen.findByText('Школы')).toBeTruthy();
  expect(mocks.issue).not.toHaveBeenCalled();
});

it.each([
  ['schedule?create=1', 'Расписание'],
  ['homework/new', 'Новое задание'],
])('resolves a course creation shortcut to %s in the source school', async (path, title) => {
  visit(`/app/schools/second/${path}`);
  expect(await screen.findByText(title)).toBeTruthy();
  expect(screen.getByTestId('address').textContent).toBe(`/app/${path}`);
  expect(useGlobalContext.getState().auth.user?.activeSchoolPublicId).toBe('second');
  expect(mocks.issue).not.toHaveBeenCalled();
});

it('opens the homework review queue in the active school without a resource link', async () => {
  useGlobalContext.getState().auth.setActiveSchoolPublicId('second');
  mocks.issue.mockRejectedValue(new Error('Resource not found'));

  visit('/app/homework/review-queue');

  expect(await screen.findByText('На проверку')).toBeTruthy();
  expect(screen.getByTestId('address').textContent).toBe('/app/homework/review-queue');
  expect(mocks.issue).not.toHaveBeenCalled();
});

it('reopens the participants’ conversation from either side while keeping the portable address', async () => {
  mocks.resolve.mockResolvedValue({ ...link, target: 'direct/sender' });
  visit('/app/chats?user=reader&share=opaque#latest');
  await waitFor(() => expect(screen.getByTestId('address').textContent).toBe('/app/chats?user=sender&share=opaque#latest'));
  expect(await screen.findByText('Диалог')).toBeTruthy();
  expect(localStorage.getItem('learnforge.school.reader')).toBe('second');
});

it('does not use a direct conversation token with a third person’s id', async () => {
  mocks.resolve.mockResolvedValue({ ...link, target: 'direct/sender' });
  visit('/app/chats?user=someone-else&share=opaque');
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByText('Диалог')).toBeNull();
});

it('keeps an open detail in its school when another tab switches and the session refreshes', async () => {
  visit('/app/lessons/7?share=opaque');
  const detail = await screen.findByText('second / 7');
  const key = 'learnforge.school.reader';
  const realWindow = window;
  const replace = vi.fn();
  localStorage.setItem(key, 'first');
  vi.stubGlobal('window', { location: { replace } });
  try {
    realWindow.dispatchEvent(new StorageEvent('storage', { key, oldValue: 'second', newValue: 'first' }));
  } finally {
    vi.unstubAllGlobals();
  }
  act(() => useGlobalContext.getState().auth.setUser({ ...identity, refreshToken: 'new-refresh' }));
  expect(replace).not.toHaveBeenCalled();
  expect(screen.getByText('second / 7')).toBe(detail);
  expect(useGlobalContext.getState().auth.user?.activeSchoolPublicId).toBe('second');
  expect(localStorage.getItem(key)).toBe('first');
});

it.each(['Student', 'Teacher', 'Owner'])('keeps chat accessible without a demo receipt for %s by default', async role => {
  mocks.schools.mockReturnValue({ data: [{ ...memberships[1], roles: [role] }] });
  visit('/app/chats');
  expect(await screen.findByText('Диалог')).toBeTruthy();
  expect(screen.queryByText('Требуется оплата')).toBeNull();
});

it('unlocks only the purchased service in the verified school and remembers it after remounting', async () => {
  vi.stubEnv('NEXT_PUBLIC_MOCK_PAYMENTS', 'true');
  mocks.schools.mockReturnValue({ data: [{ ...memberships[1], roles: ['Owner'] }, memberships[0]] });
  visit('/app/lessons/7?share=opaque');
  const checkout = await screen.findByRole('button', { name: 'Тестовая оплата: Статьи' });
  expect(screen.queryByText('second / 7')).toBeNull();
  fireEvent.click(checkout);
  expect(await screen.findByText('second / 7')).toBeTruthy();

  cleanup();
  visit('/app/lessons/7?share=opaque');
  expect(await screen.findByText('second / 7')).toBeTruthy();

  cleanup();
  visit('/app/chats');
  expect(await screen.findByText('Требуется оплата')).toBeTruthy();
  expect(screen.queryByText('Диалог')).toBeNull();

  cleanup();
  useGlobalContext.getState().auth.setActiveSchoolPublicId('first');
  visit('/app/lessons/7');
  expect(await screen.findByText('Оплачивать сервисы может владелец школы.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Тестовая оплата: Статьи' })).toBeNull();
  expect(screen.queryByText('first / 7')).toBeNull();
  expect(mocks.issue).not.toHaveBeenCalled();
});

it('keeps the service locked if saving the mock receipt fails', async () => {
  vi.stubEnv('NEXT_PUBLIC_MOCK_PAYMENTS', 'true');
  mocks.schools.mockReturnValue({ data: [{ ...memberships[1], roles: ['Owner'] }] });
  visit('/app/chats');
  const checkout = await screen.findByRole('button', { name: 'Тестовая оплата: Чаты' });
  const storage = localStorage;
  vi.stubGlobal('localStorage', {
    getItem: storage.getItem.bind(storage),
    setItem: () => { throw new Error('Storage unavailable'); },
  });
  try {
    fireEvent.click(checkout);
    expect((await screen.findByRole('alert')).textContent).toContain('Не удалось сохранить оплату');
    expect(screen.queryByText('Диалог')).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
  fireEvent.click(checkout);
  expect(await screen.findByText('Диалог')).toBeTruthy();
});

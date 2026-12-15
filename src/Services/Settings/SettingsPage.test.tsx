import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { SchoolRole } from '@/Endpoints/schools/schools.contract.type';
import SchoolCapabilityGuard from '@/Router/SchoolCapabilityGuard';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import SettingsPage from './SettingsPage';

const mocks = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), schools: vi.fn() }));
vi.mock('@/Endpoints/factory/factory', () => ({ createQueryFnWithRefresh: () => mocks }));
vi.mock('@/Services/Schools/hooks/useMySchools', () => ({ useMySchools: mocks.schools }));

const disabled = { data: { schoolPublicId: 'math', allowGifs: false } };
const enabled = { data: { schoolPublicId: 'math', allowGifs: true } };

function renderSettings(role: SchoolRole = 'Owner') {
  mocks.schools.mockReturnValue({ data: [{ schoolPublicId: 'math', schoolName: 'Математика', roles: [role] }] });
  render(<QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={['/app/settings']}>
      <Routes>
        <Route element={<SchoolCapabilityGuard capability="canManageSchool" />}>
          <Route path="/app/settings" element={<SettingsPage />} />
        </Route>
        <Route path="/app/today" element={<p>Сегодня</p>} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  useGlobalContext.getState().auth.setUser({
    userPublicId: 'user', userName: 'Ольга', jwtToken: 'token', refreshToken: 'refresh', exp: 0, userRoles: [],
  });
});

afterEach(() => {
  cleanup();
  useGlobalContext.getState().auth.logout();
  localStorage.clear();
});

it('saves the school policy only after the server confirms the change', async () => {
  let confirm!: (value: typeof enabled) => void;
  const pending = new Promise<typeof enabled>(resolve => {
    confirm = resolve;
  });
  mocks.get.mockResolvedValue(disabled);
  mocks.put.mockReturnValueOnce(pending).mockResolvedValueOnce(disabled);
  renderSettings();
  const toggle = await screen.findByRole('switch', { name: 'Разрешить отправку GIF' });
  expect(screen.getByText('Математика')).toBeTruthy();
  expect(mocks.get).toHaveBeenCalledWith('/api/ApiMeet/settings', { params: { schoolPublicId: 'math' } });
  fireEvent.click(toggle);
  await waitFor(() => expect(toggle).toHaveProperty('disabled', true));
  expect(toggle).toHaveProperty('checked', false);
  expect(mocks.put).toHaveBeenCalledWith('/api/ApiMeet/settings', enabled.data);
  confirm(enabled);
  await waitFor(() => expect(toggle).toHaveProperty('checked', true));
  fireEvent.click(toggle);
  await waitFor(() => expect(toggle).toHaveProperty('checked', false));
  expect(mocks.put).toHaveBeenLastCalledWith('/api/ApiMeet/settings', disabled.data);
});

it('rejects a policy from another school and allows a retry', async () => {
  mocks.get.mockResolvedValueOnce({ data: { schoolPublicId: 'other', allowGifs: true } }).mockResolvedValueOnce(disabled);
  renderSettings();
  const retry = await screen.findByRole('button', { name: 'Повторить' });
  expect(screen.queryByRole('switch')).toBeNull();
  fireEvent.click(retry);
  expect(await screen.findByRole('switch')).toHaveProperty('checked', false);
});

it('rereads the server value when saving fails and permits another change', async () => {
  mocks.get.mockResolvedValue(disabled);
  mocks.put.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(enabled);
  renderSettings();
  fireEvent.click(await screen.findByRole('switch'));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(mocks.get).toHaveBeenCalledTimes(2);
  const toggle = screen.getByRole('switch');
  expect(toggle).toHaveProperty('checked', false);
  fireEvent.click(toggle);
  await waitFor(() => expect(toggle).toHaveProperty('checked', true));
  expect(screen.queryByRole('alert')).toBeNull();
});

it.each(['Student', 'Teacher'] as const)('redirects a %s who opens the settings link', role => {
  renderSettings(role);
  expect(screen.getByText('Сегодня')).toBeTruthy();
  expect(mocks.get).not.toHaveBeenCalled();
});

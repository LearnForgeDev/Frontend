import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useRef } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { PropsWithChildren } from 'react';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import StudentGroups from '@/Services/Schools/components/StudentGroups/StudentGroups';
import StudentsPage from '@/Services/Schools/StudentsPage/StudentsPage';
import { StudentsTable } from '@/Services/Schools/StudentsPage/Components/StudentsTable';
import { useStudentGroups } from '@/Services/Schools/hooks/useStudentGroups';
import { WITHOUT_GROUP } from '@/Services/Schools/utils/groupColor.utils';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';

const requests = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock('@/Endpoints/factory/factory', () => ({
  createApiClient: () => ({}),
  createQueryFnWithRefresh: () => requests,
}));
vi.mock('@/Services/Schools/SchoolOverview/Components/InviteTokenWidget', () => ({ InviteTokenWidget: () => null }));
vi.mock('@/Services/Schools/StudentsPage/Components/InviteList', () => ({ default: () => null }));
vi.mock('@/Services/AppShell/hooks/useCurrentSchool', () => ({
  useCurrentSchool: () => ({ schoolPublicId: 'school', capabilities: { canTeach: true } }),
}));
vi.mock('@/Services/Schools/StudentsPage/hooks/useStudents', () => ({
  useStudents: () => ({ data: [{ publicId: 'member', displayName: 'Ирина' }] }),
}));

const path = '/api/ApiStudentGroups/school';
const student = { userPublicId: 'member', displayName: 'Ирина' };
const group = { publicId: 'group', name: 'Понедельник', memberPublicIds: [student.userPublicId] };
const client = new QueryClient({ defaultOptions: { queries: { retry: false, networkMode: 'online' }, mutations: { networkMode: 'always' } } });

beforeEach(() => {
  vi.resetAllMocks();
  requests.get.mockResolvedValue({ data: { groups: [group], members: [student] } });
  useGlobalContext.getState().auth.setUser({
    userPublicId: 'teacher', userName: 'Преподаватель', jwtToken: 'unused',
    refreshToken: 'unused', userRoles: [], exp: 4_000_000_000,
  });
});

afterEach(() => {
  cleanup();
  client.clear();
  onlineManager.setOnline(true);
  useGlobalContext.getState().auth.logout();
});

function GroupRoster({ filters }: { filters?: string[] }) {
  const directory = useStudentGroups('school');
  const search = useRef<HTMLInputElement>(null);
  return <>
    <input ref={search} aria-label="Найти ученика" type="search" />
    <StudentGroups directory={directory} />
    <StudentsTable schoolPublicId="school" groups={directory.data?.groups} filters={filters}
      onToggleMembership={directory.toggleMembership} isGroupWriting={directory.isWriting}
      onGroupMenuRemoved={() => search.current?.focus()} onOpenChat={vi.fn()} />
  </>;
}

function openGroups(filters?: string[]) {
  render(<QueryClientProvider client={client}><GroupRoster filters={filters} /></QueryClientProvider>);
}

it('edits a group from the filter without changing the selected groups or student search', async () => {
  requests.put.mockResolvedValue({ data: { ...group, name: 'Среда' } });
  render(<QueryClientProvider client={client}><MemoryRouter><StudentsPage /></MemoryRouter></QueryClientProvider>);
  const search = screen.getByRole('searchbox', { name: 'Найти ученика' });
  fireEvent.change(search, { target: { value: 'Ирин' } });
  const filter = screen.getByRole('button', { name: 'Все группы' });
  await waitFor(() => expect(filter).toHaveProperty('disabled', false));
  filter.focus();
  fireEvent.click(filter);
  expect(screen.queryByRole('button', { name: 'Изменить группу Без группы' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Найти группу'), { target: { value: 'Пон' } });
  fireEvent.click(screen.getByRole('checkbox', { name: group.name }));
  fireEvent.click(screen.getByRole('button', { name: 'Изменить группу Понедельник' }));

  const dialog = screen.getByRole('dialog', { name: 'Изменить группу' });
  expect(within(dialog).getByLabelText('Название группы')).toHaveProperty('value', group.name);
  fireEvent.change(within(dialog).getByLabelText('Название группы'), { target: { value: 'Среда' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
  expect(await screen.findByRole('button', { name: /Ирина.*Среда/ })).toBeTruthy();
  expect(requests.put).toHaveBeenCalledWith(`${path}/group`, {
    name: 'Среда', memberPublicIds: [student.userPublicId], color: undefined,
  });
  expect(search).toHaveProperty('value', 'Ирин');
  expect(filter.textContent).toContain('Группы · 1');
  expect(document.activeElement).toBe(filter);
});

it('opens group management directly from the roster toolbar', async () => {
  render(<QueryClientProvider client={client}><MemoryRouter><StudentsPage /></MemoryRouter></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Изменить группы' }));
  const manager = screen.getByRole('dialog', { name: 'Управление группами' });
  expect(await within(manager).findByRole('button', { name: 'Изменить группу Понедельник' })).toBeTruthy();
  expect(within(manager).getByRole('button', { name: 'Создать группу' })).toBeTruthy();
});

it('retries loading and keeps the same group ID and selected members after a failed create', async () => {
  requests.get.mockRejectedValueOnce(new Error('offline'));
  requests.post.mockRejectedValueOnce(new Error('timeout'));
  requests.post.mockImplementation((url: string, input: { name: string; memberPublicIds: string[] }) =>
    Promise.resolve({ data: { publicId: url.split('/').at(-1), ...input } }));
  openGroups();
  fireEvent.click(await screen.findByRole('button', { name: 'Повторить' }));
  const add = await screen.findByRole('button', { name: 'Создать группу' });
  await waitFor(() => expect(add).toHaveProperty('disabled', false));
  fireEvent.click(add);

  const dialog = screen.getByRole('dialog', { name: 'Новая группа' });
  const save = within(dialog).getByRole('button', { name: 'Сохранить' });
  expect(save).toHaveProperty('disabled', true);
  fireEvent.change(within(dialog).getByLabelText('Название группы'), { target: { value: 'Вторник' } });
  fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Цвет группы' }));
  fireEvent.click(await screen.findByRole('option', { name: /Охра/ }));
  fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Участники' }));
  fireEvent.click(await screen.findByRole('option', { name: student.displayName }));
  fireEvent.click(save);
  expect(await within(dialog).findByRole('alert')).toBeTruthy();
  expect(within(dialog).getByLabelText('Название группы')).toHaveProperty('value', 'Вторник');
  fireEvent.click(save);
  expect(await screen.findByRole('button', { name: 'Изменить группу Вторник' })).toBeTruthy();
  expect(within(screen.getByRole('row', { name: /Ирина/ })).getByText(/Вторник/)).toBeTruthy();
  expect(requests.post).toHaveBeenCalledTimes(2);
  expect(requests.post.mock.calls[1]).toEqual(requests.post.mock.calls[0]);
  expect(requests.post.mock.calls[0][1]).toEqual({ name: 'Вторник', memberPublicIds: [student.userPublicId], color: 'ochre' });
});

it('updates an existing group and keeps it visible when the backend rejects deletion', async () => {
  requests.put.mockResolvedValue({ data: { ...group, name: 'Среда' } });
  requests.delete.mockRejectedValueOnce(new AxiosError('in use', undefined, undefined, undefined, {
    data: null, status: 409, statusText: 'Conflict', headers: {}, config: { headers: new AxiosHeaders() },
  }));
  requests.delete.mockResolvedValueOnce({ data: {} });
  openGroups();
  fireEvent.click(await screen.findByRole('button', { name: 'Изменить группу Понедельник' }));
  fireEvent.change(screen.getByLabelText('Название группы'), { target: { value: 'Среда' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Цвет группы' }));
  fireEvent.click(await screen.findByRole('option', { name: /Красный/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  await waitFor(() => expect(requests.put).toHaveBeenCalledWith(
    `${path}/group`, { name: 'Среда', memberPublicIds: [student.userPublicId], color: 'red' },
  ));

  fireEvent.click(await screen.findByRole('button', { name: 'Удалить группу Среда' }));
  const dialog = screen.getByRole('dialog', { name: 'Удалить группу' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Удалить' }));
  expect(await within(dialog).findByText(/Удалить можно только пустую группу/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Удалить' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Изменить группу Среда' })).toBeNull());
  expect(requests.delete).toHaveBeenCalledWith(`${path}/group`);
});

it('toggles group membership through the roster menu and retries a failed write', async () => {
  const otherGroup = { publicId: 'other', name: 'Пятница', memberPublicIds: [] };
  let groups = [{ ...group, memberPublicIds: ['peer'] }, otherGroup];
  requests.get.mockImplementation(() => Promise.resolve({ data: { groups, members: [student] } }));
  requests.put.mockRejectedValueOnce(new Error('offline'));
  requests.put.mockImplementation((url: string, input: { name: string; memberPublicIds: string[] }) => {
    const updated = { publicId: url.split('/').at(-1) ?? '', ...input };
    groups = groups.map(current => current.publicId === updated.publicId ? updated : current);
    return Promise.resolve({ data: updated });
  });
  openGroups();
  const trigger = await screen.findByRole('button', { name: /Ирина.*Без группы/ });
  trigger.focus();
  fireEvent.click(trigger);
  const menu = screen.getByRole('menu', { name: 'Группы ученика Ирина' });
  const monday = within(menu).getByRole('menuitemcheckbox', { name: 'Понедельник' });
  const friday = within(menu).getByRole('menuitemcheckbox', { name: 'Пятница' });
  fireEvent.click(monday);
  expect((await within(menu).findByRole('alert')).textContent).toContain('Не удалось изменить группу');
  expect(monday.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(monday);
  await waitFor(() => expect(monday.getAttribute('aria-checked')).toBe('true'));
  await waitFor(() => expect(monday.getAttribute('aria-disabled')).toBe('false'));
  expect(requests.put).toHaveBeenLastCalledWith(`${path}/group`, {
    name: 'Понедельник', memberPublicIds: ['peer', student.userPublicId], color: undefined,
  });
  fireEvent.click(friday);
  await waitFor(() => expect(friday.getAttribute('aria-checked')).toBe('true'));
  await waitFor(() => expect(friday.getAttribute('aria-disabled')).toBe('false'));
  fireEvent.click(monday);
  await waitFor(() => expect(monday.getAttribute('aria-checked')).toBe('false'));
  await waitFor(() => expect(monday.getAttribute('aria-disabled')).toBe('false'));
  expect(friday.getAttribute('aria-checked')).toBe('true');
  expect(requests.put).toHaveBeenLastCalledWith(`${path}/group`, {
    name: 'Понедельник', memberPublicIds: ['peer'], color: undefined,
  });
  fireEvent.keyDown(monday, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  expect(document.activeElement).toBe(screen.getByRole('button', { name: /Ирина.*Пятница/ }));
});

it('preserves a concurrent color change when toggling membership', async () => {
  const initial = { ...group, color: 'sage' };
  requests.get.mockResolvedValue({ data: { groups: [initial], members: [student] } });
  requests.put.mockImplementation((_url: string, input: { color?: string; memberPublicIds: string[] }) =>
    Promise.resolve({ data: { ...initial, ...input, color: input.color ?? 'red' } }));
  openGroups();
  fireEvent.click(await screen.findByRole('button', { name: /Ирина.*Понедельник/ }));
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Понедельник' }));
  await screen.findByRole('button', { name: /Ирина.*Без группы/, hidden: true });
  expect(client.getQueryData(['managed-student-groups', 'school', 'teacher'])).toEqual({
    groups: [{ ...initial, memberPublicIds: [], color: 'red' }], members: [student],
  });
});

it('closes the group menu and focuses search when the active filter removes the student', async () => {
  const emptyGroup = { ...group, memberPublicIds: [] };
  requests.get.mockResolvedValue({ data: { groups: [emptyGroup], members: [student] } });
  requests.put.mockResolvedValue({ data: group });
  openGroups([WITHOUT_GROUP]);
  fireEvent.click(await screen.findByRole('button', { name: /Ирина.*Без группы/ }));
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Понедельник' }));
  await screen.findByText('Ученики не найдены.');
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Найти ученика' }));
});

it('reports an offline group read and editing failure without trapping focus in the menu', async () => {
  openGroups();
  const trigger = await screen.findByRole('button', { name: /Ирина.*Понедельник/ });
  requests.get.mockRejectedValue(new Error('offline'));
  onlineManager.setOnline(false);
  await act(async () => {
    await client.invalidateQueries({ queryKey: ['managed-student-groups', 'school'] });
  });
  expect(requests.get).toHaveBeenCalledTimes(2);
  trigger.focus();
  fireEvent.click(trigger);
  const menu = screen.getByRole('menu', { name: 'Группы ученика Ирина' });
  const monday = within(menu).getByRole('menuitemcheckbox', { name: 'Понедельник' });
  fireEvent.click(monday);
  expect((await within(menu).findByRole('alert')).textContent).toContain('Не удалось изменить группу');
  await waitFor(() => expect(monday.getAttribute('aria-disabled')).toBe('false'));
  expect(requests.get).toHaveBeenCalledTimes(3);
  expect(requests.put).not.toHaveBeenCalled();
  fireEvent.keyDown(monday, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  expect(document.activeElement).toBe(trigger);
});

it.each([
  { ...group, memberPublicIds: [] },
  { ...group, color: 'red' },
])('keeps unsaved input when a newer group would be overwritten (%j)', async updated => {
  openGroups();
  fireEvent.click(await screen.findByRole('button', { name: 'Изменить группу Понедельник' }));
  requests.get.mockResolvedValue({ data: { groups: [updated], members: [student] } });
  fireEvent.change(screen.getByLabelText('Название группы'), { target: { value: 'Среда' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

  expect(await screen.findByText('Группа изменилась. Закройте окно и откройте её снова.')).toBeTruthy();
  expect(screen.getByLabelText('Название группы')).toHaveProperty('value', 'Среда');
  expect(requests.put).not.toHaveBeenCalled();
});

it.each(['refresh', 'save'])('rejects stale edits when overlapping reads start with %s', async first => {
  openGroups();
  fireEvent.click(await screen.findByRole('button', { name: 'Изменить группу Понедельник' }));
  fireEvent.change(screen.getByLabelText('Название группы'), { target: { value: 'Среда' } });
  const old = { data: { groups: [group], members: [student] } };
  let finishFirstRead!: (value: typeof old) => void;
  requests.get.mockReturnValueOnce(new Promise<typeof old>(resolve => {
    finishFirstRead = resolve;
  })).mockResolvedValue({ data: { groups: [{ ...group, name: 'Пятница' }], members: [student] } });
  requests.put.mockResolvedValue({ data: { ...group, name: 'Среда' } });
  const save = () => act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  });
  if (first === 'save') {
    await save();
  }
  const refresh = client.refetchQueries({ queryKey: ['managed-student-groups', 'school', 'teacher'] });
  if (first === 'refresh') {
    await save();
  }
  await act(async () => {
    finishFirstRead(old);
    await refresh;
  });

  expect(requests.put).not.toHaveBeenCalled();
  expect(await screen.findByText('Группа изменилась. Закройте окно и откройте её снова.')).toBeTruthy();
  expect(screen.getByLabelText('Название группы')).toHaveProperty('value', 'Среда');
  expect(screen.getByRole('button', { name: 'Изменить группу Пятница', hidden: true })).toBeTruthy();
});

it('applies a pending save to the original school after switching schools', async () => {
  const otherDirectory = { groups: [], members: [] };
  requests.get.mockImplementation((url: string) => Promise.resolve({
    data: url === path ? { groups: [group], members: [student] } : otherDirectory,
  }));
  const saved = { ...group, publicId: 'new', name: 'Пятница' };
  let resolveSave!: (value: { data: typeof saved }) => void;
  const response = new Promise<{ data: typeof saved }>(resolve => {
    resolveSave = resolve;
  });
  requests.post.mockReturnValueOnce(response);
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result, rerender } = renderHook(({ school }) => useStudentGroups(school), {
    initialProps: { school: 'school' }, wrapper,
  });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  const pending = result.current.save({ kind: 'create', group: saved });
  await waitFor(() => expect(requests.post).toHaveBeenCalledOnce());
  rerender({ school: 'other' });
  await waitFor(() => expect(result.current.data).toEqual(otherDirectory));

  await act(async () => {
    resolveSave({ data: saved });
    await pending;
  });
  expect(result.current.data).toEqual(otherDirectory);
  expect(client.getQueryData(['managed-student-groups', 'school', 'teacher'])).toEqual({
    groups: [group, saved], members: [student],
  });
});

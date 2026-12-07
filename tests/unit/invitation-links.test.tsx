import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthRole } from '@/Assets/Types/commonTypes';
import { authEndpoints } from '@/Endpoints';
import type { SchoolInvite } from '@/Endpoints/invites/invites.contract.type';
import { invitesEndpoints } from '@/Endpoints/invites/invites.endpoints';
import { InviteTokenWidget } from '@/Services/Schools/SchoolOverview/Components/InviteTokenWidget';
import InviteList from '@/Services/Schools/StudentsPage/Components/InviteList';
import { getInviteUrl } from '@/Services/Schools/StudentsPage/Components/InviteWidget.utils';

vi.mock('@/Endpoints', () => ({ authEndpoints: { invite: vi.fn() } }));
vi.mock('@/Endpoints/invites/invites.endpoints', () => ({
  invitesEndpoints: { list: vi.fn(), rotate: vi.fn(), revoke: vi.fn() },
}));
vi.mock('@/Services/AppShell/hooks/useCurrentSchool', () => ({
  useCurrentSchool: () => ({ capabilities: { canManageSchool: true } }),
}));
vi.mock('@/Storage/useToastStore', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

const invite: SchoolInvite = {
  id: 7, role: AuthRole.STUDENT, maxUses: 5, usedCount: 0, uses: [], revokedAt: null,
  createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
};
const copyLabel = 'Скопировать новую ссылку';
const list = vi.mocked(invitesEndpoints.list);
const rotate = vi.mocked(invitesEndpoints.rotate);
const revoke = vi.mocked(invitesEndpoints.revoke);

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(finish => {
    resolve = finish;
  });
  return { promise, resolve };
}

function renderList() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = (schoolPublicId: string) => <QueryClientProvider client={client}>
    <InviteList schoolPublicId={schoolPublicId} />
  </QueryClientProvider>;
  const { rerender } = render(view('first'));
  return { client, switchSchool: (school: string) => rerender(view(school)) };
}

async function confirm(action: 'rotate' | 'revoke', id = invite.id) {
  const row = await screen.findByTestId(`invite-${id}`);
  const edit = within(row).getByTestId('invite-edit');
  await waitFor(() => expect(edit.getAttribute('aria-disabled')).not.toBe('true'));
  if (edit.getAttribute('aria-expanded') === 'false') {
    fireEvent.click(edit);
  }
  const button = within(row).getByTestId(`invite-${action}`);
  await waitFor(() => expect(button).toHaveProperty('disabled', false));
  fireEvent.click(button);
  fireEvent.click(screen.getByTestId('invite-action-confirm'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

function expectHidden(token: string) {
  expect(screen.queryByText(getInviteUrl(token))).toBeNull();
  expect(screen.queryByText(copyLabel)).toBeNull();
}

beforeEach(() => {
  vi.resetAllMocks();
  list.mockResolvedValue([invite]);
  rotate.mockResolvedValue({ inviteToken: 'replacement' });
  revoke.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('drops the matching URL and copy action even if the revocation refresh fails and retries with stale data', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  list.mockResolvedValue([invite, { ...invite, id: 8 }]);
  renderList();
  await confirm('rotate');
  await confirm('revoke', 8);
  fireEvent.click(await screen.findByText(copyLabel));
  expect(writeText).toHaveBeenCalledWith(getInviteUrl('replacement'));

  const pending = deferred<void>();
  revoke.mockReturnValueOnce(pending.promise);
  list.mockRejectedValueOnce(new Error('offline'));
  await confirm('revoke');
  expect(revoke).toHaveBeenLastCalledWith('first', invite.id);
  expectHidden('replacement');
  pending.resolve();
  fireEvent.click(await screen.findByText('Повторить'));
  await waitFor(() => expect(screen.queryByText('Повторить')).toBeNull());
  expectHidden('replacement');
});

it('replaces the old URL and hides the new one if the list later reports revocation', async () => {
  const { client } = renderList();
  await confirm('rotate');
  expect(await screen.findByText(getInviteUrl('replacement'))).toBeTruthy();
  const pending = deferred<{ inviteToken: string }>();
  rotate.mockReturnValueOnce(pending.promise);
  await confirm('rotate');
  expectHidden('replacement');
  pending.resolve({ inviteToken: 'latest' });
  expect(await screen.findByText(getInviteUrl('latest'))).toBeTruthy();
  list.mockResolvedValue([{ ...invite, revokedAt: new Date().toISOString() }]);
  await client.invalidateQueries();
  expect(await screen.findByText('Удалена')).toBeTruthy();
  expectHidden('latest');
});

it('isolates late rotations and completed links between schools with the same invitation ID', async () => {
  const pending = deferred<{ inviteToken: string }>();
  rotate.mockReturnValueOnce(pending.promise);
  const { client, switchSchool } = renderList();
  await confirm('rotate');
  switchSchool('second');
  await confirm('rotate');
  expect(rotate).toHaveBeenLastCalledWith('second', invite.id);
  pending.resolve({ inviteToken: 'late' });
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(await screen.findByText(getInviteUrl('replacement'))).toBeTruthy();
  switchSchool('first');
  await screen.findByTestId('invite-7');
  expectHidden('replacement');
  expect(screen.queryByText(getInviteUrl('late'))).toBeNull();
});

it('orders revocation after an in-flight rotation even when the list remounts', async () => {
  const pending = deferred<{ inviteToken: string }>();
  rotate.mockReturnValueOnce(pending.promise);
  const { client, switchSchool } = renderList();
  await confirm('rotate');
  switchSchool('second');
  switchSchool('first');
  await confirm('revoke');
  expect(revoke).not.toHaveBeenCalled();
  pending.resolve({ inviteToken: 'late' });
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(revoke).toHaveBeenCalledWith('first', invite.id);
  expectHidden('late');
});

it('does not reoffer the original link or QR code when reopening the creation dialog', async () => {
  vi.mocked(authEndpoints.invite).mockResolvedValue({ inviteToken: 'original' });
  render(<QueryClientProvider client={new QueryClient()}>
    <InviteTokenWidget schoolPublicId="first" />
  </QueryClientProvider>);
  fireEvent.click(screen.getByTestId('invite-open'));
  fireEvent.click(screen.getByTestId('invite-create'));
  expect(await screen.findByText(getInviteUrl('original'))).toBeTruthy();
  expect(screen.getByTestId('invite-qr')).toBeTruthy();
  fireEvent.click(screen.getByTestId('invite-close'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.click(screen.getByTestId('invite-open'));
  expect(screen.queryByText(getInviteUrl('original'))).toBeNull();
  expect(screen.queryByTestId('invite-qr')).toBeNull();
  expect(screen.queryByTestId('invite-copy')).toBeNull();
});

it('keeps creation disabled across a reopen until refresh completes and shows only a new submission', async () => {
  const pending = deferred<SchoolInvite[]>();
  list.mockResolvedValueOnce([invite]).mockReturnValueOnce(pending.promise);
  vi.mocked(authEndpoints.invite)
    .mockResolvedValueOnce({ inviteToken: 'late' })
    .mockResolvedValueOnce({ inviteToken: 'new' });
  render(<QueryClientProvider client={new QueryClient()}>
    <InviteTokenWidget schoolPublicId="first" />
    <InviteList schoolPublicId="first" />
  </QueryClientProvider>);
  await screen.findByTestId('invite-7');
  fireEvent.click(screen.getByTestId('invite-open'));
  fireEvent.click(screen.getByTestId('invite-create'));
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.click(screen.getByTestId('invite-open'));
  const submit = screen.getByTestId('invite-create');
  expect(submit).toHaveProperty('disabled', true);
  const form = submit.closest('form');
  if (!form) {
    throw new Error('Invitation form is missing');
  }
  fireEvent.submit(form);
  pending.resolve([invite]);
  await waitFor(() => expect(submit).toHaveProperty('disabled', false));
  expect(authEndpoints.invite).toHaveBeenCalledOnce();
  expect(screen.queryByText(getInviteUrl('late'))).toBeNull();
  expect(screen.queryByTestId('invite-qr')).toBeNull();
  fireEvent.click(submit);
  expect(await screen.findByText(getInviteUrl('new'))).toBeTruthy();
});

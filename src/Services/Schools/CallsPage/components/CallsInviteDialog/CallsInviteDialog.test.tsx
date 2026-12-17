import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useBroadcastCallInvite } from '../../hooks/useBroadcastCallInvite/useBroadcastCallInvite';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CallsInviteDialog from './CallsInviteDialog';

const anna = { userPublicId: 'a', displayName: 'Анна' };
const boris = { userPublicId: 'b', displayName: 'Борис' };
const clara = { userPublicId: 'c', displayName: 'Клара' };

afterEach(cleanup);

it('starts each invitation empty and reconciles selections across roster changes', async () => {
  const props = { open: true, isPending: false, onClose: vi.fn(), onInvite: vi.fn().mockResolvedValue(['b']), recipients: [anna, boris] };
  const { rerender } = render(<CallsInviteDialog {...props} />);
  const submit = () => screen.getByTestId<HTMLButtonElement>('call-invite-submit');
  const checkbox = (id: string) => within(screen.getByTestId(id)).getByRole<HTMLInputElement>('checkbox');
  expect(submit().disabled).toBe(true);
  fireEvent.click(screen.getByText('Анна'));
  fireEvent.click(screen.getByTestId('call-invite-cancel'));
  expect(props.onClose).toHaveBeenCalledOnce();
  rerender(<CallsInviteDialog {...props} open={false} />);
  rerender(<CallsInviteDialog {...props} />);
  expect(submit().disabled).toBe(true);
  expect(checkbox('call-recipient-a').checked).toBe(false);
  fireEvent.click(screen.getByText('Все участники'));
  expect(checkbox('call-recipients-all').checked).toBe(true);
  rerender(<CallsInviteDialog {...props} recipients={[boris, clara]} />);
  expect(checkbox('call-recipients-all').checked).toBe(false);
  expect(checkbox('call-recipient-b').checked).toBe(true);
  expect(checkbox('call-recipient-c').checked).toBe(false);
  rerender(<CallsInviteDialog {...props} />);
  expect(checkbox('call-recipient-a').checked).toBe(false);
  await act(async () => {
    fireEvent.click(submit());
  });
  expect(props.onInvite).toHaveBeenCalledWith(['b']);
});

const mocks = vi.hoisted(() => ({ send: vi.fn(), stop: vi.fn(), notify: vi.fn() }));

vi.mock('@/Services/Chat/hooks/useDirectChatContacts', () => ({ useDirectChatContacts: () => ({ members: [anna, boris] }) }));
vi.mock('@/Storage/globalNotificationStore', () => ({ useGlobalNotificationStore: () => mocks.notify }));
vi.mock('@/Endpoints/SchoolLinks/schoolLinks', () => ({ createSchoolLink: async () => ({ id: 'opaque' }) }));
vi.mock('@microsoft/signalr', () => ({
  HubConnectionBuilder: class {
    withUrl() {
      return this;
    }
    withAutomaticReconnect() {
      return this;
    }
    build() {
      return { start: vi.fn(), invoke: mocks.send, stop: mocks.stop };
    }
  },
}));

function Invitation() {
  const { recipients, broadcastInvite, isPending } = useBroadcastCallInvite('school');
  return <CallsInviteDialog open isPending={isPending} recipients={recipients} onClose={vi.fn()}
    onInvite={recipientUserPublicIds => broadcastInvite({ room: 'room', title: 'Урок', recipientUserPublicIds })} />;
}

it('keeps failed recipients selected, prevents resending confirmed invitations and reports only full success', async () => {
  let reject!: () => void;
  mocks.send.mockResolvedValueOnce(undefined).mockReturnValueOnce(new Promise((_, fail) => {
    reject = () => fail(new Error('offline'));
  })).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
  mocks.stop.mockRejectedValueOnce(new Error('cleanup')).mockResolvedValue(undefined);
  render(<QueryClientProvider client={new QueryClient()}><Invitation /></QueryClientProvider>);
  fireEvent.click(screen.getByText('Все участники'));
  const submit = screen.getByTestId<HTMLButtonElement>('call-invite-submit');
  fireEvent.click(submit);
  fireEvent.click(submit);
  await screen.findByText('Отправляем…');
  expect(submit.disabled).toBe(true);
  expect(screen.getByTestId<HTMLButtonElement>('call-invite-cancel').disabled).toBe(true);
  reject();
  await screen.findByRole('alert');
  const sent = within(screen.getByTestId('call-recipient-a'));
  const failed = within(screen.getByTestId('call-recipient-b'));
  expect(sent.getByText('Отправлено')).toBeTruthy();
  expect(failed.getByText('Отправка не подтверждена')).toBeTruthy();
  expect(sent.getByRole<HTMLInputElement>('checkbox').checked).toBe(false);
  expect(failed.getByRole<HTMLInputElement>('checkbox').checked).toBe(true);
  expect(mocks.notify).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Все участники'));
  expect(submit.disabled).toBe(true);
  fireEvent.click(screen.getByText('Все участники'));
  fireEvent.click(screen.getByText('Повторить отправку'));
  await waitFor(() => expect(mocks.send).toHaveBeenCalledTimes(3));
  await screen.findByRole('alert');
  expect(mocks.notify).not.toHaveBeenCalled();
  fireEvent.click(submit);
  await waitFor(() => expect(mocks.notify).toHaveBeenCalledOnce());
  expect(mocks.send.mock.calls.map(args => args[2])).toEqual(['a', 'b', 'b', 'b']);
  expect(mocks.stop).toHaveBeenCalledTimes(4);
});

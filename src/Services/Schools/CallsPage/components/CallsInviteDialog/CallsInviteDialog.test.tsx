import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CallsInviteDialog from './CallsInviteDialog';

const anna = { userPublicId: 'a', displayName: 'Анна' };
const boris = { userPublicId: 'b', displayName: 'Борис' };
const clara = { userPublicId: 'c', displayName: 'Клара' };

afterEach(cleanup);

it('starts each invitation empty and reconciles selections across roster changes', () => {
  const props = { open: true, isPending: false, onClose: vi.fn(), onInvite: vi.fn(), recipients: [anna, boris] };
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
  fireEvent.click(submit());
  expect(props.onInvite).toHaveBeenCalledWith(['b']);
});

import { createElement, type ComponentProps } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthRole } from '@/Assets/Types/commonTypes';
import type { SchoolInvite } from '@/Endpoints/invites/invites.contract.type';
import { InviteTokenWidget } from '@/Services/Schools/SchoolOverview/Components/InviteTokenWidget';
import InviteListItem from '@/Services/Schools/StudentsPage/Components/InviteListItem';
import { getInviteRole, getInviteStatus, getInviteUrl, toLocalDateTime } from '@/Services/Schools/StudentsPage/Components/InviteWidget.utils';
import { useCopyInvite } from '@/Services/Schools/StudentsPage/hooks/useCopyInvite';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const createInvite = vi.hoisted(() => vi.fn());
vi.mock('@/Endpoints', () => ({ authEndpoints: { invite: createInvite } }));
vi.mock('@/Services/AppShell/hooks/useCurrentSchool', () => ({ useCurrentSchool: () => ({ capabilities: { canManageSchool: true } }) }));
vi.mock('@/Storage/useToastStore', () => ({ useToast: () => toast }));
const now = new Date(2026, 10, 14, 12).getTime();
const invite: SchoolInvite = {
  id: 7, role: AuthRole.STUDENT, maxUses: 5, usedCount: 2, createdAt: new Date(now).toISOString(),
  expiresAt: new Date(now + 3_600_000).toISOString(), revokedAt: null,
  uses: [{ userPublicId: 'student', userName: 'Вступивший ученик', joinedAt: new Date(now).toISOString() }],
};
const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

function openCreationForm() {
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: 0 } } });
  render(createElement(QueryClientProvider, { client }, createElement(InviteTokenWidget, { schoolPublicId: 'school' })));
  fireEvent.click(screen.getByRole('button', { name: 'Пригласить' }));
}

function chooseRole(name: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Роль' }));
  fireEvent.click(screen.getByRole('option', { name }));
}

function expectNoResult() {
  expect(screen.queryByText('Приглашение готово')).toBeNull();
  expect(screen.queryByText(/\/onboarding\?invite=/)).toBeNull();
  expect(screen.queryByTestId('invite-qr')).toBeNull();
  expect(screen.queryByTestId('invite-copy')).toBeNull();
}

function inviteTable(props: ComponentProps<typeof InviteListItem>) {
  return createElement('table', null, createElement(InviteListItem, props));
}

function submitInvite() {
  const form = document.querySelector('form');
  if (!form) {
    throw new Error('Invitation form is missing');
  }
  fireEvent.submit(form);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(Date, 'now').mockReturnValue(now);
});

afterEach(() => {
  cleanup();
  if (clipboardDescriptor) {
    Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
  } else {
    Reflect.deleteProperty(navigator, 'clipboard');
  }
});

describe('Invitation lifecycle controls', () => {
  it('removes the teacher invitation on a role change and copies only the new student link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    createInvite.mockResolvedValueOnce({ inviteToken: 'teacher' }).mockResolvedValueOnce({ inviteToken: 'student' });
    openCreationForm();
    chooseRole('Преподаватель');
    submitInvite();
    expect(await screen.findByText(getInviteUrl('teacher'))).toBeTruthy();
    expect(createInvite).toHaveBeenCalledWith(expect.objectContaining({ role: AuthRole.TEACHER }));
    expect(screen.getByTestId('invite-qr')).toBeTruthy();
    chooseRole('Ученик');
    expectNoResult();
    expect(createInvite).toHaveBeenCalledOnce();
    submitInvite();
    expect(await screen.findByText(getInviteUrl('student'))).toBeTruthy();
    expect(createInvite).toHaveBeenLastCalledWith(expect.objectContaining({ role: AuthRole.STUDENT }));
    fireEvent.click(screen.getByTestId('invite-copy'));
    expect(writeText).toHaveBeenCalledWith(getInviteUrl('student'));
  });

  it.each([/^Лимит использований/, /^Срок, часов/])('clears the generated invitation when editing %s', async label => {
    createInvite.mockResolvedValueOnce({ inviteToken: 'previous' });
    openCreationForm();
    submitInvite();
    expect(await screen.findByText(getInviteUrl('previous'))).toBeTruthy();
    fireEvent.change(screen.getByLabelText(label), { target: { value: '3' } });
    expectNoResult();
  });

  it('locks settings during a replacement request and leaves no stale result on failure', async () => {
    let reject!: (error: Error) => void;
    createInvite.mockResolvedValueOnce({ inviteToken: 'first' }).mockReturnValueOnce(new Promise((_, fail) => {
      reject = fail;
    }));
    openCreationForm();
    submitInvite();
    expect(await screen.findByText(getInviteUrl('first'))).toBeTruthy();
    submitInvite();
    expect(await screen.findByText('Создаём приглашение…')).toHaveProperty('disabled', true);
    expect(screen.getByRole('combobox')).toHaveProperty('ariaDisabled', 'true');
    expect(screen.getByLabelText(/^Лимит использований/)).toHaveProperty('disabled', true);
    const expiry = screen.getByLabelText(/^Срок, часов/);
    expect(expiry).toHaveProperty('disabled', true);
    fireEvent.change(expiry, { target: { value: '3' } });
    expect(expiry).toHaveProperty('value', '24');
    expectNoResult();
    submitInvite();
    reject(new Error('offline'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(createInvite).toHaveBeenCalledTimes(2);
    expectNoResult();
    fireEvent.change(expiry, { target: { value: '3' } });
    expect(expiry).toHaveProperty('value', '3');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps revocation, expiration and exhausted usage distinct at their boundaries', () => {
    expect(getInviteStatus(invite)).toBe('Активна');
    expect(getInviteStatus({ ...invite, usedCount: invite.maxUses })).toBe('Лимит исчерпан');
    expect(getInviteStatus({ ...invite, expiresAt: new Date(now).toISOString() })).toBe('Истекла');
    expect(getInviteStatus({ ...invite, revokedAt: new Date(now).toISOString(), expiresAt: new Date(now - 1).toISOString() })).toBe('Удалена');
    expect(getInviteRole(AuthRole.TEACHER)).toBe('Преподаватель');
    expect(getInviteRole(AuthRole.OWNER)).toBe('Владелец');
    expect(getInviteRole(AuthRole.STUDENT)).toBe('Ученик');
    expect(getInviteUrl('a+/&b')).toBe(`${window.location.origin}/onboarding?invite=a%2B%2F%26b`);
  });

  it('keeps invalid edits, resets canceled edits, and closes after a successful save', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(inviteTable({ invite, pending: false, onSave, onDelete: vi.fn(), onRotate: vi.fn() }));
    expect(screen.queryByRole('spinbutton', { name: /^Лимит использований/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Вступившие: 1' }));
    expect(screen.queryByRole('spinbutton', { name: /^Лимит использований/ })).toBeNull();
    fireEvent.click(screen.getByTestId('invite-edit'));
    fireEvent.change(screen.getByLabelText(/^Лимит использований/), { target: { value: '1' } });
    submitInvite();
    expect(onSave).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledOnce();
    expect(screen.getByLabelText(/^Лимит использований/)).toHaveProperty('value', '1');
    fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
    expect(screen.queryByRole('spinbutton', { name: /^Лимит использований/ })).toBeNull();
    expect(screen.getByText('Вступивший ученик')).toBeTruthy();
    fireEvent.click(screen.getByTestId('invite-edit'));
    expect(screen.getByLabelText(/^Лимит использований/)).toHaveProperty('value', '5');
    const expiry = new Date(now + 7_200_000).toISOString();
    fireEvent.change(screen.getByLabelText(/^Лимит использований/), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/^Действует до/), { target: { value: toLocalDateTime(expiry) } });
    submitInvite();
    expect(onSave).toHaveBeenCalledWith({ maxUses: 3, expiresAt: expiry });
    await waitFor(() => expect(screen.queryByRole('spinbutton', { name: /^Лимит использований/ })).toBeNull());
    expect(screen.getByText('Вступивший ученик')).toBeTruthy();
    expect(screen.getByText('История доступна для новых вступлений.')).toBeTruthy();
  });

  it('distinguishes missing join history from an unused invitation', () => {
    render(inviteTable({ invite: { ...invite, uses: [] }, pending: false, onSave: vi.fn(), onDelete: vi.fn(), onRotate: vi.fn() }));
    fireEvent.click(screen.getByRole('button', { name: 'Вступившие: 0' }));
    expect(screen.getByText('История доступна для новых вступлений.')).toBeTruthy();
    expect(screen.queryByText('Пока никто не вступил')).toBeNull();
  });

  it('requires confirmation for rotation and revocation and allows canceling either', async () => {
    const onDelete = vi.fn();
    const onRotate = vi.fn();
    render(inviteTable({ invite, pending: false, onSave: vi.fn().mockResolvedValue(undefined), onDelete, onRotate }));
    fireEvent.click(screen.getByTestId('invite-edit'));
    fireEvent.click(screen.getByTestId('invite-revoke'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByTestId('invite-action-cancel'));
    expect(onDelete).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByTestId('invite-rotate'));
    fireEvent.click(screen.getByTestId('invite-action-confirm'));
    expect(onRotate).toHaveBeenCalledOnce();
    expect(onDelete).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByTestId('invite-revoke'));
    fireEvent.click(screen.getByTestId('invite-action-confirm'));
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it('disables pending writes and removes editors from revoked invitations', () => {
    const props = { invite, pending: false, onSave: vi.fn().mockResolvedValue(undefined), onDelete: vi.fn(), onRotate: vi.fn() };
    const view = render(inviteTable(props));
    fireEvent.click(screen.getByTestId('invite-edit'));
    view.rerender(inviteTable({ ...props, pending: true }));
    expect(screen.getByTestId('invite-save').getAttribute('aria-disabled')).toBe('true');
    submitInvite();
    expect(props.onSave).not.toHaveBeenCalled();
    expect(screen.getByTestId('invite-revoke')).toHaveProperty('disabled', true);
    view.rerender(inviteTable({ ...props, invite: { ...invite, revokedAt: new Date(now).toISOString(), uses: [], usedCount: 0 } }));
    expect(screen.queryByTestId('invite-edit')).toBeNull();
    expect(screen.queryByTestId('invite-save')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Вступившие: 0' }));
    expect(screen.getByText('Пока никто не вступил')).toBeTruthy();
  });

  it('reports clipboard failure without claiming that the invitation was copied', async () => {
    const writeText = vi.fn().mockRejectedValueOnce(new Error('permission denied')).mockResolvedValueOnce(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const { result } = renderHook(() => useCopyInvite());
    await act(async () => {
      await result.current('token');
    });
    expect(toast.error).toHaveBeenCalledWith('Не удалось скопировать ссылку');
    expect(toast.success).not.toHaveBeenCalled();
    await act(async () => {
      await result.current('token');
    });
    expect(writeText).toHaveBeenLastCalledWith(getInviteUrl('token'));
    expect(toast.success).toHaveBeenCalledWith('Ссылка скопирована');
  });
});

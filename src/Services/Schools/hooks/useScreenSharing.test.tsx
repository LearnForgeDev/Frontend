import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { meetEndpoints } from '@/Endpoints/meet';
import type { JitsiPermissions, ScreenShareResponse } from '@/Endpoints/meet';
import { useScreenSharing } from './useScreenSharing';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), account: 'student' }));
vi.mock('@/Endpoints/factory/factory', () => ({
  createQueryFnWithRefresh: () => api,
  createApiClient: () => ({}),
}));
vi.mock('@/Storage/useGlobalContext/useGlobalContext', () => ({ useGlobalContext: () => api.account }));

const room = { schoolPublicId: 'school', room: 'lesson & lab' };
const participant = { ...room, participantUserPublicId: 'student' };
const student: JitsiPermissions = {
  moderator: false, canCreateRoom: false, canManageRoom: false, canMuteParticipants: false,
  canDisableParticipantVideo: false, canKickParticipants: false, canApproveScreenSharing: false,
  canShareScreen: false, canRequestScreenShare: true,
};
const teacher = { ...student, moderator: true, canApproveScreenSharing: true, canShareScreen: true, canRequestScreenShare: false };

function state(status: ScreenShareResponse['status']) {
  return {
    ...participant, requestedAt: '2026-12-15T17:00:00Z', status, canShareScreen: status === 'Approved',
    canRequestScreenShare: status === 'None' || status === 'Rejected',
  };
}

function renderSharing(permissions = student) {
  const client = new QueryClient();
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(({ schoolPublicId, room }) => useScreenSharing(schoolPublicId, room, permissions, permissions.moderator ? 'host-session' : null, 'physical-room'), {
    initialProps: room, wrapper,
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'], shouldAdvanceTime: true });
  api.account = 'student';
  api.get.mockReset();
  api.post.mockReset().mockResolvedValue({ data: {} });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('requests once, follows pending approvals and permits another request after rejection', async () => {
  api.get.mockResolvedValueOnce({ data: state('None') }).mockResolvedValue({ data: state('Pending') });
  const { result } = renderSharing();
  await waitFor(() => expect(result.current.canRequest).toBe(true));
  expect(api.get).toHaveBeenCalledWith('/api/ApiMeet/screen-share/status', expect.objectContaining({ params: { ...participant, conferenceId: 'physical-room' } }));
  act(() => {
    result.current.approve('student');
    result.current.request();
    result.current.request();
  });
  await waitFor(() => expect(result.current.status).toBe('pending'));
  expect(api.post).toHaveBeenCalledOnce();
  expect(api.post).toHaveBeenCalledWith('/api/ApiMeet/screen-share/request', { ...room, conferenceId: 'physical-room' });
  expect(result.current.canRequest).toBe(false);
  expect(result.current.canShare).toBe(false);

  api.get.mockResolvedValueOnce({ data: state('Rejected') });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  await waitFor(() => expect(result.current.status).toBe('rejected'));
  expect(result.current.canRequest).toBe(true);
  api.get.mockResolvedValue({ data: state('Approved') });
  act(() => result.current.request());
  await waitFor(() => expect(result.current.canShare).toBe(true));
  expect(result.current.status).toBe('approved');
  expect(result.current.canRequest).toBe(false);
});

it('shows only pending requests and refreshes decisions without duplicate writes', async () => {
  api.account = 'teacher';
  const other = { ...state('Pending'), participantUserPublicId: 'other' };
  api.get.mockResolvedValueOnce({ data: [state('Pending'), other, state('Approved')] })
    .mockResolvedValueOnce({ data: [other] })
    .mockResolvedValue({ data: [] });
  const { result } = renderSharing(teacher);
  await waitFor(() => expect(result.current.requests).toHaveLength(2));
  expect(api.get).toHaveBeenCalledWith('/api/ApiMeet/screen-share/requests', expect.objectContaining({ params: { ...room, conferenceId: 'physical-room' } }));
  expect(result.current.canShare).toBe(true);
  act(() => {
    result.current.request();
    result.current.reject('missing');
    result.current.approve('student');
    result.current.reject('student');
  });
  await waitFor(() => expect(result.current.requests).toEqual([other]));
  expect(api.post).toHaveBeenCalledOnce();
  expect(api.post).toHaveBeenCalledWith('/api/ApiMeet/screen-share/approve', { ...participant, presenceId: 'host-session', requestedAt: '2026-12-15T17:00:00Z' });
  act(() => result.current.reject('other'));
  await waitFor(() => expect(result.current.requests).toEqual([]));
  expect(api.post).toHaveBeenCalledWith('/api/ApiMeet/screen-share/reject', { ...room, participantUserPublicId: 'other', presenceId: 'host-session', requestedAt: '2026-12-15T17:00:00Z' });
});

it('does not trust an approval for another account and retries only reads after a write error', async () => {
  api.get.mockResolvedValueOnce({ data: { ...state('Approved'), participantUserPublicId: 'other' } })
    .mockResolvedValue({ data: state('None') });
  api.post.mockRejectedValueOnce(new Error('offline'));
  const { result } = renderSharing();
  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(result.current.canShare).toBe(false);
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.canRequest).toBe(true));
  act(() => result.current.request());
  await waitFor(() => expect(result.current.error).toBeTruthy());
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.error).toBeNull());
  expect(api.post).toHaveBeenCalledOnce();
});

it('aborts obsolete reads and clears approval when the account or room changes', async () => {
  api.get.mockResolvedValueOnce({ data: state('Approved') }).mockImplementation(() => new Promise(() => {}));
  const { result, rerender, unmount } = renderSharing();
  await waitFor(() => expect(result.current.canShare).toBe(true));
  api.account = 'replacement';
  rerender(room);
  expect(result.current.canShare).toBe(false);
  expect(result.current.isLoading).toBe(true);
  const oldSignal = api.get.mock.calls[1][1].signal;
  rerender({ ...room, room: 'other' });
  expect(oldSignal.aborted).toBe(true);
  unmount();
  expect(api.get.mock.calls[2][1].signal.aborted).toBe(true);
});

it('posts presence and end to the room service and never caches tokens', async () => {
  const end = { ...room, presenceId: 'session' };
  const presence = { ...end, present: true };
  api.post.mockResolvedValueOnce({ data: { token: 'first' } }).mockResolvedValueOnce({ data: { token: 'second' } });
  const tokens = await Promise.all([meetEndpoints.getMeetToken(room), meetEndpoints.getMeetToken(room)]);
  expect(tokens.map(token => token.token)).toEqual(['first', 'second']);
  await meetEndpoints.setPresence(presence);
  await meetEndpoints.endRoom(end);
  expect(api.post.mock.calls).toEqual([
    ['/api/ApiMeet/token', room], ['/api/ApiMeet/token', room],
    ['/api/ApiMeet/rooms/presence', presence], ['/api/ApiMeet/rooms/end', end],
  ]);
});

it('reads the state of the exact media conference and rejects an unknown state', async () => {
  api.get.mockResolvedValueOnce({ data: { status: 'replaced' } }).mockResolvedValueOnce({ data: { status: 'unsupported' } });
  const signal = new AbortController().signal;
  expect(await meetEndpoints.getRoomStatus(room.schoolPublicId, room.room, 'first', signal)).toBe('replaced');
  expect(api.get).toHaveBeenCalledWith('/api/ApiMeet/rooms/status', { params: { ...room, conferenceId: 'first' }, signal });
  await expect(meetEndpoints.getRoomStatus(room.schoolPublicId, room.room, 'second')).rejects.toThrow('Invalid meeting status');
});

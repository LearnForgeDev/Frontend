import { createElement } from 'react';
import type { PropsWithChildren } from 'react';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { JitsiApi, JitsiMeetExternalAPIOptions, JitsiEvents } from '@/Services/Schools/CallsPage/CallsPage.type';
import { useCallSession } from '@/Services/Schools/CallsPage/hooks/useCallSession';
import { CALL_CONNECTION_ERROR, CALL_FULLSCREEN_ERROR } from '@/Services/Schools/CallsPage/hooks/useCallSession.const';

const mocks = vi.hoisted(() => ({
  token: vi.fn(), presence: vi.fn(), load: vi.fn(), toast: vi.fn(), invite: vi.fn(), policy: vi.fn(), status: vi.fn(), end: vi.fn(),
  config: { meetServerUrl: '', giphySdkKey: '' },
}));
vi.mock('@/Endpoints', () => ({ meetEndpoints: {
  getMeetToken: mocks.token, setPresence: mocks.presence, getRoomStatus: mocks.status, endRoom: mocks.end,
} }));
vi.mock('@/Services/Settings/hooks/useCallSettings', () => ({ useCallSettings: mocks.policy }));
vi.mock('@/config', () => ({ default: mocks.config }));
vi.mock('@/Services/Schools/CallsPage/utils/loadJitsiScript', () => ({ loadJitsiScript: mocks.load }));
vi.mock('@/Services/Schools/CallsPage/hooks/useBroadcastCallInvite/useBroadcastCallInvite', () => ({
  useBroadcastCallInvite: () => ({ broadcastInvite: mocks.invite }),
}));
vi.mock('@/Storage/useToastStore', () => ({
  ToastSeverity: { ERROR: 'error' },
  useToastStore: (selector: (state: { addToast: typeof mocks.toast }) => unknown) => selector({ addToast: mocks.toast }),
}));

const api = {
  dispose: vi.fn(), executeCommand: vi.fn(),
  addEventListener: vi.fn(),
} satisfies JitsiApi;
const constructor = vi.fn<(domain: string, options: JitsiMeetExternalAPIOptions) => JitsiApi>(function () {
  return api;
});
const clients = new Set<QueryClient>();
let fullscreenElement: Element | null = null;
const exitFullscreen = vi.fn();
const fullscreenDescriptor = Object.getOwnPropertyDescriptor(document, 'fullscreenElement');
const exitDescriptor = Object.getOwnPropertyDescriptor(document, 'exitFullscreen');

function emit<K extends keyof JitsiEvents>(name: K, payload: JitsiEvents[K]) {
  const registration = api.addEventListener.mock.calls.find(([event]) => event === name);
  if (!registration) {
    throw new Error(`Listener not registered: ${name}`);
  }
  registration[1](payload);
}

function renderCall(room = 'room-one', school = 'school') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.add(client);
  const wrapper = ({ children }: PropsWithChildren) => createElement(QueryClientProvider, { client },
    createElement(MemoryRouter, { initialEntries: [`/app/calls?room=${room}&title=Lesson`] }, children));
  const hook = renderHook(({ schoolId }) => ({ ...useCallSession(schoolId), location: useLocation() }), { wrapper, initialProps: { schoolId: school } });
  hook.result.current.containerRef.current = document.createElement('div');
  hook.result.current.pageRef.current = document.createElement('div');
  return hook;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.config.meetServerUrl = '';
  mocks.config.giphySdkKey = '';
  mocks.policy.mockReturnValue({ isSuccess: false });
  mocks.status.mockResolvedValue('live');
  mocks.token.mockResolvedValue({
    roomUrl: 'https://conference.invalid/media-session?jwt=meeting-token',
    permissions: { moderator: true, canShareScreen: true, canManageRoom: true }, presenceId: 'host-session',
  });
  mocks.presence.mockResolvedValue(undefined);
  mocks.load.mockResolvedValue(undefined);
  constructor.mockImplementation(function (_domain: string, options: JitsiMeetExternalAPIOptions) {
    options.parentNode.append(document.createElement('iframe'));
    return api;
  });
  vi.stubGlobal('JitsiMeetExternalAPI', constructor);
  fullscreenElement = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement });
  exitFullscreen.mockImplementation(() => {
    fullscreenElement = null;
    document.dispatchEvent(new Event('fullscreenchange'));
    return Promise.resolve();
  });
  Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exitFullscreen });
});

afterEach(() => {
  cleanup();
  for (const client of clients) {
    client.clear();
  }
  clients.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (fullscreenDescriptor) {
    Object.defineProperty(document, 'fullscreenElement', fullscreenDescriptor);
  } else {
    Reflect.deleteProperty(document, 'fullscreenElement');
  }
  if (exitDescriptor) {
    Object.defineProperty(document, 'exitFullscreen', exitDescriptor);
  } else {
    Reflect.deleteProperty(document, 'exitFullscreen');
  }
});

describe('Meeting authorization, recovery and client disposal', () => {
  it('creates the authorized room, sends selected invitations and disposes listeners on leave', async () => {
    const hook = renderCall();
    await waitFor(() => expect(constructor).toHaveBeenCalledOnce());
    expect(mocks.token).toHaveBeenCalledWith({ schoolPublicId: 'school', room: 'room-one' });
    expect(constructor).toHaveBeenCalledWith('conference.invalid', expect.objectContaining({ roomName: 'media-session', jwt: 'meeting-token', lang: 'ru' }));
    expect(mocks.presence).not.toHaveBeenCalled();
    expect(hook.result.current.conference).toBeUndefined();
    await act(async () => emit('videoConferenceJoined', { id: 'host' }));
    expect(mocks.presence).toHaveBeenCalledWith({ schoolPublicId: 'school', room: 'room-one', presenceId: 'host-session', present: true });
    expect(hook.result.current.conference?.api).toBe(api);
    expect(constructor.mock.calls[0][1].configOverwrite).toEqual({
      buttonsWithNotifyClick: ['end-meeting'], hideConferenceSubject: true, disableInviteFunctions: true,
      startWithAudioMuted: false, startWithVideoMuted: false, giphy: { enabled: false },
    });
    expect(mocks.status).not.toHaveBeenCalled();
    act(() => hook.result.current.openInvite());
    expect(hook.result.current.isInviteDialogOpen).toBe(true);
    mocks.invite.mockResolvedValueOnce(['other']).mockRejectedValueOnce(new Error('link')).mockResolvedValueOnce(['student']);
    await act(async () => {
      expect(await hook.result.current.sendInvite(['student', 'other'])).toEqual(['other']);
    });
    expect(hook.result.current.isInviteDialogOpen).toBe(true);
    await act(async () => {
      expect(await hook.result.current.sendInvite(['student'])).toEqual([]);
    });
    expect(hook.result.current.isInviteDialogOpen).toBe(true);
    await act(async () => {
      expect(await hook.result.current.sendInvite(['student'])).toEqual(['student']);
    });
    expect(mocks.invite).toHaveBeenCalledWith({ room: 'room-one', title: 'Lesson', recipientUserPublicIds: ['student'] });
    expect(hook.result.current.isInviteDialogOpen).toBe(false);
    const container = hook.result.current.containerRef.current;
    act(() => emit('videoConferenceLeft', {}));
    expect(hook.result.current.location.pathname).toBe('/app/today');
    expect(api.dispose).toHaveBeenCalledOnce();
    expect(container?.childNodes.length).toBe(0);
    expect(mocks.presence).toHaveBeenLastCalledWith({ schoolPublicId: 'school', room: 'room-one', presenceId: 'host-session', present: false });
    act(() => emit('videoConferenceJoined', { id: 'stale' }));
    expect(mocks.presence).toHaveBeenCalledTimes(2);
    expect(hook.result.current.isInviteDialogOpen).toBe(false);
  });

  it('does not request access for an empty room and closes only its call query parameters', () => {
    const { result } = renderCall('');
    act(() => result.current.openInvite());
    void result.current.sendInvite(['student']);
    expect(mocks.token).not.toHaveBeenCalled();
    expect(mocks.invite).not.toHaveBeenCalled();
    act(() => result.current.closeInvite());
    act(() => result.current.close());
    expect(result.current.location.search).toBe('');
    expect(result.current.location.pathname).toBe('/app/calls');
  });

  it('retries failed authorization and rejects a response without a room name', async () => {
    mocks.token.mockResolvedValueOnce({ roomUrl: 'https://conference.invalid/' });
    const { result } = renderCall();
    await waitFor(() => expect(result.current.callError).toBe(CALL_CONNECTION_ERROR));
    expect(constructor).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(CALL_CONNECTION_ERROR, 'error');
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.isPrepared).toBe(true));
    expect(constructor).toHaveBeenCalledOnce();
  });

  it('cleans up a partially initialized client and recovers after setup failure', async () => {
    api.addEventListener.mockImplementationOnce(() => {
      throw new Error('client failed');
    });
    const { result } = renderCall();
    await waitFor(() => expect(result.current.callError).toBe(CALL_CONNECTION_ERROR));
    expect(api.dispose).toHaveBeenCalledOnce();
    expect(result.current.containerRef.current?.childNodes.length).toBe(0);
    act(() => result.current.retry());
    await waitFor(() => expect(constructor).toHaveBeenCalledTimes(2));
    expect(result.current.isPrepared).toBe(true);
  });

  it('disposes the previous school session and prevents stale authorization from mounting a client', async () => {
    const hook = renderCall();
    await waitFor(() => expect(constructor).toHaveBeenCalledOnce());
    hook.rerender({ schoolId: 'other-school' });
    await waitFor(() => expect(mocks.token).toHaveBeenCalledWith({ schoolPublicId: 'other-school', room: 'room-one' }));
    expect(api.dispose).toHaveBeenCalledOnce();
    await waitFor(() => expect(constructor).toHaveBeenCalledTimes(2));
    hook.unmount();
    expect(api.dispose).toHaveBeenCalledTimes(2);
    let resolveToken: (value: { roomUrl: string }) => void = () => undefined;
    mocks.token.mockImplementationOnce(() => new Promise(resolve => {
      resolveToken = resolve;
    }));
    const pending = renderCall('late-room');
    pending.unmount();
    await act(async () => {
      resolveToken({ roomUrl: 'https://conference.invalid/late-room' });
      await Promise.resolve();
    });
    expect(constructor).toHaveBeenCalledTimes(2);
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it('tracks fullscreen changes and reports a rejected fullscreen operation without losing the meeting', async () => {
    const { result } = renderCall();
    await waitFor(() => expect(constructor).toHaveBeenCalledOnce());
    const page = result.current.pageRef.current;
    Object.defineProperty(page, 'requestFullscreen', { configurable: true, value: vi.fn(() => {
      fullscreenElement = page;
      document.dispatchEvent(new Event('fullscreenchange'));
      return Promise.resolve();
    }) });
    await act(async () => {
      await result.current.toggleFullscreen();
    });
    expect(result.current.isFullscreen).toBe(true);
    await act(async () => {
      await result.current.toggleFullscreen();
    });
    expect(result.current.isFullscreen).toBe(false);
    exitFullscreen.mockRejectedValueOnce(new Error('denied'));
    fullscreenElement = page;
    await act(async () => {
      await result.current.toggleFullscreen();
    });
    expect(mocks.toast).toHaveBeenCalledWith(CALL_FULLSCREEN_ERROR, 'error');
    expect(result.current.isPrepared).toBe(true);
    act(() => emit('videoConferenceLeft', {}));
    await waitFor(() => expect(result.current.location.pathname).toBe('/app/today'));
  });

  it('keeps students outside the media client until a teacher is present and joins muted', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'], shouldAdvanceTime: true });
    mocks.token.mockRejectedValueOnce({ isAxiosError: true, response: { status: 409, data: { code: 'teacher_not_present' } } })
      .mockResolvedValueOnce({ roomUrl: 'https://conference.invalid/room?jwt=student-token', permissions: { moderator: false }, presenceId: null });
    const { result } = renderCall();
    await waitFor(() => expect(result.current.waiting).toBe(true));
    expect(mocks.load).not.toHaveBeenCalled();
    expect(mocks.toast).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    await waitFor(() => expect(constructor).toHaveBeenCalledOnce());
    expect(constructor.mock.calls[0][1].jwt).toBe('student-token');
    expect(constructor.mock.calls[0][1].configOverwrite).toEqual({
      buttonsWithNotifyClick: ['end-meeting'], hideConferenceSubject: true, disableInviteFunctions: true,
      startWithAudioMuted: true, startWithVideoMuted: true, giphy: { enabled: false },
    });
    await act(async () => emit('videoConferenceJoined', { id: 'student' }));
    expect(result.current.waiting).toBe(false);
    expect(mocks.presence).not.toHaveBeenCalled();
    expect(mocks.status).toHaveBeenCalledWith('school', 'room-one', 'room', expect.any(AbortSignal));
    act(() => emit('toolbarButtonClicked', { key: 'end-meeting' }));
    expect(mocks.end).not.toHaveBeenCalled();
    act(() => emit('errorOccurred', { isFatal: true }));
    expect(api.dispose).toHaveBeenCalledOnce();
    expect(result.current.conference).toBeUndefined();
  });

  it('uses the native reactions menu and updates GIPHY without reconnecting', async () => {
    mocks.config.giphySdkKey = 'public-key';
    const hook = renderCall();
    await waitFor(() => expect(constructor).toHaveBeenCalledOnce());
    expect(api.executeCommand).not.toHaveBeenCalled();
    await act(async () => emit('videoConferenceJoined', { id: 'teacher' }));
    expect(mocks.policy).toHaveBeenCalledWith('school', true);
    expect(api.executeCommand).toHaveBeenLastCalledWith('overwriteConfig', { giphy: { enabled: false } });
    mocks.policy.mockReturnValue({ isSuccess: true, data: { allowGifs: true } });
    hook.rerender({ schoolId: 'school' });
    expect(api.executeCommand).toHaveBeenLastCalledWith('overwriteConfig', {
      giphy: { enabled: true, sdkKey: 'public-key', rating: 'g', displayMode: 'all' },
    });
    mocks.policy.mockReturnValue({ isSuccess: true, data: { allowGifs: false } });
    hook.rerender({ schoolId: 'school' });
    expect(api.executeCommand).toHaveBeenLastCalledWith('overwriteConfig', { giphy: { enabled: false } });
    expect(constructor).toHaveBeenCalledOnce();
  });

  it('keeps the picker unavailable when the public SDK key is missing', async () => {
    mocks.policy.mockReturnValue({ isSuccess: true, data: { allowGifs: true } });
    renderCall();
    await waitFor(() => expect(constructor).toHaveBeenCalledOnce());
    await act(async () => emit('videoConferenceJoined', { id: 'teacher' }));
    expect(api.executeCommand).toHaveBeenCalledWith('overwriteConfig', { giphy: { enabled: false } });
  });

  it('ends through the Jitsi moderator menu only after the backend confirms closure', async () => {
    const target = { room: 'room-one', schoolPublicId: 'school', presenceId: 'host-session' };
    mocks.end.mockResolvedValueOnce({ ...target, room: 'wrong', isActive: false }).mockResolvedValueOnce({ ...target, isActive: false });
    renderCall();
    await waitFor(() => expect(constructor).toHaveBeenCalledOnce());
    await act(async () => emit('videoConferenceJoined', { id: 'teacher' }));
    act(() => emit('toolbarButtonClicked', { key: 'hangup' }));
    expect(mocks.end).not.toHaveBeenCalled();
    await act(async () => emit('toolbarButtonClicked', { key: 'end-meeting' }));
    expect(mocks.end).toHaveBeenCalledWith(target);
    expect(mocks.toast).toHaveBeenCalledWith('Не удалось завершить звонок. Попробуйте ещё раз.', 'error');
    expect(api.executeCommand).not.toHaveBeenCalledWith('endConference');
    await act(async () => {
      emit('toolbarButtonClicked', { key: 'end-meeting' });
      emit('toolbarButtonClicked', { key: 'end-meeting' });
    });
    expect(mocks.end).toHaveBeenCalledTimes(2);
    expect(api.executeCommand).toHaveBeenLastCalledWith('endConference');
  });

  it.each(['waiting', 'replaced', 'ended'])('leaves a stale student conference when the server reports %s', async status => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'], shouldAdvanceTime: true });
    const student = { permissions: { moderator: false }, presenceId: null };
    mocks.token.mockResolvedValueOnce({ ...student, roomUrl: 'https://meeting.invalid/first?jwt=student' });
    if (status === 'waiting') {
      mocks.token.mockRejectedValueOnce({ isAxiosError: true, response: { status: 409, data: { code: 'teacher_not_present' } } });
    } else {
      mocks.token.mockResolvedValueOnce({ ...student, roomUrl: 'https://meeting.invalid/next?jwt=again' });
    }
    mocks.status.mockResolvedValueOnce('live').mockResolvedValueOnce(status);
    const { result } = renderCall();
    await waitFor(() => expect(constructor).toHaveBeenCalledOnce());
    await act(async () => emit('videoConferenceJoined', { id: 'student' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    await waitFor(() => expect(api.dispose).toHaveBeenCalledOnce());
    if (status === 'waiting') {
      await waitFor(() => expect(result.current.waiting).toBe(true));
      expect(constructor).toHaveBeenCalledOnce();
    } else if (status === 'replaced') {
      await waitFor(() => expect(constructor).toHaveBeenCalledTimes(2));
      expect(constructor.mock.calls[1][1].roomName).toBe('next');
    } else {
      expect(result.current.location.pathname).toBe('/app/today');
      expect(mocks.token).toHaveBeenCalledOnce();
    }
  });

  it('renews only a joined teacher and stops after expiry or cleanup', async () => {
    const { result, unmount } = renderCall();
    await waitFor(() => expect(constructor).toHaveBeenCalledOnce());
    vi.useFakeTimers();
    mocks.presence.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce({ isAxiosError: true, response: { status: 409 } });
    await act(async () => emit('videoConferenceJoined', { id: 'teacher' }));
    expect(result.current.presence?.expired).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(result.current.presence).toBeUndefined();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
    });
    expect(result.current.presence?.expired).toBe(true);
    expect(mocks.presence).toHaveBeenCalledTimes(3);
    unmount();
    expect(mocks.presence).toHaveBeenLastCalledWith(expect.objectContaining({ present: false }));
  });

  it('does not poll permission errors or ordinary conflicts as a waiting student', async () => {
    mocks.token.mockRejectedValueOnce({ isAxiosError: true, response: { status: 409, data: { code: 'different' } } });
    const { result } = renderCall();
    await waitFor(() => expect(result.current.callError).toBe(CALL_CONNECTION_ERROR));
    expect(result.current.waiting).toBe(false);
    expect(mocks.load).not.toHaveBeenCalled();
  });
});

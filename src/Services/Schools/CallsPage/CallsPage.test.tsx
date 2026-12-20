import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import NextRouterBridge from '@/Router/NextRouterBridge';
import WorkspaceFrame from '@/Services/AppShell/components/WorkspaceFrame/WorkspaceFrame';
import CallsPage from './CallsPage';
import type { JitsiMeetExternalAPIOptions } from './CallsPage.type';

const mocks = vi.hoisted(() => ({
  router: vi.fn(), token: vi.fn(), load: vi.fn(), presence: vi.fn(), requests: vi.fn(), approve: vi.fn(),
  request: vi.fn(), sharing: vi.fn(), status: vi.fn(), account: 'teacher',
}));
vi.mock('next/router', () => ({ useRouter: mocks.router }));
vi.mock('@/Endpoints/SchoolLinks/schoolLinks', () => ({
  createSchoolLink: async () => ({ id: 'link', schoolPublicId: 'school', target: 'call/math' }),
}));
vi.mock('@/Endpoints', () => ({ meetEndpoints: { getMeetToken: mocks.token, setPresence: mocks.presence, getRoomStatus: mocks.status } }));
vi.mock('@/Endpoints/meet', () => ({ meetEndpoints: {
  getScreenShareRequests: mocks.requests, approveScreenShare: mocks.approve,
  requestScreenShare: mocks.request, getScreenShareStatus: mocks.sharing,
} }));
vi.mock('@/Services/Settings/hooks/useCallSettings', () => ({ useCallSettings: () => ({ isSuccess: false }) }));
vi.mock('@/Services/Schools/hooks/useSchoolId', () => ({ useSchoolId: () => 'school' }));
vi.mock('@/Storage/useGlobalContext/useGlobalContext', () => ({ useGlobalContext: () => mocks.account }));
vi.mock('./utils/loadJitsiScript', () => ({ loadJitsiScript: mocks.load }));
vi.mock('./hooks/useBroadcastCallInvite/useBroadcastCallInvite', () => ({
  useBroadcastCallInvite: () => ({ recipients: [{ userPublicId: 'student', displayName: 'Аня' }], isDisabled: false, isPending: false }),
}));

function visit() {
  render(<QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={['/app/calls?room=math&title=Алгебра&share=link']}>
      <WorkspaceFrame><CallsPage /></WorkspaceFrame>
    </MemoryRouter>
  </QueryClientProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.account = 'teacher';
  mocks.presence.mockResolvedValue(undefined);
  mocks.requests.mockResolvedValue([]);
  mocks.status.mockResolvedValue('live');
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('cancels waiting without creating an iframe or leaking meeting actions', async () => {
  mocks.token.mockRejectedValue({ isAxiosError: true, response: { status: 409, data: { code: 'teacher_not_present' } } });
  visit();
  expect(await screen.findByText('Ждём преподавателя')).toBeTruthy();
  expect(mocks.load).not.toHaveBeenCalled();
  expect(screen.queryByTestId('call-invite-open')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Прекратить ожидание' }));
  expect(screen.getByText('Звонок не выбран')).toBeTruthy();
});

it('keeps one Jitsi client when the joined call gets its share URL and leaves through the current router', async () => {
  const events = new Map<string, (event: object) => void>();
  const dispose = vi.fn();
  const jitsi = vi.fn(function () {
    return { addEventListener: events.set.bind(events), dispose, executeCommand: vi.fn() };
  });
  vi.stubGlobal('JitsiMeetExternalAPI', jitsi);
  mocks.token.mockResolvedValue({
    roomUrl: 'https://meeting.invalid/physical-room?jwt=test', permissions: { moderator: true }, presenceId: 'session',
  });
  const path = '/app/calls?room=math';
  const router = { asPath: path, replace: vi.fn(), push: vi.fn(), events: { on: vi.fn(), off: vi.fn() } };
  mocks.router.mockReturnValue(router);
  const client = new QueryClient();
  const page = () => <QueryClientProvider client={client}>
    <NextRouterBridge initialPath={path}><CallsPage /></NextRouterBridge>
  </QueryClientProvider>;
  const view = render(page());
  await waitFor(() => expect(events.has('videoConferenceJoined')).toBe(true));
  await act(async () => events.get('videoConferenceJoined')?.({ id: 'teacher' }));
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`${path}&share=link`, undefined, expect.anything()));

  const push = vi.fn();
  mocks.router.mockReturnValue({ ...router, asPath: `${path}&share=link`, push });
  await act(async () => view.rerender(page()));
  expect(jitsi).toHaveBeenCalledOnce();
  expect(dispose).not.toHaveBeenCalled();
  act(() => events.get('videoConferenceLeft')?.({}));
  expect(push).toHaveBeenCalledWith('/app/today', undefined, expect.anything());
});

const pending = {
  schoolPublicId: 'school', room: 'math', participantUserPublicId: 'student', status: 'Pending', requestedAt: '2026-12-15T17:00:00Z',
  canShareScreen: false, canRequestScreenShare: false,
};

it('opens controls after the real join event and waits for confirmed presence before loading requests', async () => {
  const events = new Map<string, (event: object) => void>();
  const dispose = vi.fn();
  let confirm: () => void = () => undefined;
  const gate = new Promise<void>(resolve => {
    confirm = resolve;
  });
  mocks.presence.mockReturnValueOnce(gate);
  mocks.requests.mockResolvedValueOnce([pending]);
  mocks.token.mockResolvedValue({
    roomUrl: 'https://meeting.invalid/physical-room?jwt=test', permissions: { moderator: true, canApproveScreenSharing: true }, presenceId: 'session',
  });
  vi.stubGlobal('JitsiMeetExternalAPI', vi.fn(function (_domain: string, options: JitsiMeetExternalAPIOptions) {
    options.parentNode.append(document.createElement('iframe'));
    return {
      addEventListener: events.set.bind(events), dispose,
      executeCommand: vi.fn(),
    };
  }));
  visit();
  await waitFor(() => expect(events.has('videoConferenceJoined')).toBe(true));
  expect(screen.queryByTestId('call-fullscreen')).toBeNull();
  expect(mocks.presence).not.toHaveBeenCalled();
  await act(async () => events.get('videoConferenceJoined')?.({ id: 'moderator' }));
  expect(screen.getByTestId('call-fullscreen')).toBeTruthy();
  expect(mocks.requests).not.toHaveBeenCalled();
  await act(async () => confirm());
  await waitFor(() => expect(mocks.requests).toHaveBeenCalledWith('school', 'math', 'physical-room', expect.any(AbortSignal)));
  expect(await screen.findByText('Аня просит разрешить показ экрана.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Разрешить' }));
  await waitFor(() => expect(mocks.approve).toHaveBeenCalledWith({
    schoolPublicId: 'school', room: 'math', participantUserPublicId: 'student', requestedAt: pending.requestedAt, presenceId: 'session',
  }));
  fireEvent.click(screen.getByTestId('call-invite-open'));
  expect(await screen.findByRole('dialog')).toBeTruthy();
  act(() => events.get('errorOccurred')?.({ isFatal: true }));
  expect(screen.getByText('Не удалось войти в звонок')).toBeTruthy();
  expect(dispose).toHaveBeenCalledOnce();
  expect(mocks.presence).toHaveBeenLastCalledWith(expect.objectContaining({ present: false }));
});

it('reconnects with the approved student token and leaves the toolbar to Jitsi', async () => {
  const events = new Map<string, (event: object) => void>();
  mocks.account = 'student';
  const clients: JitsiMeetExternalAPIOptions[] = [];
  const dispose = vi.fn();
  const executeCommand = vi.fn();
  mocks.token.mockResolvedValueOnce({
    roomUrl: 'https://meeting.invalid/physical-room?jwt=student', presenceId: null,
    permissions: { moderator: false, canRequestScreenShare: true, canShareScreen: false },
  }).mockResolvedValueOnce({
    roomUrl: 'https://meeting.invalid/physical-room?jwt=approved', presenceId: null,
    permissions: { moderator: false, canRequestScreenShare: false, canShareScreen: true },
  });
  mocks.sharing.mockResolvedValueOnce({ ...pending, status: 'None', canRequestScreenShare: true })
    .mockResolvedValue({ ...pending, status: 'Approved', canShareScreen: true });
  vi.stubGlobal('JitsiMeetExternalAPI', vi.fn(function (_domain: string, options: JitsiMeetExternalAPIOptions) {
    clients.push(options);
    return { addEventListener: events.set.bind(events), dispose, executeCommand };
  }));
  visit();
  await waitFor(() => expect(events.has('videoConferenceJoined')).toBe(true));
  await act(async () => events.get('videoConferenceJoined')?.({ id: 'student' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Запросить показ экрана' }));
  const reconnect = await screen.findByRole('button', { name: 'Переподключиться' });
  expect(mocks.sharing).toHaveBeenCalledWith('school', 'math', 'physical-room', 'student', expect.any(AbortSignal));
  expect(mocks.request).toHaveBeenCalledOnce();
  expect(mocks.request).toHaveBeenCalledWith({ schoolPublicId: 'school', room: 'math', conferenceId: 'physical-room' });
  expect(clients.map(client => client.jwt)).toEqual(['student']);
  expect(clients[0].configOverwrite).not.toHaveProperty('toolbarButtons');
  fireEvent.click(reconnect);
  await waitFor(() => expect(clients.map(client => client.jwt)).toEqual(['student', 'approved']));
  expect(mocks.token).toHaveBeenCalledTimes(2);
  expect(dispose).toHaveBeenCalledOnce();
  expect(clients[1].configOverwrite).toEqual(clients[0].configOverwrite);
  await act(async () => events.get('videoConferenceJoined')?.({ id: 'student' }));
  expect(screen.queryByRole('button', { name: 'Переподключиться' })).toBeNull();
  expect(executeCommand).not.toHaveBeenCalledWith('toggleShareScreen');
});

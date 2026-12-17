import { createElement } from 'react';
import type { PropsWithChildren } from 'react';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSchoolRequestPolling } from '@/Services/AdminPanel/hooks/useSchoolRequestPolling';
import { useJoinSchool as useAdminJoin } from '@/Services/AdminPanel/SchoolsPage/hooks/useJoinSchool';
import { useJoinSchool } from '@/Services/Onboarding/hooks/useJoinSchool';
import { useRequestSchool } from '@/Services/Onboarding/hooks/useRequestSchool';
import { useAcceptInvite } from '@/Services/Onboarding/hooks/useAcceptInvite';
import { isSchoolRequestUnavailable } from '@/Services/Onboarding/utils/schoolRequestError.utils';
import { readSchoolRequestPointer } from '@/Services/Onboarding/utils/schoolRequestStorage.utils';
import { USER_STORAGE_KEY } from '@/Storage/UserContext/UserContext.const';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import OnboardingPage from '@/Services/Onboarding/OnboardingPage';
import { AxiosError, AxiosHeaders } from 'axios';

const mocks = vi.hoisted(() => ({ previewInvite: vi.fn(), joinSchool: vi.fn(), requestSchool: vi.fn(), getSchoolRequestStatus: vi.fn(), getMySchools: vi.fn(), setUser: vi.fn(), user: vi.fn(), error: vi.fn() }));
vi.mock('@/Endpoints/auth/auth.endpoints', () => ({ authEndpoints: mocks }));
vi.mock('@/Endpoints/schools/schools.endpoints', () => ({ schoolsEndpoints: mocks }));
vi.mock('@/Services/Auth/hooks/useUser', () => ({ useUser: () => mocks.user() }));
vi.mock('@/Storage/useToastStore', () => ({ useToast: () => ({ error: mocks.error }) }));
vi.mock('@/Services/Onboarding/components/OnboardingFrame/OnboardingFrame', () => ({
  default: ({ children }: PropsWithChildren) => children,
}));

const identity = {
  userPublicId: 'user', userName: 'Пользователь', refreshToken: 'refresh', userRoles: [], exp: 0,
  jwtToken: `header.${btoa(JSON.stringify({ exp: 4_000_000_000 }))}.signature`,
};
const oldSchool = { schoolPublicId: 'old', schoolName: 'Старая школа', roles: [] };
const joinedSchool = { schoolPublicId: 'new', schoolName: 'Новая школа', roles: [] };
const clients = new Set<QueryClient>();

function context(path = '/onboarding') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  clients.add(client);
  const wrapper = ({ children }: PropsWithChildren) => createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [path] }, children));
  return { client, wrapper };
}

function InvitationForm({ token }: { token: string }) {
  const action = useAcceptInvite(token, 'new');
  return createElement('form', { onSubmit: action.submit }, createElement('button', { type: 'submit' }, 'Вступить'));
}

function InvitationRoute() {
  const { pathname } = useLocation();
  return createElement('div', null,
    createElement('output', { 'data-testid': 'current-path' }, pathname),
    pathname === '/onboarding' ? createElement(OnboardingPage) : null,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockReturnValue({ user: identity, setUser: mocks.setUser });
  mocks.joinSchool.mockResolvedValue(identity);
  mocks.getMySchools.mockResolvedValue([oldSchool, joinedSchool]);
  useGlobalContext.getState().auth.setUser(identity);
});

afterEach(() => {
  cleanup();
  for (const client of clients) {
    client.clear();
  }
  clients.clear();
  vi.useRealTimers();
  useGlobalContext.getState().auth.logout();
  localStorage.clear();
});

describe('Joining and requesting schools', () => {
  it('installs a confirmed identity and refreshes membership in the previewed school', async () => {
    const setup = context();
    const invalidate = vi.spyOn(setup.client, 'invalidateQueries');
    const { result } = renderHook(() => useJoinSchool(), setup);
    await act(async () => {
      await expect(result.current.mutateAsync({ inviteToken: 'invite', schoolPublicId: 'new' })).resolves.toEqual({ school: joinedSchool });
    });
    expect(mocks.joinSchool).toHaveBeenCalledWith({ inviteToken: 'invite' });
    expect(mocks.setUser).toHaveBeenCalledWith(expect.objectContaining({ userPublicId: 'user' }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['my-schools'] });
  });

  it.each(['logout', 'replace', 'foreign identity'])('ignores a stale invitation after %s', async mode => {
    const setup = context();
    const invalidate = vi.spyOn(setup.client, 'invalidateQueries');
    const { result } = renderHook(() => useJoinSchool(), setup);
    const other = { ...identity, userPublicId: 'other' };
    mocks.joinSchool.mockImplementationOnce(async () => {
      if (mode === 'logout') {
        useGlobalContext.getState().auth.logout();
      } else if (mode === 'replace') {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(other));
      } else {
        return other;
      }
      return identity;
    });
    await act(async () => {
      await expect(result.current.mutateAsync({ inviteToken: 'invite', schoolPublicId: 'new' })).rejects.toThrow();
    });
    expect(mocks.setUser).not.toHaveBeenCalled();
    expect(mocks.getMySchools).not.toHaveBeenCalled();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('never selects a school after a switch during membership refresh', async () => {
    const setup = context();
    const invalidate = vi.spyOn(setup.client, 'invalidateQueries');
    mocks.getMySchools.mockImplementationOnce(async () => {
      useGlobalContext.getState().auth.setUser({ ...identity, userPublicId: 'other' });
      return [joinedSchool];
    });
    render(createElement(InvitationForm, { token: 'invite' }), setup);
    fireEvent.click(screen.getByRole('button', { name: 'Вступить' }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledOnce());
    expect(invalidate).not.toHaveBeenCalled();
    expect(useGlobalContext.getState().auth.user?.activeSchoolPublicId).toBeUndefined();
  });

  it('retains the authenticated result when membership refresh fails and sends the user to school selection', async () => {
    mocks.getMySchools.mockRejectedValue(new Error('offline'));
    mocks.previewInvite.mockResolvedValue({ schoolPublicId: 'new', schoolName: 'Новая школа' });
    const setup = context('/onboarding?invite=selected');
    render(createElement(InvitationRoute), setup);
    fireEvent.click(await screen.findByRole('button', { name: 'Вступить в школу' }));
    await waitFor(() => expect(screen.getByTestId('current-path').textContent).toBe('/app/schools'));
    expect(mocks.setUser).toHaveBeenCalledOnce();
  });

  it('does not install malformed join credentials or guess among existing schools', async () => {
    mocks.joinSchool.mockResolvedValueOnce({ jwtToken: 'invalid' });
    const { result } = renderHook(() => ({ mutation: useJoinSchool(), location: useLocation() }), context());
    await act(async () => {
      await expect(result.current.mutation.mutateAsync({ inviteToken: 'invite', schoolPublicId: 'new' })).rejects.toThrow('Не удалось обновить сессию');
    });
    expect(mocks.setUser).not.toHaveBeenCalled();
    expect(mocks.getMySchools).not.toHaveBeenCalled();
    await act(async () => {
      await expect(result.current.mutation.mutateAsync({ inviteToken: 'invite', schoolPublicId: 'missing' })).resolves.toEqual({ school: null });
    });
  });

  it('preserves the legacy join hook identity update and query invalidation', async () => {
    const setup = context();
    const invalidate = vi.spyOn(setup.client, 'invalidateQueries');
    useGlobalContext.getState().auth.setUser({ ...identity, userPublicId: 'previous-user' });
    const { result } = renderHook(() => useAdminJoin(), setup);
    await act(async () => {
      await result.current.mutateAsync('invite');
    });
    expect(mocks.setUser).toHaveBeenCalledWith(identity);
    expect(useGlobalContext.getState().auth.user?.userPublicId).toBe('user');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['my-schools'] });
  });

  it('stores the request public ID and original membership baseline before opening the waiting page', async () => {
    mocks.requestSchool.mockResolvedValueOnce({ requestPublicId: 'request' });
    const { result } = renderHook(() => ({ mutation: useRequestSchool(), location: useLocation() }), context());
    await act(async () => {
      await result.current.mutation.mutateAsync('Моя школа');
    });
    expect(readSchoolRequestPointer('user')).toEqual({ userPublicId: 'user', requestPublicId: 'request', schoolName: 'Моя школа', knownSchoolPublicIds: ['old', 'new'] });
    expect(result.current.location.pathname).toBe('/onboarding/waiting/request');
    mocks.requestSchool.mockResolvedValueOnce({});
    await act(async () => {
      await expect(result.current.mutation.mutateAsync('Другая школа')).rejects.toThrow('School request public id is missing');
    });
    expect(readSchoolRequestPointer('user')?.requestPublicId).toBe('request');
  });

  it('keeps a late request recoverable only for its owner and leaves the new account in place', async () => {
    const { result } = renderHook(() => ({ mutation: useRequestSchool(), location: useLocation() }), context());
    mocks.requestSchool.mockImplementationOnce(async () => {
      useGlobalContext.getState().auth.setUser({ ...identity, userPublicId: 'other' });
      return { requestPublicId: 'late' };
    });
    await act(async () => {
      await result.current.mutation.mutateAsync('Моя школа');
    });
    expect(readSchoolRequestPointer('user')).toMatchObject({ userPublicId: 'user', requestPublicId: 'late' });
    expect(readSchoolRequestPointer('other')).toBeNull();
    expect(result.current.location.pathname).toBe('/onboarding');
  });

  it('stops school creation if the session changed before or during membership loading', async () => {
    const { result } = renderHook(() => useRequestSchool(), context());
    mocks.getMySchools.mockImplementationOnce(async () => {
      useGlobalContext.getState().auth.logout();
      return [];
    });
    await act(async () => {
      await expect(result.current.mutateAsync('Школа')).rejects.toThrow('Сессия изменилась');
      await expect(result.current.mutateAsync('Школа')).rejects.toThrow('Сессия изменилась');
    });
    expect(mocks.getMySchools).toHaveBeenCalledOnce();
    expect(mocks.requestSchool).not.toHaveBeenCalled();
  });

  it('blocks empty invitation submission and presents a failed invitation as recoverable', async () => {
    const setup = context();
    const view = render(createElement(InvitationForm, { token: '' }), { wrapper: setup.wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Вступить' }));
    expect(mocks.joinSchool).not.toHaveBeenCalled();
    mocks.joinSchool.mockRejectedValueOnce(new Error('expired'));
    view.rerender(createElement(InvitationForm, { token: 'expired' }));
    fireEvent.click(screen.getByRole('button', { name: 'Вступить' }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Не удалось вступить. Ссылка могла истечь или исчерпать лимит.'));
    expect(screen.getByRole('button', { name: 'Вступить' })).toBeTruthy();
  });

  it.each([['students', 'учеников'], ['moderators', 'учителей']])('identifies a full %s quota without replacing the session', async (quota, role) => {
    mocks.previewInvite.mockResolvedValue({ schoolPublicId: 'new', schoolName: 'Новая школа' });
    const data = { code: 'school_quota_exceeded', quota };
    mocks.joinSchool.mockRejectedValueOnce({ isAxiosError: true, response: { status: 409, data } });
    render(createElement(InvitationRoute), context('/onboarding?invite=selected'));
    fireEvent.click(await screen.findByRole('button', { name: 'Вступить в школу' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(role);
    expect(alert.textContent).toContain('увеличить лимит');
    expect(mocks.error).toHaveBeenCalledWith(alert.textContent);
    expect(mocks.setUser).not.toHaveBeenCalled();
    expect(screen.getByTestId('current-path').textContent).toBe('/onboarding');
  });

  it('validates the pasted link and shows the school before submitting the invitation', async () => {
    mocks.previewInvite.mockResolvedValue({ schoolPublicId: 'new', schoolName: 'Школа из приглашения' });
    render(createElement(InvitationRoute), context());
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }));
    expect(screen.getByText('Вставьте полную ссылку-приглашение в LearnForge.')).toBeTruthy();
    expect(mocks.previewInvite).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Ссылка-приглашение'), {
      target: { value: 'https://learnforge.qzz.io/onboarding?invite=selected' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }));
    expect(await screen.findByRole('heading', { name: 'Школа из приглашения' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Создать школу' })).toBeNull();
    expect(mocks.previewInvite).toHaveBeenCalledWith({ inviteToken: 'selected' });
    expect(mocks.joinSchool).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Вступить в школу' }));
    await waitFor(() => expect(screen.getByTestId('current-path').textContent).toBe('/app/today'));
    expect(useGlobalContext.getState().auth.user?.activeSchoolPublicId).toBe('new');
    expect(mocks.joinSchool).toHaveBeenCalledWith({ inviteToken: 'selected' });
  });

  it('updates membership without navigating after leaving a pending confirmation', async () => {
    let resolveJoin!: (value: typeof identity) => void;
    const response = new Promise<typeof identity>(resolve => {
      resolveJoin = resolve;
    });
    mocks.joinSchool.mockReturnValueOnce(response);
    mocks.previewInvite.mockResolvedValue({ schoolPublicId: 'new', schoolName: 'Новая школа' });
    const setup = context('/onboarding?invite=selected');
    const invalidate = vi.spyOn(setup.client, 'invalidateQueries');
    render(createElement(InvitationRoute), setup);
    fireEvent.click(await screen.findByRole('button', { name: 'Вступить в школу' }));
    await waitFor(() => expect(mocks.joinSchool).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('link', { name: 'Назад к подключению' }));

    await act(async () => resolveJoin(identity));
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['my-schools'] }));
    expect(screen.getByTestId('current-path').textContent).toBe('/onboarding');
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeTruthy();
  });

  it('retries a failed preview and keeps an unavailable invitation from joining', async () => {
    mocks.previewInvite.mockRejectedValueOnce(new Error('offline'));
    mocks.previewInvite.mockRejectedValueOnce(new AxiosError('unavailable', undefined, undefined, undefined, {
      data: null, status: 404, statusText: 'Not Found', headers: {}, config: { headers: new AxiosHeaders() },
    }));
    render(createElement(OnboardingPage), context('/onboarding?invite=unavailable'));
    expect(await screen.findByText('Не удалось проверить приглашение.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(await screen.findByText(/Приглашение недействительно/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Вступить в школу' })).toBeNull();
    expect(mocks.joinSchool).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('link', { name: 'Назад к подключению' }));
    expect(await screen.findByRole('button', { name: 'Продолжить' })).toBeTruthy();
  });

  it.each([401, 403, 404])('classifies HTTP %i as an unavailable request without hiding transport errors', status => {
    const error = Object.assign(new AxiosError('unavailable'), { status });
    expect(isSchoolRequestUnavailable(error)).toBe(true);
    expect(isSchoolRequestUnavailable(new Error('offline'))).toBe(false);
    expect(isSchoolRequestUnavailable(Object.assign(new AxiosError('offline'), { status: 503 }))).toBe(false);
  });
});

describe('Legacy provisioning poll lifecycle', () => {
  it('clears a completed pointer, refreshes school data and stops its interval', async () => {
    vi.useFakeTimers();
    mocks.getSchoolRequestStatus.mockResolvedValue({ status: 'Completed' });
    const setup = context();
    const invalidate = vi.spyOn(setup.client, 'invalidateQueries');
    const { result, unmount } = renderHook(() => useSchoolRequestPolling(), setup);
    act(() => result.current.startPolling('request', 'Школа'));
    expect(result.current.hasActiveRequest).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(result.current.activeRequest).toBeNull();
    expect(localStorage.getItem('activeSchoolRequest')).toBeNull();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['my-schools'] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(mocks.getSchoolRequestStatus).toHaveBeenCalledOnce();
    unmount();
  });

  it('keeps a pending pointer through transport failure and releases timers on unmount', async () => {
    vi.useFakeTimers();
    localStorage.setItem('activeSchoolRequest', JSON.stringify({ publicId: 'request', schoolName: 'Школа', status: 'Accepted' }));
    mocks.getSchoolRequestStatus.mockRejectedValue(new Error('offline'));
    const hook = renderHook(() => useSchoolRequestPolling(), context());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(hook.result.current.hasActiveRequest).toBe(true);
    expect(JSON.parse(localStorage.getItem('activeSchoolRequest') ?? '{}').publicId).toBe('request');
    hook.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(mocks.getSchoolRequestStatus).toHaveBeenCalledOnce();
  });

  it('does not poll without a confirmed session and allows explicit dismissal', async () => {
    vi.useFakeTimers();
    mocks.user.mockReturnValue({ user: null, setUser: mocks.setUser });
    const { result } = renderHook(() => useSchoolRequestPolling(), context());
    act(() => result.current.startPolling('request', 'Школа'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(mocks.getSchoolRequestStatus).not.toHaveBeenCalled();
    act(() => result.current.clearRequest());
    expect(result.current.hasActiveRequest).toBe(false);
  });
});

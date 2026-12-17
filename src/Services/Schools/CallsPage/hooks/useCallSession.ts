import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createSchoolLink } from '@/Endpoints/SchoolLinks/schoolLinks';
import { createSchoolLinkQueryKey, schoolLinkQueryKey } from '@/Services/Schools/schools.links';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { meetEndpoints } from '@/Endpoints';
import { ToastSeverity, useToastStore } from '@/Storage/useToastStore';
import { isAxiosError } from 'axios';
import config from '@/config';
import type { CallAccess } from '../CallsPage.type';
import { useConference } from '../../hooks/useConference';
import { useScreenSharing } from '../../hooks/useScreenSharing';
import { useTeacherPresence } from '../../hooks/useTeacherPresence';
import { loadJitsiScript } from '../utils/loadJitsiScript';
import { useBroadcastCallInvite } from './useBroadcastCallInvite/useBroadcastCallInvite';
import { CALL_CONNECTION_ERROR, CALL_FULLSCREEN_ERROR } from './useCallSession.const';

export function useCallSession(schoolPublicId: string) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const userPublicId = useGlobalContext(state => state.auth.user?.userPublicId);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeRoom = searchParams.get('room')?.trim() || '';
  const activeCallTitle = searchParams.get('title')?.trim() || '';
  const [attempt, setAttempt] = useState(0);
  const [inviteConference, setInviteConference] = useState<string>();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const addToast = useToastStore(state => state.addToast);
  const invites = useBroadcastCallInvite(schoolPublicId);
  const session = useQuery<CallAccess | null>({
    queryKey: ['call-session', userPublicId, schoolPublicId, activeRoom, attempt],
    enabled: !!schoolPublicId && !!activeRoom,
    retry: false,
    networkMode: 'always',
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: query => query.state.data === null && !query.state.error ? 5000 : false,
    queryFn: async ({ signal }) => {
      try {
        const { roomUrl, permissions, presenceId } = await meetEndpoints.getMeetToken({ schoolPublicId, room: activeRoom });
        if (signal.aborted) {
          throw new Error(CALL_CONNECTION_ERROR);
        }
        const url = new URL(roomUrl);
        const domain = config.meetServerUrl ? new URL(config.meetServerUrl).host : url.host;
        const roomName = url.pathname.substring(1);
        const jwt = url.searchParams.get('jwt');
        if (!domain || !roomName || !jwt || !permissions || (permissions.moderator && !presenceId)) {
          throw new Error(CALL_CONNECTION_ERROR);
        }
        await loadJitsiScript(domain);
        return { domain, roomName, jwt, permissions, presenceId };
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 409 && error.response.data?.code === 'teacher_not_present') {
          return null;
        }
        if (!signal.aborted) {
          addToast(CALL_CONNECTION_ERROR, ToastSeverity.ERROR);
        }
        throw error;
      }
    },
  });
  const { conference, containerRef, hasFailed } = useConference(session.data ?? undefined, schoolPublicId, activeRoom);
  const { error: presence, ready } = useTeacherPresence(schoolPublicId, activeRoom, conference?.access.presenceId);
  const conferenceId = conference && !conference.access.permissions.moderator ? conference.access.roomName : '';
  const status = useQuery({
    queryKey: ['call-status', userPublicId, schoolPublicId, activeRoom, conferenceId],
    enabled: Boolean(conferenceId),
    gcTime: 0,
    retry: false,
    refetchInterval: 15_000,
    queryFn: ({ signal }) => meetEndpoints.getRoomStatus(schoolPublicId, activeRoom, conferenceId, signal),
  });
  useEffect(() => {
    if (status.data === 'ended') {
      navigate('/app/today');
    } else if (status.data === 'waiting' || status.data === 'replaced') {
      void client.resetQueries({ queryKey: ['call-session', userPublicId, schoolPublicId, activeRoom, attempt], exact: true });
    }
  }, [status.data, navigate, client, userPublicId, schoolPublicId, activeRoom, attempt]);
  const sharing = useScreenSharing(schoolPublicId, activeRoom, conference?.access.permissions,
    ready ? conference?.access.presenceId ?? null : null, conference?.access.roomName ?? '');
  const share = searchParams.get('share');
  const link = useQuery({
    queryKey: createSchoolLinkQueryKey(userPublicId, schoolPublicId, `call/${activeRoom}`),
    enabled: Boolean(userPublicId && conference && activeRoom && share === null),
    queryFn: () => createSchoolLink(schoolPublicId, `call/${activeRoom}`),
    retry: false,
    staleTime: Infinity,
  });
  useEffect(() => {
    if (share === null && link.data && link.data.target === `call/${activeRoom}` && link.data.schoolPublicId === schoolPublicId) {
      client.setQueryData(schoolLinkQueryKey(userPublicId, link.data.id), link.data);
      const next = new URLSearchParams(searchParams);
      next.set('share', link.data.id);
      setSearchParams(next, { replace: true });
    }
  }, [activeRoom, client, link.data, schoolPublicId, searchParams, setSearchParams, share, userPublicId]);
  const callError = session.isError || hasFailed ? CALL_CONNECTION_ERROR : null;
  useEffect(() => {
    const updateFullscreen = () => setIsFullscreen(document.fullscreenElement === pageRef.current);
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
      else {
        await pageRef.current?.requestFullscreen();
      }
    } catch {
      addToast(CALL_FULLSCREEN_ERROR, ToastSeverity.ERROR);
    }
  };

  const sendInvite = async (recipientUserPublicIds: string[]) => {
    if (!activeRoom || !conference || conference.access.roomName !== inviteConference || invites.isPending) {
      return [];
    }
    const sent = await invites.broadcastInvite({ room: activeRoom, title: activeCallTitle, recipientUserPublicIds }).catch(() => []);
    if (sent.length === recipientUserPublicIds.length) {
      setInviteConference(current => current === conference.access.roomName ? undefined : current);
    }
    return sent;
  };

  return {
    containerRef, pageRef, activeRoom, activeCallTitle, isFullscreen, toggleFullscreen,
    shareError: share === null && link.isError, retryShare: () => void link.refetch(),
    isPending: session.isLoading, waiting: session.data === null && !callError,
    callError, isPrepared: Boolean(session.data && !callError), conference, presence, sharing, statusError: status.isError,
    retry: () => setAttempt(value => value + 1), close: () => setSearchParams({}),
    invites, isInviteDialogOpen: Boolean(conference && conference.access.roomName === inviteConference),
    openInvite: () => setInviteConference(conference?.access.roomName), closeInvite: () => setInviteConference(undefined), sendInvite,
  };
}

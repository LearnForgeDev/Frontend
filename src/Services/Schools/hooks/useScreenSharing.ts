import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { meetEndpoints } from '@/Endpoints/meet';
import type { JitsiPermissions, ModerateScreenShareRequestModel } from '@/Endpoints/meet';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';

const STATUS = { None: undefined, Pending: 'pending', Approved: 'approved', Rejected: 'rejected' } as const;

export function useScreenSharing(schoolPublicId: string, room: string, permissions: JitsiPermissions | undefined, presenceId: string | null, conferenceId: string) {
  const account = useGlobalContext(state => state.auth.user?.userPublicId);
  const client = useQueryClient();
  const moderate = permissions?.moderator && permissions.canApproveScreenSharing && Boolean(presenceId);
  const student = permissions && !permissions.moderator && (permissions.canRequestScreenShare || permissions.canShareScreen);
  const active = Boolean(permissions && account && schoolPublicId && room && conferenceId);
  const queryKey = ['screen-sharing', account, schoolPublicId, room, presenceId, conferenceId];
  const query = useQuery({
    queryKey,
    enabled: active && Boolean(moderate || student),
    networkMode: 'always',
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const entries = moderate
        ? await meetEndpoints.getScreenShareRequests(schoolPublicId, room, conferenceId, signal)
        : [await meetEndpoints.getScreenShareStatus(schoolPublicId, room, conferenceId, account ?? '', signal)];
      if (!Array.isArray(entries) || entries.some(entry =>
        entry?.schoolPublicId !== schoolPublicId || entry.room !== room || !entry.participantUserPublicId || !entry.requestedAt ||
        (!moderate && entry.participantUserPublicId !== account) || !Object.hasOwn(STATUS, entry.status) ||
        typeof entry.canShareScreen !== 'boolean' || typeof entry.canRequestScreenShare !== 'boolean')) {
        throw new Error('Invalid screen sharing status');
      }
      return entries;
    },
    refetchInterval: ({ state }) => {
      const status = state.data?.[0]?.status;
      return moderate || status === 'Pending' || status === 'Approved' ? 5000 : false;
    },
  });
  const mutation = useMutation({
    mutationKey: queryKey,
    networkMode: 'always',
    retry: false,
    mutationFn: (action: 'request' | { decision: 'approveScreenShare' | 'rejectScreenShare'; request: ModerateScreenShareRequestModel }) =>
      action === 'request'
        ? meetEndpoints.requestScreenShare({ schoolPublicId, room, conferenceId })
        : meetEndpoints[action.decision](action.request),
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  const entries = active && query.isSuccess ? query.data : [];
  const requests = moderate ? entries.filter(entry => entry.status === 'Pending') : [];
  const own = student ? entries[0] : undefined;
  const status = own && STATUS[own.status];
  const canShare = permissions?.moderator
    ? active && permissions.canShareScreen
    : status === 'approved' && own?.canShareScreen === true;
  const canRequest = Boolean(conferenceId) && own?.canRequestScreenShare === true && (status === undefined || status === 'rejected');
  const decide = (decision: 'approveScreenShare' | 'rejectScreenShare', id: string) => {
    const entry = requests.find(request => request.participantUserPublicId === id);
    if (presenceId && entry && !client.isMutating({ mutationKey: queryKey })) {
      const request = { schoolPublicId, room, presenceId, participantUserPublicId: id, requestedAt: entry.requestedAt };
      mutation.mutate({ decision, request });
    }
  };

  return {
    canShare, canRequest, status, requests,
    isPending: mutation.isPending,
    isLoading: query.isLoading,
    error: query.isError ? 'Не удалось проверить доступ к показу экрана.'
      : mutation.isError ? 'Не удалось обновить запрос на показ экрана.' : null,
    request: () => {
      if (canRequest && !client.isMutating({ mutationKey: queryKey })) {
        mutation.mutate('request');
      }
    },
    approve: (id: string) => decide('approveScreenShare', id),
    reject: (id: string) => decide('rejectScreenShare', id),
    retry: () => {
      mutation.reset();
      void query.refetch();
    },
  };
}

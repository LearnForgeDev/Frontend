import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invitesEndpoints } from '@/Endpoints/invites/invites.endpoints';
import type { UpdateInvite } from '@/Endpoints/invites/invites.contract.type';
import { useToast } from '@/Storage/useToastStore';
import { INVITES_QUERY_KEY } from '../Components/InviteWidget.const';
import { getInactiveInviteReason } from '../Components/InviteWidget.utils';
import { useCopyInvite } from './useCopyInvite';

export function useInviteManagement(schoolPublicId: string) {
  const client = useQueryClient();
  const toast = useToast();
  const queryKey = [INVITES_QUERY_KEY, schoolPublicId];
  const refresh = () => client.invalidateQueries({ queryKey });
  const invites = useQuery({ queryKey, queryFn: () => invitesEndpoints.list(schoolPublicId) });
  const update = useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateInvite }) => invitesEndpoints.update(schoolPublicId, id, input),
    onSuccess: async () => {
      await refresh();
      toast.success('Приглашение сохранено');
    },
    onError: () => toast.error('Не удалось сохранить приглашение. Проверьте срок и лимит.'),
  });
  const scope = { id: queryKey.join('/') };
  const rotate = useMutation({
    scope,
    mutationFn: (id: number) => invitesEndpoints.rotate(schoolPublicId, id),
    onSuccess: refresh,
    onError: () => toast.error('Не удалось заменить ссылку'),
  });
  const revoke = useMutation({
    scope,
    mutationFn: (id: number) => invitesEndpoints.revoke(schoolPublicId, id),
    onMutate: id => {
      if (id === rotate.variables) {
        rotate.reset();
      }
    },
    onSuccess: refresh,
    onError: () => toast.error('Не удалось удалить приглашение'),
  });
  const rotatedInvite = invites.data?.find(invite => invite.id === rotate.variables);
  const rotatedToken = invites.isSuccess && rotatedInvite && !getInactiveInviteReason(rotatedInvite)
    ? rotate.data?.inviteToken : undefined;
  const copy = useCopyInvite();
  return { invites, update, revoke, rotate, rotatedToken, copy };
}

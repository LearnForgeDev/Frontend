import { createSchoolLink } from '@/Endpoints/SchoolLinks/schoolLinks';
import { callInviteUrl } from '@/Services/Schools/schools.links';
import type { UseCreateChatCallInviteParams } from './useCreateChatCallInvite.type';
import { useMutation } from '@tanstack/react-query';
import { useToast } from '@/Storage/useToastStore';

import { useServiceAccess } from '@/Services/Payments/hooks/usePayments';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';
import { useCreateCall } from '@/Services/Schools/CallsPage/hooks/useCreateCall';
import { CHAT_CALL_CREATE_ERROR_SUBTITLE, CHAT_CALL_CREATE_ERROR_TITLE } from './useCreateChatCallInvite.const';
import { createChatCallInviteMessage, createChatCallRoomName, createChatCallTitle } from './useCreateChatCallInvite.utils';

export function useCreateChatCallInvite({ thread, sendMessage }: UseCreateChatCallInviteParams) {
  const { schoolPublicId, capabilities } = useCurrentSchool();
  const createCall = useCreateCall({
    errorTitle: CHAT_CALL_CREATE_ERROR_TITLE,
    errorSubtitle: CHAT_CALL_CREATE_ERROR_SUBTITLE,
  });

  const hasPaid = useServiceAccess(thread?.schoolPublicId);
  const canInvite = capabilities.canTeach && Boolean(schoolPublicId) && thread?.schoolPublicId === schoolPublicId && hasPaid('schedule');
  const toast = useToast();
  const invite = useMutation({ networkMode: 'always', mutationFn: async () => {
    if (!thread || !canInvite) {
      return;
    }

    const room = createChatCallRoomName(thread);
    const title = createChatCallTitle(thread.name);

    await createCall.mutateAsync({ schoolPublicId: thread.schoolPublicId, room });
    const link = await createSchoolLink(thread.schoolPublicId, `call/${room}`);
    const inviteUrl = callInviteUrl(link.id, room, title);
    await sendMessage(createChatCallInviteMessage(title, inviteUrl));
  }, onError: () => toast.error(CHAT_CALL_CREATE_ERROR_SUBTITLE) });

  return {
    canInvite,
    createCallInvite: () => invite.mutate(),
    isPending: invite.isPending,
  };
}

import { createSchoolLink } from '@/Endpoints/SchoolLinks/schoolLinks';
import { callInviteUrl } from '@/Services/Schools/schools.links';
import type { BroadcastCallInviteParams } from './useBroadcastCallInvite.type';
import { HubConnectionBuilder } from '@microsoft/signalr';
import { useMutation } from '@tanstack/react-query';
import { useDirectChatContacts } from '@/Services/Chat/hooks/useDirectChatContacts';
import { useGlobalNotificationStore } from '@/Storage/globalNotificationStore';
import { RECONNECT_DELAYS_MS } from '@/Services/Chat/Chat.const';
import config from '../../../../../config';
import { createDebugger, DebugSeverity } from '@/Assets/debugUtils';
import { CALL_INVITE_SUCCESS_TITLE } from './useBroadcastCallInvite.const';
import { createCallInviteMessage } from './useBroadcastCallInvite.utils';

const logger = createDebugger('useBroadcastCallInvite');

async function sendDirectInvite(schoolPublicId: string, recipientUserPublicId: string, message: string) {
  const connection = new HubConnectionBuilder()
    .withUrl(`${config.endpointUrl}/directChatHub?schoolPublicId=${schoolPublicId}&otherUserId=${recipientUserPublicId}`)
    .withAutomaticReconnect(RECONNECT_DELAYS_MS)
    .build();

  try {
    await connection.start();
    await connection.invoke('SendMessageToDirect', schoolPublicId, recipientUserPublicId, message, []);
  } finally {
    await connection.stop().catch(error => logger.logEventForDebug(DebugSeverity.WARNING, 'Failed to close invite connection', error));
  }
}

export function useBroadcastCallInvite(schoolPublicId: string) {
  const { members } = useDirectChatContacts(schoolPublicId);
  const showNotification = useGlobalNotificationStore((s) => s.pushNotification);

  const mutation = useMutation({
    networkMode: 'always',
    mutationFn: async ({ room, title, recipientUserPublicIds }: BroadcastCallInviteParams) => {
      const currentIds = new Set(members.map(member => member.userPublicId));
      const ids = [...new Set(recipientUserPublicIds)].filter(id => id && currentIds.has(id));
      if (!ids.length) {
        return [];
      }
      const link = await createSchoolLink(schoolPublicId, `call/${room}`);
      const inviteMessage = createCallInviteMessage(title, callInviteUrl(link.id, room, title));
      const results = await Promise.allSettled(ids.map(id => sendDirectInvite(schoolPublicId, id, inviteMessage)));
      return ids.filter((_, index) => results[index].status === 'fulfilled');
    },
    onSuccess: (sent, { recipientUserPublicIds }) => {
      if (sent.length && sent.length === recipientUserPublicIds.length) {
        showNotification({
          id: `call-invite-sent-${Date.now()}`,
          title: CALL_INVITE_SUCCESS_TITLE,
          subtitle: `Ссылка отправлена в личные сообщения: ${sent.length}.`,
          priority: 'low',
          time: 3000,
        });
      }
    },
  });

  return {
    recipients: members,
    broadcastInvite: mutation.mutateAsync,
    isPending: mutation.isPending,
    isDisabled: mutation.isPending,
  };
}

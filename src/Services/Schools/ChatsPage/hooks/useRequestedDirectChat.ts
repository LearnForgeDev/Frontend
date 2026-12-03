import type { ChatThread } from '@/Services/Chat/Chat.type';
import { useSearchParams } from 'react-router-dom';

export function useRequestedDirectChat(directThreads: readonly ChatThread[]) {
  const [params, setParams] = useSearchParams();
  const recipient = params.get('user');
  const thread = directThreads.find(item => item.id === recipient);

  const selectRecipient = (userPublicId: string | null) => {
    if (userPublicId === recipient) {
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('share');
    if (userPublicId) {
      next.set('user', userPublicId);
    } else {
      next.delete('user');
    }
    setParams(next, { replace: true });
  };
  return { recipient, thread, selectRecipient };
}

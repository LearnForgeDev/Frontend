import { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { meetEndpoints } from '@/Endpoints';

export function useTeacherPresence(schoolPublicId: string, room: string, presenceId?: string | null) {
  const [confirmed, setConfirmed] = useState<string>();
  const [failure, setFailure] = useState<{ id: string; expired: boolean }>();
  useEffect(() => {
    if (!presenceId) {
      return;
    }
    const session = { schoolPublicId, room, presenceId };
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const confirm = async () => {
      try {
        await meetEndpoints.setPresence({ ...session, present: true });
        if (!stopped) {
          setConfirmed(presenceId);
          setFailure(undefined);
        }
      } catch (error) {
        const expired = isAxiosError(error) && error.response?.status === 409;
        if (!stopped) {
          setFailure({ id: presenceId, expired });
        }
        if (expired) {
          return;
        }
      }
      if (!stopped) {
        timer = setTimeout(() => void confirm(), 15_000);
      }
    };
    void confirm();
    return () => {
      stopped = true;
      clearTimeout(timer);
      void meetEndpoints.setPresence({ ...session, present: false }).catch(() => undefined);
    };
  }, [schoolPublicId, room, presenceId]);
  const error = failure?.id === presenceId ? failure : undefined;
  return { error, ready: Boolean(presenceId && confirmed === presenceId && !error?.expired) };
}

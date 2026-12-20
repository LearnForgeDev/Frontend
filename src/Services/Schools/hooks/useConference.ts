import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ToastSeverity, useToastStore } from '@/Storage/useToastStore';
import { meetEndpoints } from '@/Endpoints';
import { useCallSettings } from '@/Services/Settings/hooks/useCallSettings';
import config from '@/config';
import type { CallAccess, Conference, JitsiApi } from '../CallsPage/CallsPage.type';
import { CALL_CONNECTION_ERROR, CALL_FULLSCREEN_ERROR, JITSI_CONFIG, JITSI_INTERFACE_CONFIG } from '../CallsPage/hooks/useCallSession.const';

export function useConference(access: CallAccess | undefined, schoolPublicId: string, room: string) {
  const navigate = useNavigate();
  const returnToToday = useEffectEvent(() => navigate('/app/today'));
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState<CallAccess>();
  const [joined, setJoined] = useState<Conference>();
  const addToast = useToastStore(state => state.addToast);
  const hasFailed = Boolean(access && failed === access);
  const conference = !hasFailed && joined?.access === access ? joined : undefined;
  const policy = useCallSettings(conference ? schoolPublicId : '', true);
  const allowGifs = policy.isSuccess && policy.data.allowGifs && Boolean(config.giphySdkKey);

  useEffect(() => {
    conference?.api.executeCommand('overwriteConfig', {
      giphy: allowGifs ? { enabled: true, sdkKey: config.giphySdkKey, rating: 'g', displayMode: 'all' } : { enabled: false },
    });
  }, [conference, allowGifs]);

  useEffect(() => {
    const container = containerRef.current;
    if (!access || !container || hasFailed) {
      return;
    }
    let disposed = false;
    let client: JitsiApi | undefined;
    let ending = false;
    let leaveTimeout: ReturnType<typeof setTimeout>;
    const fail = () => {
      if (!disposed) {
        setFailed(access);
        addToast(CALL_CONNECTION_ERROR, ToastSeverity.ERROR);
      }
    };
    const timeout = setTimeout(fail, 60_000);
    void Promise.resolve().then(() => {
      if (disposed || !window.JitsiMeetExternalAPI) {
        fail();
        return;
      }
      const { permissions, presenceId } = access;
      const muted = !permissions.moderator;
      const api = new window.JitsiMeetExternalAPI(access.domain, {
        roomName: access.roomName, jwt: access.jwt, parentNode: container, width: '100%', height: '100%', lang: 'ru',
        configOverwrite: { ...JITSI_CONFIG, startWithAudioMuted: muted, startWithVideoMuted: muted },
        interfaceConfigOverwrite: JITSI_INTERFACE_CONFIG,
      });
      client = api;
      api.addEventListener('videoConferenceJoined', () => {
        if (!disposed) {
          clearTimeout(timeout);
          setJoined({ access, api });
        }
      });
      api.addEventListener('toolbarButtonClicked', ({ key }) => {
        if (key !== 'end-meeting' || disposed || ending || !permissions.moderator || !permissions.canManageRoom || !presenceId) {
          return;
        }
        ending = true;
        void meetEndpoints.endRoom({ schoolPublicId, room, presenceId }).then(result => {
          if (result.isActive !== false || result.room !== room || result.schoolPublicId !== schoolPublicId) {
            throw new Error('Meeting end was not confirmed');
          }
          if (!disposed) {
            api.executeCommand('endConference');
            leaveTimeout = setTimeout(() => api.executeCommand('hangup'), 3000);
          }
        }).catch(() => {
          ending = false;
          if (!disposed) {
            addToast('Не удалось завершить звонок. Попробуйте ещё раз.', ToastSeverity.ERROR);
          }
        });
      });
      api.addEventListener('errorOccurred', ({ isFatal }) => {
        if (isFatal) {
          fail();
        }
      });
      api.addEventListener('videoConferenceLeft', () => {
        if (disposed) {
          return;
        }
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => addToast(CALL_FULLSCREEN_ERROR, ToastSeverity.ERROR));
        }
        returnToToday();
      });
    }).catch(fail);
    return () => {
      disposed = true;
      clearTimeout(timeout);
      clearTimeout(leaveTimeout);
      client?.dispose();
      container.replaceChildren();
    };
  }, [access, addToast, hasFailed, schoolPublicId, room]);

  return { containerRef, hasFailed, conference };
}

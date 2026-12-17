import type { JitsiPermissions } from '@/Endpoints/meet';

export interface JitsiEvents {
  videoConferenceJoined: { id: string };
  videoConferenceLeft: object;
  errorOccurred: { isFatal: boolean };
  toolbarButtonClicked: { key: string };
}

export interface JitsiApi {
  dispose: () => void;
  executeCommand: (...args: ['hangup' | 'endConference'] | ['overwriteConfig', {
    giphy: { enabled: false } | { enabled: true; sdkKey: string; rating: 'g'; displayMode: 'all' };
  }]) => void;
  addEventListener: <K extends keyof JitsiEvents>(event: K, listener: (event: JitsiEvents[K]) => void) => void;
}

export interface JitsiMeetExternalAPIConstructor {
  new (domain: string, options: JitsiMeetExternalAPIOptions): JitsiApi;
}

export interface JitsiMeetExternalAPIOptions {
  roomName: string;
  jwt: string;
  parentNode: HTMLElement;
  width: string;
  height: string;
  lang: string;
  configOverwrite: {
    buttonsWithNotifyClick: string[];
    startWithAudioMuted: boolean;
    startWithVideoMuted: boolean;
    hideConferenceSubject: boolean;
    disableInviteFunctions: boolean;
    giphy: { enabled: boolean };
  };
  interfaceConfigOverwrite: Record<string, string | boolean>;
}

export interface CallAccess {
  domain: string;
  roomName: string;
  jwt: string;
  permissions: JitsiPermissions;
  presenceId: string | null;
}

export interface Conference {
  access: CallAccess;
  api: JitsiApi;
}

declare global {
  interface Window {
    JitsiMeetExternalAPI?: JitsiMeetExternalAPIConstructor;
  }
}

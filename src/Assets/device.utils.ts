import { MOBILE_USER_AGENT_PATTERN, PHONE_USER_AGENT_PATTERN } from './device.const';

export const getIsMobileDevice = (): RegExpMatchArray | null => (
  navigator.userAgent.match(MOBILE_USER_AGENT_PATTERN)
);

export const getIsPhoneDevice = (): boolean => (
  typeof navigator !== 'undefined' && PHONE_USER_AGENT_PATTERN.test(navigator.userAgent)
);

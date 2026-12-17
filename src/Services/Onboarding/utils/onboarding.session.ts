import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { readStoredSessionOwner } from '@/Storage/useGlobalContext/useGlobalContext.utils';

export function ownsOnboardingSession(userPublicId?: string): userPublicId is string {
  return Boolean(userPublicId) && useGlobalContext.getState().auth.user?.userPublicId === userPublicId &&
    readStoredSessionOwner() === userPublicId;
}

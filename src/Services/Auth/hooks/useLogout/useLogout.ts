import { useUser } from '@/Services/Auth/hooks/useUser';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { discardStoredSession } from '@/Storage/useGlobalContext/useGlobalContext.utils';
import { getSessionStorageSnapshot } from '../useRestoreSession/useRestoreSession.utils';

function discardCurrentSession() {
  const auth = useGlobalContext.getState().auth;
  if (!auth.user) {
    discardStoredSession(getSessionStorageSnapshot());
  }
  auth.logout();
}

export function logoutToLogin(clearSession = discardCurrentSession) {
  clearSession();
  window.location.assign('/auth/login');
}

export function useLogout() {
  const { clearUser } = useUser();

  return () => logoutToLogin(clearUser);
}

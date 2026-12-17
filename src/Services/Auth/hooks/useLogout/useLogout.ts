import { getAuthPath } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.utils';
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

export function logoutToLogin(clearSession = discardCurrentSession, fromLocation?: string | null) {
  clearSession();
  window.location.assign(getAuthPath('login', fromLocation));
}

export function useLogout(fromLocation?: string | null) {
  const { clearUser } = useUser();

  return () => logoutToLogin(clearUser, fromLocation);
}

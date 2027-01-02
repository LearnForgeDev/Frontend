import { getAuthPath } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.utils';
import { useUser } from '@/Services/Auth/hooks/useUser';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { discardStoredSession } from '@/Storage/useGlobalContext/useGlobalContext.utils';
import { getSessionStorageSnapshot } from '../useRestoreSession/useRestoreSession.utils';

export function captureErrorSessionCleanup() {
  const auth = useGlobalContext.getState().auth;
  const snapshot = getSessionStorageSnapshot();
  return () => {
    if (useGlobalContext.getState().auth.user?.userPublicId !== auth.user?.userPublicId) {
      return;
    }
    if (!auth.user) {
      discardStoredSession(snapshot);
      auth.clearLocalSession();
    } else {
      auth.logout();
    }
  };
}

export function logoutToLogin(clearSession: () => void, fromLocation?: string | null) {
  clearSession();
  window.location.assign(getAuthPath('login', fromLocation));
}

export function useLogout(fromLocation?: string | null) {
  const { clearUser } = useUser();

  return () => logoutToLogin(clearUser, fromLocation);
}

import { getAuthPath } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.utils';
import { useUser } from '@/Services/Auth/hooks/useUser';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';

export function logoutToLogin(clearSession = () => useGlobalContext.getState().auth.logout(), fromLocation?: string | null) {
  clearSession();
  window.location.assign(getAuthPath('login', fromLocation));
}

export function useLogout(fromLocation?: string | null) {
  const { clearUser } = useUser();

  return () => logoutToLogin(clearUser, fromLocation);
}

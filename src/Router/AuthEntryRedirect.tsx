import { Navigate, useLocation } from 'react-router-dom';
import SessionRestoreError from '@/Services/Auth/Components/SessionRestoreError/SessionRestoreError';
import { useHasValidSession } from '@/Services/Auth/hooks/useHasValidSession';
import { useLogout } from '@/Services/Auth/hooks/useLogout/useLogout';
import { useUser } from '@/Services/Auth/hooks/useUser';
import { AUTH_RETURN_PARAM } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.const';
import { getRedirectPath } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.utils';

export default function AuthEntryRedirect() {
  const { search, hash } = useLocation();
  const fromLocation = new URLSearchParams(search).get(AUTH_RETURN_PARAM);
  const { isRestoring, isRestoreError, retryRestore } = useUser();
  const hasValidSession = useHasValidSession();
  const logout = useLogout(fromLocation);
  const login = `/auth/login${search}${hash}`;

  if (isRestoring || isRestoreError) {
    return <>
      <noscript><meta httpEquiv="refresh" content={`0;url=${login}`} /></noscript>
      <SessionRestoreError isPending={isRestoring} onRetry={retryRestore} onLogout={logout} />
    </>;
  }

  return <Navigate to={hasValidSession ? getRedirectPath({ fromLocation }) : login} replace />;
}

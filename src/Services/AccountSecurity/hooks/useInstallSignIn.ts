import { useNavigate } from 'react-router-dom';
import { normalizeRestoredSession } from '@/Endpoints/auth/utils';
import type { SignedIn } from '@/Endpoints/AccountSecurity/accountSecurity.type';
import { useUser } from '@/Services/Auth/hooks/useUser';
import { getRedirectPath } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.utils';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { readStoredSessionOwner } from '@/Storage/useGlobalContext/useGlobalContext.utils';
import { SignInExpiredError } from '../accountSecurity.errors';

export function assertSignInOwner(accountId: string | null) {
  const currentUser = useGlobalContext.getState().auth.user;
  if (readStoredSessionOwner() !== accountId || (currentUser && currentUser.userPublicId !== accountId)) {
    throw new SignInExpiredError();
  }
}

export function useInstallSignIn() {
  const { setUser } = useUser();
  const navigate = useNavigate();

  return (result: SignedIn, accountId: string | null) => {
    const user = normalizeRestoredSession(result.session);
    if (!user) {
      throw new Error('Invalid sign-in session');
    }
    assertSignInOwner(accountId);
    setUser(user);
    navigate(getRedirectPath({ fromLocation: result.returnTo }), { replace: true });
  };
}

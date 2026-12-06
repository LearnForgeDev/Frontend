import { useNavigate } from 'react-router-dom';
import { normalizeRestoredSession } from '@/Endpoints/auth/utils';
import type { SignedIn } from '@/Endpoints/AccountSecurity/accountSecurity.type';
import { useUser } from '@/Services/Auth/hooks/useUser';
import { getRedirectPath } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.utils';

export function useInstallSignIn() {
  const { setUser } = useUser();
  const navigate = useNavigate();

  return (result: SignedIn) => {
    const user = normalizeRestoredSession(result.session);
    if (!user) {
      throw new Error('Invalid sign-in session');
    }
    setUser(user);
    navigate(getRedirectPath({ fromLocation: result.returnTo }), { replace: true });
  };
}

import { useSearchParams } from 'react-router-dom';
import { accountSecurity } from '@/Endpoints/AccountSecurity/accountSecurity';
import type { EmailCompletion, OAuthProvider } from '@/Endpoints/AccountSecurity/accountSecurity.type';
import { AUTH_RETURN_PARAM } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.const';
import { getRedirectPath } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.utils';
import { readStoredSessionOwner } from '@/Storage/useGlobalContext/useGlobalContext.utils';
import { redirectToProvider } from '../accountSecurity.navigation';
import { useAccountSecurityRequest } from './useAccountSecurityRequest';
import { assertSignInOwner, useInstallSignIn } from './useInstallSignIn';

export function useAlternateSignIn() {
  const [params] = useSearchParams();
  const returnTo = getRedirectPath({ fromLocation: params.get(AUTH_RETURN_PARAM) });
  const request = useAccountSecurityRequest();
  const installSignIn = useInstallSignIn();

  function startProvider(provider: OAuthProvider) {
    void request.run(async (isActive) => {
      const accountId = readStoredSessionOwner();
      const { authorizationUrl, flowId } = await accountSecurity.startOAuth(provider, { intent: 'signIn', returnTo });
      if (isActive()) {
        assertSignInOwner(accountId);
        redirectToProvider(provider, authorizationUrl, { kind: 'guest', accountId, flowId, returnTo });
      }
    });
  }

  function finishEmail(result: EmailCompletion, accountId: string | null) {
    if (result.kind !== 'signedIn') {
      throw new Error('Unexpected email sign-in response');
    }
    installSignIn(result, accountId);
  }

  return { startProvider, finishEmail, returnTo, error: request.error, isPending: request.isPending };
}

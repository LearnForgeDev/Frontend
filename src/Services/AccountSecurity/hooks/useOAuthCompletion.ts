import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { accountSecurity } from '@/Endpoints/AccountSecurity/accountSecurity';
import type { OAuthCompletion } from '@/Endpoints/AccountSecurity/accountSecurity.type';
import { useUser } from '@/Services/Auth/hooks/useUser';
import { getAuthPath } from '@/Services/Auth/Pages/AuthLayout/AuthLayout.utils';
import { SECURITY_EXPIRED, SECURITY_PROFILE_PATH } from '../accountSecurity.const';
import { getAccountSecurityProblem } from '../accountSecurity.errors';
import { clearOAuthAttempt, readOAuthAttempt } from '../accountSecurity.navigation';
import type { OAuthAttempt, SecurityReturn } from '../accountSecurity.navigation.type';
import { useAccountSecurityRequest } from './useAccountSecurityRequest';
import { useInstallSignIn } from './useInstallSignIn';

export function useOAuthCompletion() {
  const navigate = useNavigate();
  const { isRestoring, user } = useUser();
  const accountId = user?.userPublicId;
  const installSignIn = useInstallSignIn();
  const signupRequest = useAccountSecurityRequest();
  const [signup, setSignup] = useState<{ path: string; flowId: string } | null>(null);
  const [failure, setFailure] = useState<{ message: string; path: string } | null>(null);
  const pending = useRef<{ promise: Promise<OAuthCompletion>; controller?: AbortController } | null>(null);
  const attachment = useRef(0);

  function returnToProfile(state: SecurityReturn) {
    navigate(SECURITY_PROFILE_PATH, { replace: true, state });
  }

  const handleCompletion = useEffectEvent((result: OAuthCompletion, attempt: OAuthAttempt) => {
    if (result.kind !== 'signupRequired') {
      clearOAuthAttempt();
    }
    switch (result.kind) {
      case 'signedIn':
        installSignIn(result);
        return;
      case 'signupRequired':
        setSignup({ path: getAuthPath('login', result.returnTo), flowId: attempt.flowId });
        return;
      case 'cancelled':
        if (attempt?.kind === 'profile') {
          returnToProfile({ kind: 'cancelled', accountId: attempt.accountId });
        } else {
          setFailure({ message: 'Вход через сервис отменён.', path: getAuthPath('login', result.returnTo) });
        }
        return;
      case 'methodsUpdated':
        if (attempt?.kind === 'profile') {
          returnToProfile({ kind: 'updated', accountId: attempt.accountId });
        } else {
          navigate(SECURITY_PROFILE_PATH, { replace: true });
        }
        return;
      case 'confirmed':
        if (attempt?.kind !== 'profile' || attempt.action.actionId !== result.actionId) {
          throw new Error('Missing account confirmation');
        }
        returnToProfile({ kind: 'confirmed', accountId: attempt.accountId, action: attempt.action });
        return;
      default:
        throw new Error('Unexpected OAuth completion response');
    }
  });

  useEffect(() => {
    if (isRestoring) {
      return;
    }
    const attempt = readOAuthAttempt();
    const matchingAttempt = attempt?.kind === 'profile' && attempt.accountId !== accountId ? null : attempt;
    const restart = attempt?.kind === 'profile' ? SECURITY_PROFILE_PATH : getAuthPath('login', attempt?.returnTo);
    const currentAttachment = attachment.current + 1;
    attachment.current = currentAttachment;
    let active = true;
    const complete = async () => {
      try {
        if (matchingAttempt && !pending.current) {
          const controller = matchingAttempt.kind === 'guest' ? new AbortController() : undefined;
          pending.current = {
            controller,
            promise: accountSecurity.completeOAuth(matchingAttempt.flowId, matchingAttempt.kind, controller?.signal),
          };
        }
        const completion = matchingAttempt ? pending.current : null;
        const result = await completion?.promise.finally(() => {
          completion.controller = undefined;
        });
        if (!active) {
          return;
        }
        if (matchingAttempt && result) {
          handleCompletion(result, matchingAttempt);
        } else {
          clearOAuthAttempt();
          setFailure({ message: SECURITY_EXPIRED, path: restart });
        }
      } catch (error) {
        if (active) {
          clearOAuthAttempt();
          setFailure({
            message: getAccountSecurityProblem(error).message,
            path: restart,
          });
        }
      }
    };
    void complete();
    return () => {
      active = false;
      const controller = pending.current?.controller;
      if (controller) {
        queueMicrotask(() => {
          if (attachment.current === currentAttachment && pending.current?.controller === controller) {
            controller.abort();
          }
        });
      }
    };
  }, [accountId, isRestoring]);

  function signUp(name: string) {
    if (!signup) {
      return;
    }
    if (!name) {
      signupRequest.setError('Введите имя пользователя.');
      return;
    }
    void signupRequest.run(async (isActive, signal) => {
      const result = await accountSecurity.signUp(signup.flowId, name, signal);
      if (isActive()) {
        installSignIn(result);
        clearOAuthAttempt();
      }
    });
  }

  return { signupPath: signup?.path, cancelSignup: clearOAuthAttempt, failure, signUp,
    signupError: signupRequest.error, isSigningUp: signupRequest.isPending };
}

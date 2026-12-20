import { useEffect, useState } from 'react';
import { accountSecurity } from '@/Endpoints/AccountSecurity/accountSecurity';
import type { EmailStart } from '@/Endpoints/AccountSecurity/accountSecurity.type';
import { readStoredSessionOwner } from '@/Storage/useGlobalContext/useGlobalContext.utils';
import type { EmailCodeFormProps } from '../components/EmailCodeForm/EmailCodeForm.type';
import { assertSignInOwner } from './useInstallSignIn';
import { OTP_PATTERN } from '../accountSecurity.const';
import { useAccountSecurityRequest } from './useAccountSecurityRequest';

export function useEmailCode(
  startInput: (email: string) => EmailStart,
  onComplete: EmailCodeFormProps['onComplete'],
  initialChallenge?: EmailCodeFormProps['initialChallenge'],
) {
  const request = useAccountSecurityRequest();
  const [challenge, setChallenge] = useState<{ id: string; purpose: EmailStart['purpose']; accountId: string | null } | null>(
    initialChallenge ? { id: initialChallenge.challengeId, purpose: 'setEmail', accountId: null } : null,
  );
  const [exhausted, setExhausted] = useState(false);
  const [nextSend, setNextSend] = useState(() => initialChallenge ? Date.now() + initialChallenge.retryAfterSeconds * 1000 : 0);
  const [waitSeconds, setWaitSeconds] = useState(initialChallenge?.retryAfterSeconds ?? 0);

  useEffect(() => {
    if (nextSend === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((nextSend - Date.now()) / 1000));
      setWaitSeconds(remaining);
      if (remaining === 0) {
        setNextSend(0);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [nextSend]);

  function startCooldown(seconds: number) {
    setNextSend(Date.now() + seconds * 1000);
    setWaitSeconds(seconds);
  }

  async function send(email: string) {
    if (waitSeconds > 0) {
      return;
    }
    const input = startInput(email);
    const accountId = challenge ? challenge.accountId : input.purpose === 'signIn' ? readStoredSessionOwner() : null;
    const issued = await request.run(() => {
      if (challenge?.purpose === 'signIn') {
        assertSignInOwner(challenge.accountId);
      }
      return accountSecurity.startEmail(input);
    }, (problem) => {
      if (problem.retryAfterSeconds > 0) {
        startCooldown(problem.retryAfterSeconds);
      }
    });
    if (issued) {
      setChallenge({ id: issued.challengeId, purpose: input.purpose, accountId });
      setExhausted(false);
      startCooldown(issued.retryAfterSeconds);
    }
  }

  async function verify(code: string) {
    if (!challenge || exhausted) {
      return;
    }
    if (!OTP_PATTERN.test(code)) {
      request.setError('Введите шесть цифр из письма.');
      return;
    }
    await request.run(async (isActive, signal) => {
      if (challenge.purpose === 'signIn') {
        assertSignInOwner(challenge.accountId);
      }
      const authSignal = challenge.purpose === 'signIn' ? signal : undefined;
      const result = await accountSecurity.verifyEmail(challenge.id, code, challenge.purpose, authSignal);
      if (isActive()) {
        onComplete(result, challenge.accountId);
      }
    }, (problem) => {
      if (problem.status === 429) {
        setExhausted(true);
        request.setError('Слишком много попыток. Запросите новый код.');
      }
    });
  }

  function reset() {
    setChallenge(null);
    setExhausted(false);
    request.setError(null);
  }

  return { send, verify, reset, challengeId: challenge?.id, exhausted, waitSeconds,
    isPending: request.isPending, error: request.error };
}

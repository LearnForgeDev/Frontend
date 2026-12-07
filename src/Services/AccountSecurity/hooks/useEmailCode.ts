import { useEffect, useState } from 'react';
import { accountSecurity } from '@/Endpoints/AccountSecurity/accountSecurity';
import type { EmailCompletion, EmailStart } from '@/Endpoints/AccountSecurity/accountSecurity.type';
import { OTP_PATTERN } from '../accountSecurity.const';
import { useAccountSecurityRequest } from './useAccountSecurityRequest';

export function useEmailCode(
  startInput: (email: string) => EmailStart,
  onComplete: (result: EmailCompletion) => void,
) {
  const request = useAccountSecurityRequest();
  const [challenge, setChallenge] = useState<{ id: string; purpose: EmailStart['purpose'] } | null>(null);
  const [exhausted, setExhausted] = useState(false);
  const [nextSend, setNextSend] = useState(0);
  const [waitSeconds, setWaitSeconds] = useState(0);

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
    const issued = await request.run(() => accountSecurity.startEmail(input), (problem) => {
      if (problem.retryAfterSeconds > 0) {
        startCooldown(problem.retryAfterSeconds);
      }
    });
    if (issued) {
      setChallenge({ id: issued.challengeId, purpose: input.purpose });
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
      const authSignal = challenge.purpose === 'signIn' ? signal : undefined;
      const result = await accountSecurity.verifyEmail(challenge.id, code, challenge.purpose, authSignal);
      if (isActive()) {
        onComplete(result);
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

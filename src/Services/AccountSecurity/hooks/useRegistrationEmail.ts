import { create } from 'zustand';
import { accountSecurity } from '@/Endpoints/AccountSecurity/accountSecurity';
import type { EmailChallenge, EmailCompletion } from '@/Endpoints/AccountSecurity/accountSecurity.type';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { assertSignInOwner } from './useInstallSignIn';

const usePendingEmail = create<{
  accountId: string;
  status: 'sending' | 'failed';
} | {
  accountId: string;
  status: 'sent';
  actionId: string;
  challenge: EmailChallenge;
} | null>(() => null);

function close() {
  usePendingEmail.setState(null, true);
}

useGlobalContext.subscribe((state, previous) => {
  if (state.auth.user?.userPublicId !== previous.auth.user?.userPublicId) {
    close();
  }
});

export async function startRegistrationEmail(accountId: string, email: string, password: string) {
  const pending = { accountId, status: 'sending' } as const;
  usePendingEmail.setState(pending, true);
  try {
    assertSignInOwner(accountId);
    const actionId = await accountSecurity.createAction(accountId, { kind: 'setEmail', method: 'email', email });
    if (usePendingEmail.getState() !== pending) {
      return;
    }
    assertSignInOwner(accountId);
    await accountSecurity.confirmPassword(actionId, password);
    if (usePendingEmail.getState() !== pending) {
      return;
    }
    assertSignInOwner(accountId);
    const challenge = await accountSecurity.startEmail({ purpose: 'setEmail', actionId });
    if (usePendingEmail.getState() === pending) {
      usePendingEmail.setState({ accountId, status: 'sent', actionId, challenge }, true);
    }
  } catch {
    if (usePendingEmail.getState() === pending) {
      usePendingEmail.setState({ accountId, status: 'failed' }, true);
    }
  }
}

export function useRegistrationEmail() {
  const pending = usePendingEmail();
  const accountId = useGlobalContext(state => state.auth.user?.userPublicId);

  function finish(result: EmailCompletion) {
    if (!accountId || result.kind !== 'methodsUpdated') {
      throw new Error('Unexpected email verification response');
    }
    assertSignInOwner(accountId);
    close();
  }

  return { pending: pending?.accountId === accountId ? pending : null, finish, close };
}

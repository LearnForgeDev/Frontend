import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { accountSecurity } from '@/Endpoints/AccountSecurity/accountSecurity';
import type { AccountAction, AccountMethod, EmailCompletion, OAuthProvider } from '@/Endpoints/AccountSecurity/accountSecurity.type';
import { validateNewPassword } from '@/Services/Auth/validation/auth.validation';
import type { SecurityAction, SecurityReturn } from '../accountSecurity.navigation.type';
import { OAUTH_PROVIDERS } from '../accountSecurity.const';
import { redirectToProvider } from '../accountSecurity.navigation';
import { useAccountSecurityRequest } from './useAccountSecurityRequest';
import { useMethodAvailability } from './useMethodAvailability';
import type { SecurityDialogState } from './useSecurityMethods.type';

export function useSecurityMethods(accountId: string, initialReturn: SecurityReturn | null) {
  const { data: availability } = useMethodAvailability();
  const queryClient = useQueryClient();
  const methodsKey = ['account-security', 'methods', accountId] as const;
  const enabled = Boolean(availability && Object.values(availability).some((method) => method.signIn || method.enroll));
  const methods = useQuery({
    queryKey: methodsKey,
    queryFn: ({ signal }) => accountSecurity.getMethods(accountId, signal),
    enabled,
    retry: false,
  });
  const request = useAccountSecurityRequest();
  const [dialogState, setDialog] = useState<SecurityDialogState | null>(() =>
    initialReturn?.kind === 'confirmed' ? { action: initialReturn.action, phase: 'apply' } : null,
  );
  const dialog = dialogState?.action.kind === 'setPassword' && methods.data?.password ? null : dialogState;
  const [notice, setNotice] = useState(() => {
    if (initialReturn?.kind === 'updated') {
      return 'Способ входа подключён.';
    }
    if (initialReturn?.kind === 'cancelled') {
      return 'Подтверждение отменено.';
    }
    return '';
  });

  const connectedMethods = [...OAUTH_PROVIDERS, 'email' as const].filter((method) => methods.data?.[method]);

  const canConfirm = Boolean(methods.data?.password || connectedMethods.some((method) => availability?.[method]?.signIn));

  function canRemove(method: AccountMethod) {
    return Boolean(methods.data?.password || connectedMethods.some((other) => other !== method && availability?.[other]?.signIn));
  }

  const removalBlocked = connectedMethods.some((method) => !canRemove(method));

  function close() {
    if (!request.isPending) {
      setDialog(null);
      request.setError(null);
    }
  }

  function handlePasswordConflict({ status }: { status: number | undefined }) {
    if (status === 409) {
      setDialog(null);
      void queryClient.invalidateQueries({ queryKey: methodsKey });
    }
  }

  function start(action: AccountAction) {
    void request.run(async () => {
      setNotice('');
      const actionId = await accountSecurity.createAction(accountId, action);
      setDialog({ phase: 'proof', action: { kind: action.kind, method: action.method, actionId } });
    }, action.kind === 'setPassword' ? handlePasswordConflict : undefined);
  }

  function confirmPassword(action: SecurityAction, password: string) {
    void request.run(async () => {
      await accountSecurity.confirmPassword(action.actionId, password);
      setDialog({ phase: 'apply', action });
    });
  }

  function setPassword(actionId: string, password: string, confirmPassword: string) {
    const error = validateNewPassword(password, confirmPassword);
    if (error) {
      request.setError(error);
      return;
    }
    void request.run(async (isActive) => {
      const updated = await accountSecurity.setPassword(accountId, actionId, password, confirmPassword);
      if (isActive()) {
        queryClient.setQueryData(methodsKey, updated);
        setDialog(null);
        setNotice('Пароль добавлен.');
      }
    }, handlePasswordConflict);
  }

  function startProvider(action: SecurityAction, provider: OAuthProvider, intent: 'link' | 'reauth') {
    void request.run(async (isActive) => {
      const { authorizationUrl, flowId } = await accountSecurity.startOAuth(provider, { intent, actionId: action.actionId });
      if (isActive()) {
        redirectToProvider(provider, authorizationUrl, { kind: 'profile', flowId, accountId, action });
      }
    });
  }

  function finishEmail(action: SecurityAction, result: EmailCompletion) {
    if (result.kind === 'confirmed' && action.actionId === result.actionId) {
      setDialog({ phase: 'apply', action });
      return;
    }
    if (result.kind === 'methodsUpdated') {
      setDialog(null);
      setNotice('Адрес подтверждён.');
      void queryClient.invalidateQueries({ queryKey: methodsKey });
      return;
    }
    throw new Error('Unexpected account security response');
  }

  function remove(action: SecurityAction) {
    void request.run(async () => {
      const updated = await accountSecurity.removeMethod(action.actionId);
      queryClient.setQueryData(methodsKey, updated);
      setDialog(null);
      setNotice('Способ входа отключён.');
    });
  }

  return { availability, methods, enabled, dialog, notice, error: request.error, isPending: request.isPending,
    start, close, confirmPassword, setPassword, startProvider, finishEmail, remove, canConfirm, canRemove, removalBlocked };
}

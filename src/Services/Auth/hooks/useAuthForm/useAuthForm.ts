import { useState, type FormEvent } from 'react';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { authEndpoints } from '@/Endpoints';
import { normalizeRestoredSession } from '@/Endpoints/auth/utils';
import { assertSignInOwner } from '@/Services/AccountSecurity/hooks/useInstallSignIn';
import { startRegistrationEmail } from '@/Services/AccountSecurity/hooks/useRegistrationEmail';
import { useUser } from '@/Services/Auth/hooks/useUser';
import { useToast } from '@/Storage/useToastStore';
import { readStoredSessionOwner } from '@/Storage/useGlobalContext/useGlobalContext.utils';
import { getAuthErrorMessage } from '../../contexts/AuthFlowContext.utils';
import { AUTH_ERROR_MESSAGES } from '../../contexts/AuthFlowContext.const';
import { getAuthPath, getRedirectPath } from '../../Pages/AuthLayout/AuthLayout.utils';
import { AUTH_RETURN_PARAM } from '../../Pages/AuthLayout/AuthLayout.const';
import { validateAuthForm } from '../../validation/auth.validation';
import { storePasswordCredential } from '../../auth.credentials';
import { AUTH_FORM_MUTATION_KEY, AUTH_VALIDATION_MESSAGES, INITIAL_AUTH_FORM } from './useAuthForm.const';
import type { AuthFormState, AuthMode } from './useAuthForm.type';

function readTextField(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value : '';
}

export function useAuthForm() {
  const location = useLocation();
  const mode: AuthMode = location.pathname === '/auth/register' ? 'register' : 'login';
  const [form, setForm] = useState<AuthFormState>(INITIAL_AUTH_FORM);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setUser } = useUser();
  const { error: showErrorToast } = useToast();
  const redirectPath = getRedirectPath({ fromLocation: searchParams.get(AUTH_RETURN_PARAM) });
  const client = useQueryClient();
  const mutationFilters = { mutationKey: AUTH_FORM_MUTATION_KEY, exact: true };
  const isPending = useIsMutating(mutationFilters) > 0;
  const mutation = useMutation({
    mutationKey: AUTH_FORM_MUTATION_KEY,
    networkMode: 'always',
    mutationFn: async ({ values }: { values: AuthFormState; owner: string | null; address: string }) => {
      const result = await authEndpoints[mode](values);
      const identity = normalizeRestoredSession(result);
      if (!identity) {
        throw new Error(AUTH_ERROR_MESSAGES[mode]);
      }
      return identity;
    },
    onSuccess: (identity, { values, owner, address }) => {
      assertSignInOwner(owner);
      storePasswordCredential(values);
      setUser(identity);
      if (address) {
        void startRegistrationEmail(identity.userPublicId, address, values.password);
        navigate(getAuthPath('register', redirectPath), { replace: true });
        return;
      }
      navigate(redirectPath, { replace: true });
    },
    onError: (error) => showErrorToast(getAuthErrorMessage(error, mode)),
  });

  const setField = (field: keyof AuthFormState, value: string) => {
    if (isPending) {
      return;
    }
    setForm((previous) => ({ ...previous, [field]: value }));
    setValidationError(null);
    mutation.reset();
  };

  const submitForm = (element: HTMLFormElement) => {
    if (client.isMutating(mutationFilters) > 0) {
      return;
    }
    const data = new FormData(element);
    const submittedForm = {
      name: readTextField(data.get('name')),
      password: readTextField(data.get('password')),
      confirmPassword: readTextField(data.get('confirmPassword')),
    };
    setForm(submittedForm);
    const error = validateAuthForm(mode, submittedForm);
    setValidationError(error);
    if (error) {
      return;
    }
    const email = mode === 'register' ? element.elements.namedItem('email') : null;
    if (email instanceof HTMLInputElement && !email.reportValidity()) {
      return;
    }
    const address = email instanceof HTMLInputElement ? email.value.trim() : '';
    mutation.mutate({ values: submittedForm, owner: readStoredSessionOwner(), address });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitForm(event.currentTarget);
  };

  const confirmationError = validationError === AUTH_VALIDATION_MESSAGES.mismatch;
  return {
    ...form,
    setField,
    handleSubmit,
    submitForm,
    isLoading: isPending,
    confirmationError,
    error: confirmationError ? null : validationError ?? (mutation.error ? getAuthErrorMessage(mutation.error, mode) : null),
    alternatePath: getAuthPath(mode === 'login' ? 'register' : 'login', redirectPath),
  };
}

import AuthFrame from '../../components/AuthFrame/AuthFrame';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { EmailCodeForm } from '@/Services/AccountSecurity/components/EmailCodeForm/EmailCodeForm';
import { useRegistrationEmail } from '@/Services/AccountSecurity/hooks/useRegistrationEmail';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { useHasValidSession } from '../../hooks/useHasValidSession';
import { AuthFlowProvider } from '../../contexts/AuthFlowContext';
import { getRedirectPath } from './AuthLayout.utils';
import { AUTH_RETURN_PARAM } from './AuthLayout.const';

export default function AuthLayout() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const hasValidSession = useHasValidSession();
  const { pending, finish, close } = useRegistrationEmail();

  if (hasValidSession && pending && location.pathname === '/auth/register') {
    return <AuthFrame>
      <Stack spacing={2}>
        <Typography variant="h5" component="h1">Аккаунт создан</Typography>
        {pending.status === 'sent' ? (
          <EmailCodeForm
            kind="fixedAddress"
            initialChallenge={pending.challenge}
            sendLabel="Отправить код"
            startInput={() => ({ purpose: 'setEmail', actionId: pending.actionId })}
            onComplete={finish}
            onCancel={close}
            cancelLabel="Подтвердить позже"
          />
        ) : <>
          {pending.status === 'sending' ? <Typography role="status">Отправляем код на почту…</Typography> : (
            <Alert severity="warning">Не удалось отправить код. Войти можно по имени и паролю. Подтвердите почту позже в разделе «Безопасность» профиля.</Alert>
          )}
          <Button type="button" onClick={close}>Продолжить без подтверждения</Button>
        </>}
      </Stack>
    </AuthFrame>;
  }

  if (hasValidSession) {
    return <Navigate to={getRedirectPath({ fromLocation: searchParams.get(AUTH_RETURN_PARAM) })} replace />;
  }

  return (
    <AuthFlowProvider key={location.pathname}>
      <AuthFrame>
        <Outlet />
      </AuthFrame>
    </AuthFlowProvider>
  );
}

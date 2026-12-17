import { useId, useState } from 'react';
import { Alert, Button, Dialog, DialogContent, DialogTitle, Divider, Stack } from '@mui/material';
import { OAUTH_PROVIDERS, PROVIDER_NAMES } from '../../accountSecurity.const';
import { useAlternateSignIn } from '../../hooks/useAlternateSignIn';
import { useMethodAvailability } from '../../hooks/useMethodAvailability';
import { EmailCodeForm } from '../EmailCodeForm/EmailCodeForm';
import type { AlternateSignInProps } from './AlternateSignIn.type';

export function AlternateSignIn({ mode, disabled }: AlternateSignInProps) {
  const { data: availability } = useMethodAvailability();
  const flow = useAlternateSignIn();
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailPending, setEmailPending] = useState(false);
  const dialogTitle = useId();
  const providers = OAUTH_PROVIDERS.filter((provider) => mode === 'login'
    ? availability?.[provider]?.signIn
    : availability?.[provider]?.signIn && availability[provider].enroll);
  const hasEmail = mode === 'login' && availability?.email?.signIn;
  if (!providers.length && !hasEmail) {
    return null;
  }

  function closeEmail() {
    if (!emailPending) {
      setEmailOpen(false);
    }
  }

  return (
    <Stack spacing={1.5} sx={{ mt: 2 }} aria-busy={flow.isPending}>
      <Divider>Другие способы входа</Divider>
      {flow.error && <Alert severity="error">{flow.error}</Alert>}
      {providers.map((provider) => (
        <Button
          key={provider}
          type="button"
          variant="outlined"
          disabled={disabled || flow.isPending}
          onClick={() => flow.startProvider(provider)}
        >
          {mode === 'login' ? 'Войти с ' : 'Зарегистрироваться с '}{PROVIDER_NAMES[provider]}
        </Button>
      ))}
      {hasEmail && <Button type="button" disabled={disabled || flow.isPending} onClick={() => setEmailOpen(true)}>
        Войти по коду из письма
      </Button>}
      {hasEmail && <Dialog open={emailOpen} fullWidth maxWidth="xs" onClose={closeEmail} aria-labelledby={dialogTitle}>
        <DialogTitle id={dialogTitle}>Вход по коду из письма</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <EmailCodeForm
              kind="signIn"
              startInput={(email) => ({ purpose: 'signIn', email, returnTo: flow.returnTo })}
              onComplete={flow.finishEmail}
              onCancel={closeEmail}
              onPendingChange={setEmailPending}
            />
          </Stack>
        </DialogContent>
      </Dialog>}
    </Stack>
  );
}

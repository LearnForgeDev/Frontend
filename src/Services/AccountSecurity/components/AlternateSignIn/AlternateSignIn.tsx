import { useId, useState } from 'react';
import { Alert, Button, Dialog, DialogContent, DialogTitle, Divider, Stack } from '@mui/material';
import { OAUTH_PROVIDERS } from '../../accountSecurity.const';
import { useAlternateSignIn } from '../../hooks/useAlternateSignIn';
import { useMethodAvailability } from '../../hooks/useMethodAvailability';
import { EmailCodeForm } from '../EmailCodeForm/EmailCodeForm';
import { ProviderButtons } from '../ProviderButtons/ProviderButtons';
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
  const hasEmail = availability?.email?.signIn;
  if (!providers.length && !hasEmail) {
    return null;
  }

  function closeEmail() {
    if (!emailPending) {
      setEmailOpen(false);
    }
  }

  return (
    <Stack
      spacing={2}
      aria-busy={flow.isPending}
      sx={{ '& .MuiDivider-root': { typography: 'body2', color: 'var(--app-text-muted)' } }}
    >
      <Divider>Войти с помощью</Divider>
      {flow.error && <Alert severity="error">{flow.error}</Alert>}
      <ProviderButtons
        providers={providers}
        intent={mode}
        disabled={disabled || flow.isPending}
        onSelect={flow.startProvider}
      />
      {hasEmail && <Button type="button" variant="outlined" disabled={disabled || flow.isPending} onClick={() => setEmailOpen(true)}>
        Войти по коду из письма
      </Button>}
      {mode === 'register' && <Divider>или</Divider>}
      {hasEmail && <Dialog open={emailOpen} fullWidth maxWidth="xs" onClose={closeEmail} aria-labelledby={dialogTitle}>
        <DialogTitle id={dialogTitle}>Вход по коду из письма</DialogTitle>
        <DialogContent
          onSubmit={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.stopPropagation();
            }
          }}
        >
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

import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Alert, Button, Dialog, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import { ACCOUNT_METHOD_NAMES, OAUTH_PROVIDERS, PROVIDER_NAMES } from '../../accountSecurity.const';
import { EmailCodeForm } from '../EmailCodeForm/EmailCodeForm';
import type { SecurityActionDialogProps } from './SecurityActionDialog.type';

export function SecurityActionDialog({ state, methods, flow }: SecurityActionDialogProps) {
  const titleId = useId();
  const passwordId = useId();
  const [proofChoice, setProofChoice] = useState<'password' | 'email' | null>(null);
  const [emailPending, setEmailPending] = useState(false);
  const { action, phase } = state;
  const provider = action.method === 'email' ? null : action.method;
  const emailProof = phase === 'proof' && proofChoice === 'email';
  const emailEnrollment = phase === 'apply' && action.kind === 'setEmail';

  function confirmPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('password');
    if (typeof value === 'string' && value) {
      flow.confirmPassword(action, value);
    }
  }

  function close() {
    if (!emailPending) {
      flow.close();
    }
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={close}
      aria-labelledby={titleId}
    >
      <DialogTitle id={titleId}>{phase === 'proof' ? 'Подтвердите действие' : ACCOUNT_METHOD_NAMES[action.method]}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }} aria-busy={flow.isPending}>
          {flow.error && <Alert severity="error">{flow.error}</Alert>}
          {phase === 'proof' && !proofChoice && <>
            <Typography variant="body2">Выберите подключённый способ входа для подтверждения.</Typography>
            {methods.password && <Button type="button" disabled={flow.isPending} onClick={() => setProofChoice('password')}>
              Подтвердить паролем
            </Button>}
            {methods.email && flow.availability?.email?.signIn && <Button type="button" disabled={flow.isPending} onClick={() => setProofChoice('email')}>
              Подтвердить кодом из письма
            </Button>}
            {OAUTH_PROVIDERS.filter((item) => methods[item] && flow.availability?.[item]?.signIn).map((item) => (
              <Button key={item} type="button" disabled={flow.isPending} onClick={() => flow.startProvider(action, item, 'reauth')}>
                Подтвердить через {PROVIDER_NAMES[item]}
              </Button>
            ))}
          </>}
          {phase === 'proof' && proofChoice === 'password' && (
            <Stack component="form" method="post" spacing={2} onSubmit={confirmPassword}>
              <TextField id={passwordId} name="password" type="password" autoComplete="current-password" label="Пароль" required fullWidth />
              <Button type="submit" variant="contained" disabled={flow.isPending}>Подтвердить</Button>
              <Button type="button" disabled={flow.isPending} onClick={() => setProofChoice(null)}>Другой способ</Button>
            </Stack>
          )}
          {emailProof && <EmailCodeForm
            kind="fixedAddress"
            sendLabel="Отправить код на подтверждённый адрес"
            startInput={() => ({ purpose: 'reauth', actionId: action.actionId })}
            onComplete={(result) => flow.finishEmail(action, result)}
            onCancel={close}
            onPendingChange={setEmailPending}
          />}
          {emailEnrollment && <EmailCodeForm
            kind="fixedAddress"
            sendLabel="Отправить код на новый адрес"
            startInput={() => ({ purpose: 'setEmail', actionId: action.actionId })}
            onComplete={(result) => flow.finishEmail(action, result)}
            onCancel={close}
            onPendingChange={setEmailPending}
          />}
          {phase === 'apply' && action.kind === 'link' && provider && (
            <Button type="button" variant="contained" disabled={flow.isPending} onClick={() => flow.startProvider(action, provider, 'link')}>
              Подключить {PROVIDER_NAMES[provider]}
            </Button>
          )}
          {phase === 'apply' && action.kind === 'remove' && <>
            <Typography variant="body2">Отключить этот способ входа для вашего аккаунта?</Typography>
            <Button type="button" variant="contained" disabled={flow.isPending} onClick={() => flow.remove(action)}>
              Отключить способ входа
            </Button>
          </>}
          {!emailProof && !emailEnrollment && <Button type="button" disabled={flow.isPending} onClick={flow.close}>Отмена</Button>}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Alert, Button, Dialog, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import PasswordField from '@/Services/Auth/Components/PasswordField';
import { MIN_PASSWORD_LENGTH } from '@/Services/Auth/validation/auth.validation';
import { ACCOUNT_METHOD_NAMES, OAUTH_PROVIDERS, PROVIDER_NAMES } from '../../accountSecurity.const';
import { EmailCodeForm } from '../EmailCodeForm/EmailCodeForm';
import { ProviderButtons } from '../ProviderButtons/ProviderButtons';
import type { SecurityActionDialogProps } from './SecurityActionDialog.type';

export function SecurityActionDialog({ state, methods, flow }: SecurityActionDialogProps) {
  const titleId = useId();
  const passwordId = useId();
  const [proofChoice, setProofChoice] = useState<'password' | 'email' | null>(null);
  const [emailPending, setEmailPending] = useState(false);
  const { action, phase } = state;
  const provider = action.method === 'email' || action.method === 'password' ? null : action.method;
  const proofProviders = OAUTH_PROVIDERS.filter((item) => methods[item] && flow.availability?.[item]?.signIn);
  const canConfirmEmail = methods.email && flow.availability?.email?.signIn;
  const actionTitle = action.kind === 'link' && provider ? `Подключить ${PROVIDER_NAMES[provider]}` : ACCOUNT_METHOD_NAMES[action.method];
  const emailProof = phase === 'proof' && proofChoice === 'email';
  const emailEnrollment = phase === 'apply' && action.kind === 'setEmail';

  function confirmPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('password');
    if (typeof value === 'string' && value) {
      flow.confirmPassword(action, value);
    }
  }

  function setPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = form.get('password');
    const confirmation = form.get('confirmPassword');
    if (typeof password === 'string' && typeof confirmation === 'string') {
      flow.setPassword(action.actionId, password, confirmation);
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
      <DialogTitle id={titleId} sx={{ fontWeight: 800 }}>{phase === 'proof' ? 'Подтвердите действие' : actionTitle}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }} aria-busy={flow.isPending}>
          {flow.error && <Alert severity="error">{flow.error}</Alert>}
          {phase === 'proof' && !proofChoice && <>
            <Typography variant="body2" color="text.secondary">
              {action.kind === 'setPassword' && !canConfirmEmail
                ? 'Чтобы добавить пароль, войдите через подключённый сервис.'
                : 'Выберите подключённый способ входа для подтверждения.'}
            </Typography>
            {methods.password && <Button type="button" disabled={flow.isPending} onClick={() => setProofChoice('password')}>
              Подтвердить паролем
            </Button>}
            {canConfirmEmail && <Button type="button" disabled={flow.isPending} onClick={() => setProofChoice('email')}>
              Подтвердить кодом из письма
            </Button>}
            <ProviderButtons
              providers={proofProviders}
              intent="reauth"
              disabled={flow.isPending}
              onSelect={(item) => flow.startProvider(action, item, 'reauth')}
            />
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
          {phase === 'apply' && action.kind === 'setPassword' && (
            <Stack component="form" method="post" spacing={2} onSubmit={setPassword}>
              <PasswordField
                label="Новый пароль"
                name="password"
                autoComplete="new-password"
                disabled={flow.isPending}
                helperText={`Не менее ${MIN_PASSWORD_LENGTH} символов, хотя бы одна буква и одна цифра.`}
                toggleTestId="security-password-toggle"
              />
              <PasswordField
                label="Подтвердите пароль"
                name="confirmPassword"
                autoComplete="new-password"
                disabled={flow.isPending}
                toggleTestId="security-confirmation-toggle"
              />
              <Button type="submit" variant="contained" disabled={flow.isPending}>Сохранить пароль</Button>
            </Stack>
          )}
          {phase === 'apply' && action.kind === 'link' && provider && <>
            <Typography variant="body2" color="text.secondary">
              Войдите в {PROVIDER_NAMES[provider]}, чтобы связать его с этим аккаунтом.
            </Typography>
            <ProviderButtons
              providers={[provider]}
              intent="link"
              disabled={flow.isPending}
              onSelect={(item) => flow.startProvider(action, item, 'link')}
            />
          </>}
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

import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { useEmailCode } from '../../hooks/useEmailCode';
import type { EmailCodeFormProps } from './EmailCodeForm.type';

export function EmailCodeForm(props: EmailCodeFormProps) {
  const [email, setEmail] = useState('');
  const emailId = useId();
  const codeId = useId();
  const codeInput = useRef<HTMLInputElement>(null);
  const flow = useEmailCode(props.startInput, props.onComplete, props.initialChallenge);
  const { challengeId, error, exhausted, isPending, waitSeconds } = flow;
  const { onPendingChange } = props;

  useEffect(() => onPendingChange?.(isPending), [isPending, onPendingChange]);

  useEffect(() => {
    if (challengeId && codeInput.current) {
      codeInput.current.focus();
    }
  }, [challengeId]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = fields.get(challengeId ? 'code' : 'email');
    const input = typeof value === 'string' ? value.trim() : '';
    if (challengeId) {
      void flow.verify(input);
    } else {
      void flow.send(input);
    }
  }

  return (
    <Stack component="form" method="post" onSubmit={submit} spacing={2} aria-busy={isPending}>
      {props.kind === 'signIn' && <TextField
        id={emailId}
        name="email"
        label="Электронная почта"
        type="email"
        autoComplete="email"
        required
        fullWidth
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        slotProps={{ htmlInput: { readOnly: Boolean(challengeId) || isPending } }}
      />}
      {challengeId && <>
        <Typography role="status" variant="body2">
          {props.kind === 'signIn' ? 'Если адрес подтверждён в LearnForge, на него придёт код.' : 'Проверьте почту и введите код из письма.'}
        </Typography>
        <TextField
          key={challengeId}
          id={codeId}
          inputRef={codeInput}
          name="code"
          label="Код из письма"
          autoComplete="one-time-code"
          required
          fullWidth
          slotProps={{ htmlInput: { inputMode: 'numeric', readOnly: isPending || exhausted } }}
        />
      </>}
      {error && <Alert severity="error">{error}</Alert>}
      <Button type="submit" variant="contained" disabled={isPending || (challengeId ? exhausted : waitSeconds > 0)}>
        {challengeId ? 'Подтвердить код' : props.kind === 'signIn' ? 'Получить код' : props.sendLabel}
      </Button>
      {challengeId && <Button
        type="button"
        disabled={isPending || waitSeconds > 0}
        onClick={() => void flow.send(email.trim())}
      >
        {waitSeconds > 0 ? 'Отправить снова через ' + waitSeconds + ' с' : 'Отправить код снова'}
      </Button>}
      {!challengeId && waitSeconds > 0 && <Typography variant="body2">
        Запросить код снова можно через {waitSeconds} с.
      </Typography>}
      {challengeId && props.kind === 'signIn' && <Button type="button" disabled={isPending} onClick={flow.reset}>
        Изменить адрес
      </Button>}
      <Button type="button" disabled={isPending} onClick={props.onCancel}>{props.cancelLabel ?? 'Отмена'}</Button>
    </Stack>
  );
}

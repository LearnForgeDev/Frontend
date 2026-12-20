import { useEffect, useId, useRef } from 'react';
import type { FormEvent } from 'react';
import { Alert, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useLocation } from 'react-router-dom';
import { OAUTH_PROVIDERS, PROVIDER_NAMES, SECURITY_UNAVAILABLE } from '../../accountSecurity.const';
import { readSecurityReturn } from '../../accountSecurity.navigation';
import { useSecurityMethods } from '../../hooks/useSecurityMethods';
import { SecurityActionDialog } from '../SecurityActionDialog/SecurityActionDialog';

export function SecuritySection({ accountId, userName }: { accountId: string; userName?: string }) {
  const location = useLocation();
  const flow = useSecurityMethods(accountId, readSecurityReturn(location.state, accountId));
  const section = useRef<HTMLElement>(null);
  const emailId = useId();
  const titleId = useId();
  const methods = flow.methods.data;
  const focusSection = flow.enabled && location.hash === '#security' && !flow.dialog;

  useEffect(() => {
    if (focusSection) {
      section.current?.focus();
    }
  }, [focusSection]);

  if (!flow.enabled) {
    return null;
  }

  function startEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('email');
    if (typeof value === 'string' && value.trim()) {
      flow.start({ kind: 'setEmail', method: 'email', email: value.trim() });
    }
  }

  return (
    <Paper ref={section} id="security" component="section" tabIndex={-1} aria-labelledby={titleId} elevation={0} sx={{ p: 2, scrollMarginTop: 16 }}>
      <Stack spacing={2}>
        <Typography id={titleId} component="h2" variant="h6">Безопасность</Typography>
        {flow.notice && <Alert severity="info" role="status">{flow.notice}</Alert>}
        {!flow.dialog && flow.error && <Alert severity="error">{flow.error}</Alert>}
        {flow.methods.isPending && <Typography role="status">Загружаем способы входа…</Typography>}
        {flow.methods.isError && <Alert
          severity="error"
          action={<Button type="button" onClick={() => void flow.methods.refetch()}>Повторить</Button>}
        >
          {SECURITY_UNAVAILABLE}
        </Alert>}
        {methods && <>
          {!flow.canConfirm && <Alert severity="warning">Подключённые способы входа временно недоступны. Подтвердить изменения пока нельзя.</Alert>}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' } }}>
            <Typography>{methods.password ? 'Пароль · Подключён' : 'Пароль · Не задан'}</Typography>
            {methods.password && userName && <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              Имя для входа — {userName}
            </Typography>}
            {!methods.password && <Button
              type="button"
              disabled={flow.isPending || !flow.canConfirm}
              onClick={() => flow.start({ kind: 'setPassword', method: 'password' })}
            >
              Добавить пароль
            </Button>}
          </Stack>
          {OAUTH_PROVIDERS.filter((provider) => methods[provider] || flow.availability?.[provider]?.enroll).map((provider) => (
            <Stack key={provider} direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' } }}>
              <Typography>{PROVIDER_NAMES[provider]} · {methods[provider] ? 'Подключён' : 'Можно подключить'}</Typography>
              <Button
                type="button"
                disabled={flow.isPending || !flow.canConfirm || (methods[provider] && !flow.canRemove(provider))}
                aria-label={(methods[provider] ? 'Отключить ' : 'Подключить ') + PROVIDER_NAMES[provider]}
                onClick={() => flow.start({ kind: methods[provider] ? 'remove' : 'link', method: provider })}
              >
                {methods[provider] ? 'Отключить' : 'Подключить'}
              </Button>
            </Stack>
          ))}
          {(methods.email || flow.availability?.email?.enroll) && <Stack spacing={1.5}>
            <Typography>{methods.email ? 'Подтверждённая почта · ' + methods.email : 'Электронная почта не подтверждена'}</Typography>
            {methods.email && <Button
              type="button"
              disabled={flow.isPending || !flow.canRemove('email')}
              onClick={() => flow.start({ kind: 'remove', method: 'email' })}
              sx={{ alignSelf: 'start' }}
            >
              Отключить вход по почте
            </Button>}
            {flow.availability?.email?.enroll && (
              <Stack component="form" method="post" onSubmit={startEmail} spacing={1} direction={{ xs: 'column', sm: 'row' }}>
                <TextField
                  key={methods.email ?? 'unverified'}
                  id={emailId}
                  name="email"
                  type="email"
                  autoComplete="email"
                  label={methods.email ? 'Новый адрес' : 'Электронная почта'}
                  size="small"
                  required
                />
                <Button type="submit" variant="outlined" disabled={flow.isPending || !flow.canConfirm}>
                  {methods.email ? 'Изменить почту' : 'Подтвердить почту'}
                </Button>
              </Stack>
            )}
          </Stack>}
          {flow.canConfirm && flow.removalBlocked && <Typography variant="body2" color="text.secondary">
            Чтобы отключить последний доступный способ входа, сначала добавьте другой.
          </Typography>}
          {flow.dialog && (flow.canConfirm || flow.dialog.phase === 'apply') && <SecurityActionDialog key={flow.dialog.action.actionId} state={flow.dialog} methods={methods} flow={flow} />}
        </>}
      </Stack>
    </Paper>
  );
}

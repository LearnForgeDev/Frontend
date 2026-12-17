import type { FormEvent } from 'react';
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { SECURITY_PROFILE_PATH } from './accountSecurity.const';
import { useOAuthCompletion } from './hooks/useOAuthCompletion';

export default function OAuthCompletionPage() {
  const flow = useOAuthCompletion();

  function submitSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get('name');
    flow.signUp(typeof name === 'string' ? name.trim() : '');
  }

  return (
    <Box component="main" sx={{ maxWidth: 480, mx: 'auto', p: 2, mt: { xs: 3, sm: 8 } }}>
      <Paper sx={{ p: { xs: 2, sm: 4 } }}>
        {flow.signupPath && <Stack component="form" method="post" spacing={2} onSubmit={submitSignup} aria-busy={flow.isSigningUp}>
          <Typography component="h1" variant="h5">Создать аккаунт LearnForge</Typography>
          <TextField
            id="provider-signup-name"
            name="name"
            label="Имя пользователя"
            autoComplete="username"
            required
            fullWidth
            slotProps={{ htmlInput: { readOnly: flow.isSigningUp } }}
          />
          {flow.signupError && <Alert severity="error">{flow.signupError}</Alert>}
          <Button type="submit" variant="contained" disabled={flow.isSigningUp}>Создать аккаунт</Button>
          <Typography variant="body2">Уже есть аккаунт? Подключите новый способ входа в разделе «Безопасность» профиля.</Typography>
          <Button component={Link} to={flow.signupPath} disabled={flow.isSigningUp} onClick={flow.cancelSignup}>
            Войти в существующий аккаунт
          </Button>
        </Stack>}
        {flow.failure && <Stack spacing={2}>
          <Typography component="h1" variant="h5">Подтверждение входа</Typography>
          <Alert severity="warning">{flow.failure.message}</Alert>
          <Button component={Link} to={flow.failure.path}>
            {flow.failure.path === SECURITY_PROFILE_PATH ? 'Вернуться в профиль' : 'Вернуться ко входу'}
          </Button>
        </Stack>}
        {!flow.signupPath && !flow.failure && <Typography component="h1" variant="h5" role="status">
          Завершаем подтверждение…
        </Typography>}
      </Paper>
    </Box>
  );
}

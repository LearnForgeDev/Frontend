import type { KeyboardEvent, MouseEvent } from 'react';
import { Box, Button, Link as MuiLink, Typography } from '@mui/material';
import { Link } from 'react-router-dom';

import { AlternateSignIn } from '@/Services/AccountSecurity/components/AlternateSignIn/AlternateSignIn';
import { useAuthFlow } from '../../hooks/useAuthFlow';
import LoginPanel from '../../components/LoginPanel/LoginPanel';
import * as S from './LoginPage.styles';

export default function LoginPage() {
  const { name, password, error, isLoading, setField, handleSubmit, submitForm, alternatePath } =
    useAuthFlow();
  function submitLogin(event: MouseEvent<HTMLButtonElement>) {
    const form = event.currentTarget.form;
    if (form) {
      submitForm(form);
    }
  }

  return (
    <>
    <Box
      component="form"
      method="post"
      onSubmit={handleSubmit}
      onKeyDown={(event: KeyboardEvent<HTMLFormElement>) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement && !event.nativeEvent.isComposing) {
          event.preventDefault();
          if (event.target.name === 'name') {
            event.currentTarget.querySelector<HTMLInputElement>('input[name="password"]')?.focus();
          } else {
            submitForm(event.currentTarget);
          }
        }
      }}
      noValidate
      sx={S.form}
    >
      <LoginPanel error={error} credentials={{ name, password, setField }} />
      <Button
        type="button"
        onClick={submitLogin}
        data-testid="auth-login-submit"
        variant="contained"
        size="large"
        fullWidth
        disabled={isLoading}
      >
        {isLoading ? 'Вход...' : 'Войти'}
      </Button>

      <Typography variant="body2" align="center" sx={S.linkText}>
        Нет аккаунта?{' '}
        <MuiLink component={Link} to={alternatePath} underline="hover">
          Зарегистрироваться
        </MuiLink>
      </Typography>
    </Box>
    <AlternateSignIn mode="login" disabled={isLoading} />
    </>
  );
}

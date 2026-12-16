import { Alert, Box, Typography } from '@mui/material';
import LoginField from '../../Components/LoginField';
import PasswordField from '../../Components/PasswordField';
import * as S from '../../Pages/LoginPage/LoginPage.styles';
import type { LoginPanelProps } from './LoginPanel.type';

export default function LoginPanel({ error, userName, retryUsername, credentials }: LoginPanelProps) {
  return (
    <>
      <Box sx={S.headingSx}>
        <Typography component="h1" sx={S.title}>
          {userName ? 'Разрешить доступ?' : 'С возвращением'}
        </Typography>
        <Typography sx={S.subtitle}>
          {userName ? <>Вы вошли как <strong>{userName}</strong>.</> : 'Войдите, чтобы продолжить работу.'}
        </Typography>
      </Box>
      {error && <Alert severity="error">{error}</Alert>}
      {!userName && (
        <>
          <LoginField
            label="Имя"
            name={credentials ? 'name' : 'username'}
            autoComplete="username"
            autoFocus={Boolean(credentials)}
            defaultValue={retryUsername}
            value={credentials?.name}
            onChange={event => credentials?.setField('name', event.target.value)}
          />
          <PasswordField
            label="Пароль"
            name="password"
            autoComplete="current-password"
            value={credentials?.password}
            onChange={event => credentials?.setField('password', event.target.value)}
          />
        </>
      )}
    </>
  );
}

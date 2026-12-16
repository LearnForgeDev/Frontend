import { createRoot } from 'react-dom/client';
import type { KeyboardEvent } from 'react';
import { Box, Button, Checkbox, CssBaseline, FormControlLabel, ThemeProvider, Typography } from '@mui/material';
import AppGlobalStyles from '../../Assets/globalStyles';
import { theme } from '../../Assets/theme';
import AuthFrame from './components/AuthFrame/AuthFrame';
import LoginPanel from './components/LoginPanel/LoginPanel';
import * as S from './Pages/LoginPage/LoginPage.styles';
import type { McpPageProps } from './McpPage.type';

function focusNext(event: KeyboardEvent<HTMLDivElement>) {
  const field = event.target;
  if (event.key === 'Enter' && event.repeat) {
    event.preventDefault();
    return;
  }
  if (event.key !== 'Enter' || event.nativeEvent.isComposing || !(field instanceof HTMLInputElement)) {
    return;
  }
  event.preventDefault();
  const next = field.name === 'username' ? 'input[name="password"]' : 'button[value="approve"]';
  event.currentTarget.querySelector<HTMLElement>(next)?.focus();
}

export default function McpPage({ clientName, userName, username, error, offersWrite, offline }: McpPageProps) {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppGlobalStyles />
      <AuthFrame>
        <Box sx={S.form} onKeyDown={focusNext}>
          <LoginPanel userName={userName} retryUsername={username} error={error} />
          <Box sx={{ display: 'grid', gap: 0.75, color: 'var(--app-text-muted)' }}>
            <Typography variant="body2">
              <strong><bdi>{clientName}</bdi></strong> запрашивает доступ на чтение ваших данных в LearnForge.
            </Typography>
            {offline && <Typography variant="body2">Доступ сохранится после закрытия этой страницы.</Typography>}
            {offersWrite && (
              <FormControlLabel
                control={<Checkbox name="write" value="true" />}
                label="Разрешить также изменение данных"
              />
            )}
            <Typography variant="body2">Доступ можно отозвать на странице подключений.</Typography>
          </Box>
          <Button type="submit" name="decision" value="approve" variant="contained" size="large" fullWidth>
            {userName ? 'Разрешить доступ' : 'Войти и разрешить доступ'}
          </Button>
          <Button type="submit" name="decision" value="deny" formNoValidate fullWidth>Отказать</Button>
        </Box>
      </AuthFrame>
    </ThemeProvider>
  );
}

const root = document.querySelector<HTMLElement>('#mcp-authorization > #mcp-root');
if (root?.dataset.clientName) {
  const { userName, username, error, offersWrite, offline } = root.dataset;
  createRoot(root).render(
    <McpPage
      clientName={root.dataset.clientName}
      userName={userName}
      username={username}
      error={error}
      offersWrite={offersWrite === 'true'}
      offline={offline === 'true'}
    />,
  );
}

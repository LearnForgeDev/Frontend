import { Alert, Box, Button, LinearProgress, Paper, Stack, Switch, Typography } from '@mui/material';
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined';
import { useNavigate } from 'react-router-dom';
import config from '@/config';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { useCallSettings, useSaveCallSettings } from './hooks/useCallSettings';

export default function SettingsPage() {
  const { school } = useCurrentSchool();
  const settings = useCallSettings(school?.schoolPublicId ?? '');
  const save = useSaveCallSettings(school?.schoolPublicId ?? '');
  const navigate = useNavigate();
  useHeader({
    title: 'Настройки школы',
    padded: true,
    back: { label: 'К подписке школы', onClick: () => navigate('/app/subscription') },
  });

  return <Paper variant="outlined" sx={{ width: '100%', maxWidth: 680, boxSizing: 'border-box', borderRadius: '20px', p: { xs: 2, sm: 3 } }}>
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, mb: 2 }}>
      <Box sx={{ display: 'grid', placeItems: 'center', p: 1, bgcolor: 'var(--app-primary-soft)', color: 'var(--app-primary-strong)', borderRadius: '12px' }}>
        <VideocamOutlinedIcon />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography component="h2" variant="h6" sx={{ fontWeight: 700 }}>Видеозвонки</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{school?.schoolName}</Typography>
      </Box>
    </Stack>
    {settings.isPending && <LinearProgress aria-label="Загружаем настройки звонков" />}
    {settings.isError && <Alert severity="error" action={
      <Button color="inherit" disabled={settings.isFetching} onClick={() => void settings.refetch()}>Повторить</Button>
    }>Не удалось загрузить настройки звонков.</Alert>}
    {settings.isSuccess && <>
      <Stack component="label" direction="row" sx={{ alignItems: 'center', gap: 2, justifyContent: 'space-between', cursor: 'pointer' }}>
        <Box component="span">
          <Typography component="span" id="allow-gifs-label" sx={{ fontWeight: 600 }}>Разрешить отправку GIF</Typography>
          <Typography component="span" sx={{ display: 'block' }} id="allow-gifs-description" variant="body2" color="text.secondary">
            {config.giphySdkKey ? 'Все участники смогут отправлять GIF в меню реакций во время звонков в этой школе.'
              : 'Настройка сохранится, но GIF станут доступны, только когда администратор сервиса подключит GIPHY.'}
          </Typography>
        </Box>
        <Switch checked={settings.data.allowGifs} disabled={save.isPending || settings.isFetching}
          onChange={event => save.mutate(event.target.checked)}
          slotProps={{ input: { role: 'switch', 'aria-labelledby': 'allow-gifs-label', 'aria-describedby': 'allow-gifs-description' } }} />
      </Stack>
      {save.isPending && <LinearProgress aria-label="Сохраняем настройки звонков" sx={{ mt: 2 }} />}
      {save.isError && <Alert severity="error" sx={{ mt: 2 }}>Не удалось подтвердить изменение. Проверьте настройку и попробуйте ещё раз.</Alert>}
    </>}
  </Paper>;
}

import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { useSchoolId } from '@/Services/Schools/hooks/useSchoolId';
import { Alert, Box, Typography, Button, Paper } from '@mui/material';
import { ClipLoader } from 'react-spinners';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import ErrorIcon from '@mui/icons-material/Error';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import HourglassTopRounded from '@mui/icons-material/HourglassTopRounded';
import CallsInviteDialog from './components/CallsInviteDialog/CallsInviteDialog';
import { useCallSession } from './hooks/useCallSession';
import { CALL_INVITE_LOADER_SIZE, CALL_LOADER_SIZE } from './hooks/useCallSession.const';
import { styles } from './CallsPage.styles';

export default function CallsPage() {
  const schoolPublicId = useSchoolId();
  const {
    pageRef, containerRef, activeRoom, activeCallTitle, isPending, callError, isPrepared, conference, waiting, presence,
    isFullscreen, toggleFullscreen, retry, close, invites, isInviteDialogOpen, openInvite,
    closeInvite, sendInvite, shareError, retryShare, sharing, statusError,
  } = useCallSession(schoolPublicId);

  const title = activeCallTitle || (activeRoom ? `Комната: ${activeRoom}` : 'Звонки');
  const requester = sharing.requests[0]?.participantUserPublicId;
  const actions = conference && <>
    {sharing.canRequest && <Button variant="outlined" size="small" disabled={sharing.isPending} onClick={sharing.request}>
      Запросить показ экрана
    </Button>}
    <Button
      variant="outlined"
      size="small"
      startIcon={isFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
      data-testid="call-fullscreen" onClick={() => { void toggleFullscreen(); }}
    >
      {isFullscreen ? 'Свернуть' : 'На весь экран'}
    </Button>
    <Button
      variant="outlined"
      size="small"
      startIcon={invites.isPending ? <ClipLoader size={CALL_INVITE_LOADER_SIZE} color="var(--app-primary)" /> : <PersonAddIcon />}
      disabled={invites.isDisabled || !activeRoom}
      data-testid="call-invite-open" onClick={openInvite}
    >
      Пригласить
    </Button>
  </>;
  useHeader({ title, actions: !isFullscreen && actions });

  return (
    <Box ref={pageRef} sx={styles.container}>
      {shareError && <Alert severity="warning" action={<Button onClick={retryShare}>Повторить</Button>}>Не удалось подготовить ссылку на звонок.</Alert>}
      {presence && <Alert severity="warning" action={presence.expired ? <Button onClick={retry}>Войти заново</Button> : undefined}>
        {presence.expired ? 'Сеанс преподавателя истёк. Подключитесь снова, чтобы начать занятие.' : 'Ученики пока не могут войти. Восстанавливаем соединение…'}
      </Alert>}
      {waiting && <Paper variant="outlined" sx={styles.emptyCard} role="status">
        <HourglassTopRounded color="primary" sx={styles.errorIcon} />
        <Typography variant="h6" sx={styles.emptyTitle}>Ждём преподавателя</Typography>
        <Typography variant="body2" color="text.secondary">
          Когда преподаватель войдёт, вы подключитесь автоматически. Микрофон и камера будут выключены.
        </Typography>
        <Button onClick={close}>Прекратить ожидание</Button>
      </Paper>}
      {isPending && (
        <Box sx={styles.loadingBox}>
          <ClipLoader color="var(--app-primary)" size={CALL_LOADER_SIZE} />
          <Typography variant="h6" color="text.secondary">
            Подключение к звонку...
          </Typography>
        </Box>
      )}

      {!isPending && callError && (
        <Paper sx={styles.errorCard}>
          <ErrorIcon color="error" sx={styles.errorIcon} />
          <Typography variant="h6" color="error">
            Не удалось войти в звонок
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {callError}
          </Typography>
          <Box sx={styles.errorActions}>
            <Button
              variant="contained"
              data-testid="call-retry" onClick={retry}
            >
              Попробовать снова
            </Button>
            <Button
              variant="outlined"
              data-testid="call-close" onClick={close}
            >
              Закрыть
            </Button>
          </Box>
        </Paper>
      )}

      {!activeRoom && (
        <Paper sx={styles.emptyCard}>
          <Typography variant="h6" sx={styles.emptyTitle}>
            Звонок не выбран
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Откройте занятие в расписании или перейдите по ссылке приглашения.
          </Typography>
        </Paper>
      )}

      {isPrepared && (
        <Box sx={styles.callLayout}>
          {isFullscreen && <Box sx={styles.fullscreenToolbar}>
            <Typography variant="subtitle1" sx={styles.callTitle}>{title}</Typography>
            <Box sx={styles.callActions}>{actions}</Box>
          </Box>}
          {statusError && <Alert severity="warning">Не удалось проверить присутствие преподавателя. Повторяем попытку…</Alert>}
          {sharing.error && <Alert severity="warning" action={<Button onClick={sharing.retry}>Повторить</Button>}>{sharing.error}</Alert>}
          {requester && <Alert severity="info" sx={{ flexWrap: 'wrap' }} action={<Box>
            <Button size="small" disabled={sharing.isPending} onClick={() => sharing.approve(requester)}>Разрешить</Button>
            <Button size="small" disabled={sharing.isPending} onClick={() => sharing.reject(requester)}>Отклонить</Button>
          </Box>}>
            {invites.recipients.find(member => member.userPublicId === requester)?.displayName ?? 'Ученик'} просит разрешить показ экрана.
          </Alert>}
          {sharing.status === 'rejected' && <Alert severity="info">Преподаватель отклонил запрос на показ экрана.</Alert>}
          {sharing.status === 'pending' && <Alert severity="info">Запрос отправлен. Ждём разрешения преподавателя.</Alert>}
          {sharing.canShare && !conference?.access.permissions.canShareScreen &&
            <Alert severity="success" action={<Button onClick={retry}>Переподключиться</Button>}>
              Показ экрана разрешён. Переподключитесь, чтобы начать показ.
            </Alert>}
          <Box ref={containerRef} sx={styles.jitsiContainer} />
          {!conference && <Box sx={styles.connecting}>
            <Typography role="status">Подключение к звонку…</Typography>
            <Button color="inherit" onClick={close}>Отмена</Button>
          </Box>}
          <CallsInviteDialog
            open={isInviteDialogOpen}
            recipients={invites.recipients}
            isPending={invites.isPending}
            onClose={closeInvite}
            onInvite={sendInvite}
          />
        </Box>
      )}
    </Box>
  );
}

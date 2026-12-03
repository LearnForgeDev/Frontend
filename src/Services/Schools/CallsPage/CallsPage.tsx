import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { useSchoolId } from '@/Services/Schools/hooks/useSchoolId';
import { Alert, Box, Typography, Button, Paper } from '@mui/material';
import { ClipLoader } from 'react-spinners';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import ErrorIcon from '@mui/icons-material/Error';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import CallsInviteDialog from './components/CallsInviteDialog/CallsInviteDialog';
import { useCallSession } from './hooks/useCallSession';
import { CALL_INVITE_LOADER_SIZE, CALL_LOADER_SIZE } from './hooks/useCallSession.const';
import { styles } from './CallsPage.styles';

export default function CallsPage() {
  const schoolPublicId = useSchoolId();
  const {
    pageRef, containerRef, activeRoom, activeCallTitle, isPending, callError, isConnected,
    isFullscreen, toggleFullscreen, retry, close, invites, isInviteDialogOpen, openInvite,
    closeInvite, sendInvite, shareError, retryShare,
  } = useCallSession(schoolPublicId);

  const title = activeCallTitle || (activeRoom ? `Комната: ${activeRoom}` : 'Звонки');
  const actions = isConnected && <>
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

      {!isPending && !callError && !isConnected && (
        <Paper sx={styles.emptyCard}>
          <Typography variant="h6" sx={styles.emptyTitle}>
            Звонок не выбран
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Создайте конференцию в чате или откройте ссылку приглашения.
          </Typography>
        </Paper>
      )}

      {!isPending && isConnected && (
        <Box sx={styles.callLayout}>
          {isFullscreen && <Box sx={styles.fullscreenToolbar}>
            <Typography variant="subtitle1" sx={styles.callTitle}>{title}</Typography>
            <Box sx={styles.callActions}>{actions}</Box>
          </Box>}
          <Box ref={containerRef} sx={styles.jitsiContainer} />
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

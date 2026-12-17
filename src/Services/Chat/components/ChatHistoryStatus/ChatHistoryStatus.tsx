import { Alert, Button, Typography } from '@mui/material';
import type { useChatMessages } from '../../hooks/useChatMessages/useChatMessages';

export default function ChatHistoryStatus({ updating, failed, empty, retry }: ReturnType<typeof useChatMessages>['historyStatus']) {
  if (updating) {
    return <Typography role="status" variant="body2" color="text.secondary" align="center" sx={{ py: 1 }}>Загружаем сообщения…</Typography>;
  }
  if (failed) {
    return <Alert severity="warning" action={<Button size="small" color="inherit" onClick={retry}>Повторить</Button>}>
      Не удалось загрузить сообщения
    </Alert>;
  }
  return empty ? <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 2 }}>Сообщений пока нет</Typography> : null;
}

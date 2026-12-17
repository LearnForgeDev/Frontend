import { Alert, Box, Button, Link, Skeleton, Stack, Typography } from '@mui/material';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { useHomeworkReviewQueue } from './hooks/useHomeworkReviewQueue';
import { HOMEWORK_STATUSES } from './homework.const';
import { formatHomeworkDate } from './homework.date';
import { styles } from './HomeworkPage.styles';

export default function HomeworkReviewQueuePage() {
  const { items, status, refresh } = useHomeworkReviewQueue();
  const navigate = useNavigate();
  useHeader({ title: 'На проверку', padded: true, back: { label: 'К домашним заданиям', onClick: () => navigate('/app/homework') } });

  return <Stack sx={styles.page}>
    {status === 'error' && <Alert severity={items.length ? 'warning' : 'error'}
      action={<Button color="inherit" onClick={() => void refresh()}>Повторить</Button>}>Не удалось обновить очередь проверки.</Alert>}
    {(status === 'idle' || status === 'loading') && !items.length && <Stack role="progressbar" aria-label="Загрузка работ на проверку" sx={styles.loading}>
      <Skeleton variant="rounded" height={72} animation={false} />
      <Skeleton variant="rounded" height={72} animation={false} />
    </Stack>}
    {status === 'ready' && !items.length && <Box sx={styles.empty}>
      <Typography component="h2" variant="h6">Нет работ на проверку</Typography>
      <Typography variant="body2" sx={styles.secondary}>Сданные работы появятся здесь.</Typography>
    </Box>}
    {!!items.length && <Box sx={styles.panel}>
      <Box component="ul" role="list" aria-label="Работы на проверку" sx={styles.list}>
        {items.map(item => {
          const submittedAt = formatHomeworkDate(item.submittedAtUtc);
          const to = `/app/homework/${encodeURIComponent(item.homeworkPublicId)}/attempts/${encodeURIComponent(item.attemptPublicId)}/review?from=review-queue`;
          return <Box component="li" key={item.attemptPublicId} sx={styles.item}>
            <Link component={RouterLink} to={to} underline="none" sx={styles.row}>
              <Box sx={styles.columns}>
                <Box sx={styles.assignment}>
                  <Typography component="span" sx={styles.title}>{item.studentName}</Typography>
                  <Typography component="span" variant="body2" sx={styles.description}>{item.homeworkTitle}</Typography>
                </Box>
                <Box sx={styles.assignment}>
                  <Typography component="span" variant="body2">{HOMEWORK_STATUSES[item.status]}</Typography>
                  {submittedAt && <Typography component="time" dateTime={item.submittedAtUtc} variant="caption" sx={styles.metrics}>{submittedAt}</Typography>}
                </Box>
              </Box>
              <ChevronRightRoundedIcon sx={styles.chevron} />
            </Link>
          </Box>;
        })}
      </Box>
    </Box>}
  </Stack>;
}

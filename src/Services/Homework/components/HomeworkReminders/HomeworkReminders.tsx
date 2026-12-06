import { Alert, Box, Button, Link, Stack, Typography } from '@mui/material';
import NotificationsNoneRoundedIcon from '@mui/icons-material/NotificationsNoneRounded';
import { Link as RouterLink } from 'react-router-dom';
import { formatHomeworkDate } from '../../homework.date';
import { useHomeworkFeed } from '../../hooks/useHomeworkFeed';

export default function HomeworkReminders() {
  const { items, status, refresh, attempts, userPublicId } = useHomeworkFeed('reminders');
  const submitted = new Set(Object.values(attempts)
    .filter(attempt => attempt.student.publicId === userPublicId && attempt.status !== 0)
    .map(attempt => attempt.homeworkPublicId));
  const reminders = items.filter(item => !submitted.has(item.homeworkPublicId));
  if (status === 'error') {
    return <Alert severity="warning" action={<Button color="inherit" onClick={() => void refresh()}>Повторить</Button>}>
      Не удалось загрузить напоминания о заданиях.
    </Alert>;
  }
  if (!reminders.length) {
    return null;
  }
  return <Stack component="section" aria-label="Напоминания о домашних заданиях" spacing={1}
    sx={{ p: 2, border: '1px solid var(--app-border)', borderRadius: '16px', backgroundColor: 'var(--app-surface)' }}>
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <NotificationsNoneRoundedIcon color="primary" />
      <Typography component="h2" sx={{ fontWeight: 800 }}>Скоро срок сдачи</Typography>
    </Stack>
    <Stack component="ul" spacing={1} sx={{ m: 0, pl: 4 }}>
      {reminders.map(item => {
        const deadline = formatHomeworkDate(item.deadlineUtc);
        return <Box component="li" key={item.homeworkPublicId}>
          <Link component={RouterLink} to={`/app/homework/${encodeURIComponent(item.homeworkPublicId)}`}
            underline="hover" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{item.homeworkTitle}</Link>
          {deadline && <Typography variant="body2" color="text.secondary">
            Сдать до <time dateTime={item.deadlineUtc}>{deadline}</time>
          </Typography>}
        </Box>;
      })}
    </Stack>
  </Stack>;
}

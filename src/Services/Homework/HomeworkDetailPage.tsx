import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { useCallback, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Avatar, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Paper, Stack, Typography } from '@mui/material';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { getStudentInitials } from '@/Services/Schools/StudentsPage/Components/StudentsTable.utils';
import { HomeworkArt } from './components/HomeworkArt/HomeworkArt';
import { useHomework } from './hooks/useHomework';
import { useHomeworkAttempts } from './hooks/useHomeworkAttempts';
import { useHomeworkRealtime } from './hooks/useHomeworkRealtime';
import { HOMEWORK_STATUSES, PUBLICATION_LABELS } from './homework.const';
import HomeworkCountdown from './components/HomeworkCountdown/HomeworkCountdown';
import css from './HomeworkDetailPage.module.css';

const pointsFormat = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 15 });

export default function HomeworkDetailPage() {
  const view = useHomework();
  const homework = view.definition;
  const attempts = useHomeworkAttempts(!homework?.canManage);
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [deleting, setDeleting] = useState(false);
  const { load } = view;
  const { refresh: refreshAttempts } = attempts;
  const refresh = useCallback(async () => {
    await Promise.all([load(), refreshAttempts()]);
  }, [load, refreshAttempts]);
  useHomeworkRealtime(view.schoolPublicId, homework?.publicId ?? '', refresh);
  const originCourse = search.get('course');
  const originItem = search.get('item');
  const courseReturnPath = `/app/courses/${encodeURIComponent(originCourse ?? '')}${originItem ? `?item=${encodeURIComponent(originItem)}` : ''}`;
  const openAssignments = () => navigate('..', { relative: 'path' });
  useHeader({
    padded: true,
    title: homework?.title ?? 'Домашнее задание',
    back: originCourse ? { label: 'Вернуться к курсу', onClick: () => navigate(courseReturnPath) } : { label: 'Все домашние задания', onClick: openAssignments },
    actions: originCourse && <Button onClick={openAssignments}>Все домашние задания</Button>,
  });
  if (!homework) {
    return <Box>{view.error ? <Alert severity="error" action={<Button onClick={() => void refresh()}>Повторить</Button>}>{view.error}</Alert> : <CircularProgress aria-label="Загрузка задания" />}</Box>;
  }
  const base = `/app/homework/${homework.publicId}`;
  const attemptParams = new URLSearchParams(search);
  attemptParams.delete('share');
  const resume = attempts.attempts.find(attempt => attempt.student.publicId === view.userPublicId && (attempt.status === 0 || attempt.status === 4));
  const open = async () => {
    const attempt = await attempts.start();
    if (attempt) {
      navigate(`${base}/attempts/${attempt.publicId}?${attemptParams.toString()}`);
    }
  };
  const edit = async () => {
    if (homework.draftVersion !== null || await view.beginDraft()) {
      navigate(`${base}/edit`);
    }
  };
  const cancel = async () => {
    if (await view.cancelQueue()) {
      navigate(`${base}/edit`);
    }
  };
  const remove = async () => {
    if (await view.remove(homework.publicId)) {
      navigate('/app/homework');
    }
    setDeleting(false);
  };
  const deadline = homework.deadlineUtc ? new Date(homework.deadlineUtc) : null;
  const points = homework.questions.reduce((sum, question) => sum + question.points, 0);
  return <div className={css.page}>
    {view.error && <Alert severity="error" action={<Button color="inherit" onClick={() => void refresh()}>Обновить данные</Button>}>{view.error}</Alert>}
    <section className={css.panel} aria-label="Условия задания">
      <div className={css.summary}>
        <div className={css.art}><HomeworkArt title={homework.title} cover /></div>
        <div className={css.publication}>
          {homework.canManage && <span className={css.badge} data-state={homework.publicationState}>{PUBLICATION_LABELS[homework.publicationState]}</span>}
          Версия {homework.version}
        </div>
        <h2>{deadline && Number.isFinite(deadline.getTime())
          ? <>Сдать до <time dateTime={homework.deadlineUtc ?? undefined}>{deadline.toLocaleString('ru-RU', { dateStyle: 'long', timeStyle: deadline.getSeconds() ? 'medium' : 'short' })}</time></>
          : deadline ? 'Срок недоступен' : 'Без срока сдачи'}</h2>
      </div>
      {homework.description && <p className={css.description}>{homework.description}</p>}
      <div className={css.settings}>
        <dl>
          <div><dt>Вопросов</dt><dd>{homework.questions.length}</dd></div>
          <div><dt>Всего баллов</dt><dd>{pointsFormat.format(points)}</dd></div>
          <div><dt>Проходной балл</dt><dd>{pointsFormat.format(homework.passingScore)}</dd></div>
          <div><dt>Лимит попыток</dt><dd>{homework.maxAttempts ?? 'Без лимита'}</dd></div>
        </dl>
        {homework.canManage ? <div className={css.actions}>
          <Button variant="contained" startIcon={<EditOutlined />} disabled={view.busy || homework.publicationState === 'Queued'} onClick={() => void edit()}>Редактировать</Button>
          <IconButton title="Удалить задание" aria-label="Удалить" color="error" disabled={view.busy} onClick={() => setDeleting(true)}><DeleteOutlineRounded /></IconButton>
        </div> : <Stack spacing={1}>
          {homework.publicationState === 'Queued' && !resume && <Alert severity="info">Новая версия готовится к публикации. Начать попытку можно будет после публикации.</Alert>}
          <Button variant="contained" disabled={attempts.busy || !attempts.isLoaded || (!resume && homework.publicationState === 'Queued')} onClick={() => void open()}>{resume ? 'Продолжить попытку' : 'Начать выполнение'}</Button>
        </Stack>}
      </div>
    </section>
    {homework.canManage && homework.publicationState === 'Queued' && <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}><Stack spacing={2}>
      <Typography variant="h6">Версия {homework.queuedVersion} ожидает публикации</Typography>
      <Typography color="text.secondary">Публикация произойдёт, когда ученики закончат работу или отключатся. Офлайн-черновики сохранят свою версию.</Typography>
      {homework.blockers.map(blocker => <Stack key={blocker.attemptPublicId} direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
        <Typography sx={{ flex: 1 }}>{blocker.studentName}</Typography>
        {blocker.forceSubmitAtUtc ? <HomeworkCountdown deadline={blocker.forceSubmitAtUtc} serverTimeUtc={homework.serverTimeUtc} /> : <Button color="warning" disabled={view.busy} onClick={() => void view.forceFinish(blocker.attemptPublicId)}>Завершить через 60 секунд</Button>}
      </Stack>)}
      <Button disabled={view.busy} onClick={() => void cancel()} sx={{ alignSelf: 'flex-start' }}>Отменить публикацию и изменить</Button>
    </Stack></Paper>}
    <section aria-labelledby="attempts-title">
      <h2 className={css.heading} id="attempts-title">
        {homework.canManage ? 'Работы учеников' : 'Мои попытки'}
        {attempts.isLoaded && <span>{attempts.attempts.length}</span>}
      </h2>
      {!attempts.isLoaded ? !view.error && <CircularProgress size={24} aria-label="Загрузка попыток" />
        : !attempts.attempts.length ? <p className={css.empty}>Попыток пока нет.</p>
          : <div className={css.panel}>
            <div className={css.columns} aria-hidden="true">
              <span>{homework.canManage ? 'Ученик' : 'Попытка'}</span><span>Статус</span><span>Баллы</span>
            </div>
            <ul className={css.list}>
              {attempts.attempts.map(attempt => <li key={attempt.publicId}>
                <div className={css.identity}>
                  {homework.canManage && <Avatar aria-hidden="true" sx={{ bgcolor: 'var(--app-primary-soft)', color: 'var(--app-primary-strong)', fontSize: 14, fontWeight: 800 }}>{getStudentInitials(attempt.student.name)}</Avatar>}
                  <div>
                    {homework.canManage && <strong>{attempt.student.name}</strong>}
                    <div>Попытка {attempt.attemptNumber} · Версия {attempt.version}</div>
                  </div>
                </div>
                <span className={css.badge} data-state={attempt.status}>{HOMEWORK_STATUSES[attempt.status]}</span>
                <span className={css.score}>
                  <span>Баллы </span>
                  {attempt.score === null ? '—' : pointsFormat.format(attempt.score)}
                  {attempt.score !== null && attempt.maxScore !== null && ` / ${pointsFormat.format(attempt.maxScore)}`}
                </span>
                <Button endIcon={<ArrowForwardRounded />} onClick={() => navigate(`${base}/attempts/${attempt.publicId}${homework.canManage ? '/review' : ''}?${attemptParams.toString()}`)}>{homework.canManage ? 'Открыть работу' : 'Открыть'}</Button>
                {homework.canManage && attempt.forceSubmitAtUtc && (attempt.status === 0 || attempt.status === 4) && <Stack spacing={0.5} sx={{ gridColumn: '1 / -1' }}>
                  <Typography variant="body2">Автосдача до <Box component="time" dateTime={attempt.forceSubmitAtUtc}>{new Date(attempt.forceSubmitAtUtc).toLocaleString('ru-RU')}</Box></Typography>
                  <HomeworkCountdown deadline={attempt.forceSubmitAtUtc} serverTimeUtc={attempt.serverTimeUtc} />
                </Stack>}
              </li>)}
            </ul>
          </div>}
    </section>
    <Dialog open={deleting} onClose={() => setDeleting(false)}><DialogTitle>Удалить задание?</DialogTitle><DialogContent>Задание с попытками учеников или ссылками из курса удалить нельзя.</DialogContent><DialogActions><Button onClick={() => setDeleting(false)}>Отмена</Button><Button color="error" disabled={view.busy} onClick={() => void remove()}>Удалить</Button></DialogActions></Dialog>
  </div>;
}

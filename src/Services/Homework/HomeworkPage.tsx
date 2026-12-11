import { useId, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, InputAdornment, Link, Skeleton, Stack, TextField, Typography } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import HomeworkReminders from './components/HomeworkReminders/HomeworkReminders';
import { HOMEWORK_REVIEW_QUEUE_PATH, PUBLICATION_LABELS } from './homework.const';
import { formatHomeworkDate } from './homework.date';
import { useHomework } from './hooks/useHomework';
import { useHomeworkGroups } from './hooks/useHomeworkGroups';
import { styles } from './HomeworkPage.styles';
import type { HomeworkCatalogueProps, HomeworkListProps, HomeworkRowProps } from './HomeworkPage.type';

const publicationOptions = {
  all: 'Все статусы',
  Published: 'Опубликованные',
  Draft: 'Черновики',
  Queued: 'Ожидают публикации',
};

const publicationColors = {
  Draft: 'var(--app-text-muted)',
  Published: 'var(--app-success)',
  Queued: 'var(--app-warning)',
};

const formatPoints = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 15 });

function HomeworkRow({ homework, showPublication }: HomeworkRowProps) {
  const titleId = useId();
  const points = homework.questions.reduce((sum, question) => sum + question.points, 0);
  const deadlineLabel = homework.deadlineUtc && formatHomeworkDate(homework.deadlineUtc);
  return <Box component="li" sx={styles.item}>
    <Link component={RouterLink} to={homework.publicId} aria-labelledby={titleId} underline="none" sx={styles.row}>
      <Box sx={[styles.columns, showPublication && styles.managedColumns]}>
        <Box sx={styles.assignment}>
          <Typography id={titleId} component="span" sx={styles.title}>{homework.title}</Typography>
          {homework.description && <Typography component="span" variant="body2" sx={styles.description}>{homework.description}</Typography>}
          <Typography component="span" variant="caption" sx={styles.metrics}>
            Вопросов: {homework.questions.length} · Баллов: {formatPoints.format(points)}
          </Typography>
        </Box>
        <Typography component="span" variant="body2" sx={styles.deadline}>
          {deadlineLabel ? <time dateTime={homework.deadlineUtc ?? undefined}>
            <Box component="span" sx={styles.deadlinePrefix}>До </Box>{deadlineLabel}
          </time> : homework.deadlineUtc ? 'Срок недоступен' : 'Без срока'}
        </Typography>
        {homework.canManage && <Box component="span" sx={[styles.publication, { '--publication-color': publicationColors[homework.publicationState] }]}>
          {PUBLICATION_LABELS[homework.publicationState]}
        </Box>}
      </Box>
      <ChevronRightRoundedIcon sx={styles.chevron} />
    </Link>
  </Box>;
}

function HomeworkList({ homeworks, showPublication }: HomeworkListProps) {
  return <Box sx={styles.panel}>
    <Box aria-hidden="true" sx={styles.columnHeader}>
      <Box sx={[styles.columns, showPublication && styles.managedColumns]}>
        <span>Задание</span>
        <span>Срок сдачи</span>
        {showPublication && <span>Публикация</span>}
      </Box>
    </Box>
    <Box component="ul" role="list" aria-label="Список заданий" sx={styles.list}>
      {homeworks.map(homework => <HomeworkRow key={homework.publicId} homework={homework} showPublication={showPublication} />)}
    </Box>
  </Box>;
}

function HomeworkCatalogue({ view, canTeach, canStudy }: HomeworkCatalogueProps) {
  const { homeworks, status, error, refresh } = view;
  const searchId = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const publicationId = useId();
  const groupId = useId();
  const [search, setSearch] = useState('');
  const [publication, setPublication] = useState('all');
  const [group, setGroup] = useState('all');
  const showPublication = homeworks.some(homework => homework.canManage);
  const canFilterGroups = canTeach && showPublication;
  const groups = useHomeworkGroups(view, canFilterGroups);
  const groupOptions = groups.data ?? [];
  const selectedGroup = canFilterGroups ? groupOptions.find(option => String(option.id) === group) : undefined;
  const showGroupFilter = canFilterGroups && (groupOptions.length > 0 || groups.isPending || groups.isError);
  const activePublication = showPublication ? publication : 'all';
  const query = search.trim().toLocaleLowerCase('ru-RU');
  const results = homeworks.filter(homework =>
    (activePublication === 'all' || (homework.canManage && homework.publicationState === activePublication))
    && (!selectedGroup || (homework.canManage && homework.allowedGroupIds.includes(selectedGroup.id)))
    && (homework.title.toLocaleLowerCase('ru-RU').includes(query)
      || homework.description?.toLocaleLowerCase('ru-RU').includes(query)),
  );
  const pending = (status === 'idle' || status === 'loading') && !homeworks.length;
  const reset = () => {
    setSearch('');
    setPublication('all');
    setGroup('all');
    searchInput.current?.focus();
  };
  return <Stack sx={styles.page}>
    {canStudy && <HomeworkReminders />}
    {error && <Alert severity={homeworks.length ? 'warning' : 'error'} action={<Button color="inherit" onClick={() => void refresh()}>Повторить</Button>}>{error}</Alert>}
    {pending && !error && <Stack role="progressbar" aria-label="Загрузка домашних заданий" sx={styles.loading}>
      <Skeleton variant="rounded" width="min(100%, 22rem)" height={44} animation={false} />
      <Skeleton variant="rounded" height={88} animation={false} />
      <Skeleton variant="rounded" height={88} animation={false} />
    </Stack>}
    {!error && status === 'ready' && !homeworks.length && <Box sx={styles.empty}>
      <AssignmentOutlinedIcon sx={styles.emptyIcon} />
      <Typography component="h2" variant="h6">Здесь появятся домашние задания</Typography>
      <Typography variant="body2" sx={styles.secondary}>
        {canTeach ? 'Нажмите «Создать задание», чтобы добавить вопросы и выбрать учеников.' : 'Здесь будут задания, которые вам назначит преподаватель.'}
      </Typography>
    </Box>}
    {!!homeworks.length && <>
      {canFilterGroups && groups.isError && <Alert severity="warning" action={
        <Button color="inherit" aria-label="Повторить загрузку групп" onClick={() => void groups.refetch()}>Повторить</Button>
      }>Не удалось загрузить группы.</Alert>}
      <Box sx={styles.toolbar}>
        <TextField id={searchId} inputRef={searchInput} size="small" type="search" label="Поиск по заданиям" value={search}
          onChange={event => setSearch(event.target.value)} sx={styles.search}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment> } }} />
        {showGroupFilter && <TextField id={groupId} select size="small" label="Группа"
          value={selectedGroup ? String(selectedGroup.id) : 'all'} disabled={!groupOptions.length}
          onChange={event => setGroup(event.target.value)} slotProps={{ select: { native: true } }} sx={styles.filter}>
          <option value="all">{groups.isPending ? 'Загрузка групп…' : 'Все задания'}</option>
          {groupOptions.map(({ id, name }) => <option key={id} value={String(id)}>{name}</option>)}
        </TextField>}
        {showPublication && <TextField id={publicationId} select size="small" label="Публикация" value={publication}
          onChange={event => setPublication(event.target.value)} slotProps={{ select: { native: true } }} sx={styles.filter}>
          {Object.entries(publicationOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </TextField>}
      </Box>
      <Typography role="status" variant="body2" sx={styles.secondary}>Показано {results.length} из {homeworks.length}</Typography>
      {results.length ? <HomeworkList homeworks={results} showPublication={showPublication} /> : <Box sx={styles.empty}>
        <SearchRoundedIcon sx={styles.emptyIcon} />
        <Typography component="h2" variant="h6">Задания не найдены</Typography>
        <Typography variant="body2" sx={styles.secondary}>Попробуйте другой запрос или сбросьте фильтры.</Typography>
        <Button onClick={reset} sx={styles.reset}>Сбросить фильтры</Button>
      </Box>}
    </>}
  </Stack>;
}

export default function HomeworkPage() {
  const view = useHomework();
  const { capabilities: { canTeach }, school } = useCurrentSchool();
  const navigate = useNavigate();
  useHeader({
    title: 'Домашние задания',
    padded: true,
    actions: canTeach && <>
      <Button component={RouterLink} to={HOMEWORK_REVIEW_QUEUE_PATH} variant="outlined">На проверку</Button>
      <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate('new')}>Создать задание</Button>
    </>,
  });
  return <HomeworkCatalogue key={view.scope} view={view} canTeach={canTeach} canStudy={school?.roles.includes('Student') ?? false} />;
}

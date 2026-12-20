import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Skeleton, Stack, Typography } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import ListRoundedIcon from '@mui/icons-material/ListRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import SwapVertRoundedIcon from '@mui/icons-material/SwapVertRounded';
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { isoToLocalDateInput } from '@/Services/Scheduling/utils/time.utils';
import { useTodayClock } from '@/Services/Today/hooks/useTodayClock/useTodayClock';
import { HOMEWORK_REVIEW_QUEUE_PATH } from './homework.const';
import { audienceLabel, catalogueOrder, reviewCounts } from './homework.catalogue';
import { useHomework } from './hooks/useHomework';
import { useHomeworkGroups } from './hooks/useHomeworkGroups';
import { useHomeworkReviewQueue } from './hooks/useHomeworkReviewQueue';
import { HomeworkCalendar } from './components/HomeworkCalendar/HomeworkCalendar';
import { HomeworkItem } from './components/HomeworkItem/HomeworkItem';
import { styles } from './HomeworkPage.styles';
import css from './HomeworkPage.module.css';
import type { CatalogueLayout, HomeworkCatalogueProps } from './HomeworkPage.type';
import type { HomeworkDto } from '@/Endpoints/Homework/homework.type';

const NO_EVENTS: [] = [];
const PUBLICATION = {
  all: 'Все задания',
  Published: 'Опубликованные',
  Draft: 'Черновики',
  Queued: 'Ждут публикации',
};
const LAYOUTS = [
  { key: 'list', label: 'Список', Icon: ListRoundedIcon },
  { key: 'cards', label: 'Карточки', Icon: GridViewRoundedIcon },
  { key: 'calendar', label: 'Календарь', Icon: CalendarMonthOutlinedIcon },
] as const;

function HomeworkCatalogue({ view, canTeach }: HomeworkCatalogueProps) {
  const { homeworks, status, error, refresh } = view;
  const navigate = useNavigate();
  const searchInput = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [publication, setPublication] = useState('all');
  const [group, setGroup] = useState('all');
  const [layout, setLayout] = useState<CatalogueLayout>('list');
  const [sort, setSort] = useState('deadline');
  const [day, setDay] = useState('');
  const today = useTodayClock(NO_EVENTS);
  const queue = useHomeworkReviewQueue(canTeach);
  const counts = reviewCounts(queue.items);
  const showPublication = canTeach && homeworks.some(homework => homework.canManage);
  const groups = useHomeworkGroups(view, showPublication);
  const groupOptions = groups.data ?? [];
  const names = new Map(groupOptions.map(option => [option.id, option.name]));
  const selectedGroup = showPublication ? groupOptions.find(option => String(option.id) === group) : undefined;
  const showGroupFilter = showPublication && (groupOptions.length > 0 || groups.isPending || groups.isError);
  const activePublication = showPublication ? publication : 'all';
  const query = search.trim().toLocaleLowerCase('ru-RU');
  const matching = homeworks.filter(homework =>
    (!selectedGroup || (homework.canManage && homework.allowedGroupIds.includes(selectedGroup.id)))
    && (homework.title.toLocaleLowerCase('ru-RU').includes(query)
      || homework.description?.toLocaleLowerCase('ru-RU').includes(query)),
  );
  const inState = (homework: HomeworkDto, state: string) => state === 'all' || (homework.canManage && homework.publicationState === state);
  const results = matching.filter(homework => inState(homework, activePublication))
    .sort(catalogueOrder(layout === 'calendar' ? 'deadline' : sort, counts));
  const shown = day ? results.filter(item => isoToLocalDateInput(item.deadlineUtc) === day).length : results.length;
  if (day && !shown) {
    setDay('');
  }
  const pending = (status === 'idle' || status === 'loading') && !homeworks.length;
  const reset = () => {
    setDay('');
    setSearch('');
    setPublication('all');
    setGroup('all');
    searchInput.current?.focus();
  };

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || !searchInput.current
        || document.activeElement?.matches('input, textarea, select, [contenteditable]') || document.querySelector('[role="dialog"]')) {
        return;
      }
      event.preventDefault();
      searchInput.current.focus();
    };
    document.addEventListener('keydown', focusSearch);
    return () => document.removeEventListener('keydown', focusSearch);
  }, []);

  const renderItem = (homework: HomeworkDto) => <HomeworkItem key={homework.publicId}
    homework={homework} canTeach={canTeach} layout={layout} today={today}
    audience={showPublication ? audienceLabel(homework, names) : ''} reviews={counts.get(homework.publicId) ?? 0} />;

  return <div className={css.page}>
    <div className={css.heading}>
      <h1>Домашние задания</h1>
      {canTeach && <div className={css.actions}>
        <Link to={HOMEWORK_REVIEW_QUEUE_PATH} aria-label="На проверку">
          <InboxOutlinedIcon />На проверку
          {!!queue.items.length && <span className={css.count}>{queue.items.length}</span>}
        </Link>
        <button type="button" onClick={() => navigate('new')}><AddRoundedIcon />Создать задание</button>
      </div>}
    </div>
    {error && <Alert severity={homeworks.length ? 'warning' : 'error'} action={<Button color="inherit" onClick={() => void refresh()}>Повторить</Button>}>{error}</Alert>}
    {canTeach && queue.status === 'error' && <Alert severity="warning" action={
      <Button color="inherit" aria-label="Обновить очередь проверки" onClick={() => void queue.refresh()}>Повторить</Button>
    }>Не удалось обновить очередь проверки.</Alert>}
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
      {showPublication && groups.isError && <Alert severity="warning" action={
        <Button color="inherit" aria-label="Повторить загрузку групп" onClick={() => void groups.refetch()}>Повторить</Button>
      }>Не удалось загрузить группы.</Alert>}
      {showPublication && <div className={css.tabs} role="group" aria-label="Статус публикации">
        {Object.entries(PUBLICATION).map(([key, label]) => <button key={key} type="button"
          aria-pressed={key === activePublication} onClick={() => setPublication(key)}>
          {label}<span className={css.count}>{matching.filter(homework => inState(homework, key)).length}</span>
        </button>)}
      </div>}
      <div className={css.tools}>
        <label className={css.search}>
          <SearchRoundedIcon />
          <input ref={searchInput} type="search" aria-label="Поиск по заданиям" placeholder="Поиск по заданиям" value={search}
            onChange={event => setSearch(event.target.value)} />
          <kbd>/</kbd>
        </label>
        {showGroupFilter && <label className={css.filter}>
          <GroupsOutlinedIcon />
          <select aria-label="Группа" value={selectedGroup ? String(selectedGroup.id) : 'all'} disabled={!groupOptions.length}
            onChange={event => setGroup(event.target.value)}>
            <option value="all">{groups.isPending ? 'Загрузка групп…' : 'Все группы'}</option>
            {groupOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
          <ExpandMoreRoundedIcon />
        </label>}
        {showPublication && <label className={css.states}>
          <select aria-label="Публикация" value={activePublication} onChange={event => setPublication(event.target.value)}>
            {Object.entries(PUBLICATION).map(([key, label]) => <option key={key} value={key}>{key === 'all' ? 'Все статусы' : label}</option>)}
          </select>
          <ExpandMoreRoundedIcon />
        </label>}
        {layout !== 'calendar' && <label className={css.sort} data-active={sort !== 'deadline'}>
          <SwapVertRoundedIcon />
          <select aria-label="Сортировка" value={sort} onChange={event => setSort(event.target.value)}>
            <option value="deadline">По сроку сдачи</option>
            <option value="title">По названию</option>
            <option value="new">Сначала новые</option>
            {canTeach && <option value="reviews">По числу работ</option>}
          </select>
          <ExpandMoreRoundedIcon />
        </label>}
        <div className={css.modes} role="group" aria-label="Вид заданий">
          {LAYOUTS.map(({ key, label, Icon }) => <button key={key} aria-label={label} type="button"
            aria-pressed={layout === key} title={label} onClick={() => {
              setLayout(key);
              setDay('');
            }}><Icon /></button>)}
        </div>
      </div>
      {!!results.length && (query || selectedGroup || day) && <div className={css.feedback}>
        <span role="status">Показано {shown} из {homeworks.length}</span>
        <button type="button" onClick={reset}>Сбросить фильтры</button>
      </div>}
      {!results.length ? <Box sx={styles.empty}>
        <SearchRoundedIcon sx={styles.emptyIcon} />
        <Typography component="h2" variant="h6">Задания не найдены</Typography>
        <Typography variant="body2" sx={styles.secondary}>Попробуйте другой запрос или сбросьте фильтры.</Typography>
        <Button onClick={reset} sx={styles.reset}>Сбросить фильтры</Button>
      </Box> : layout === 'calendar' ? <HomeworkCalendar homeworks={results} today={today} selected={day} onSelect={setDay} renderItem={renderItem} />
        : <div className={css[layout]} data-teacher={canTeach}>
          {layout === 'list' && <div className={css.head} aria-hidden="true">
            <span>Задание</span>
            {canTeach && <span>Группа</span>}
            <span>Срок сдачи</span>
            {canTeach && <><span>Статус</span><span>На проверку</span></>}
          </div>}
          <ul aria-label="Список заданий" role="list">{results.map(renderItem)}</ul>
        </div>}
    </>}
  </div>;
}

export default function HomeworkPage() {
  const view = useHomework();
  const { capabilities: { canTeach } } = useCurrentSchool();
  useHeader(null);
  return <HomeworkCatalogue key={view.scope} view={view} canTeach={canTeach} />;
}

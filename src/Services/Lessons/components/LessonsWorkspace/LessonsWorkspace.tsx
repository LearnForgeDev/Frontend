import { Alert, Box, Button, Skeleton, Typography, TextField, InputAdornment } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { useLessonsContext } from '@/Storage/LessonsContext/LessonsContext';
import AddIcon from '@mui/icons-material/Add';
import { useLessonsWorkspace } from '../../hooks/useLessonsWorkspace';
import type { LessonsMainPageProps } from '../../LessonsMainPage.type';
import LessonCard from '../LessonCard/LessonCard';
import RenameLessonDialog from '../RenameLessonDialog/RenameLessonDialog';
import { LESSON_LOADING_CARD_COUNT, LESSON_LOADING_CARD_HEIGHT } from './LessonsWorkspace.const';
import { styles } from './LessonsWorkspace.styles';

export default function LessonsWorkspace(props: LessonsMainPageProps) {
  const view = useLessonsWorkspace(props);
  const { search, setSearch } = useLessonsContext();
  useHeader({ title: 'Статьи', actions: props.canManageLessons && <Button data-testid="lesson-create" variant="contained" startIcon={<AddIcon />} onClick={() => void view.createLesson()} disabled={view.isCreating}>Создать статью</Button> });
  return <Box className="lessons-main-page" sx={styles.root}>
    <TextField type="search" size="small" value={search} onChange={event => setSearch(event.target.value)} placeholder="Найти статью" sx={styles.search}
      slotProps={{ htmlInput: { 'aria-label': 'Найти статью' }, input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }} />
    <Box sx={styles.content}>
      {view.isLoading ? <Box sx={styles.grid}>
        {Array.from({ length: LESSON_LOADING_CARD_COUNT }).map((_, index) => <Skeleton key={index} variant="rectangular" height={LESSON_LOADING_CARD_HEIGHT} sx={styles.skeleton} />)}
      </Box> : view.isError ? <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => view.refetch()}>Повторить</Button>}>
        Не удалось загрузить статьи.
      </Alert> : !view.lessons?.length ? <Typography color="text.secondary">{search ? 'Статьи не найдены.' : 'У вас пока нет статей.'}</Typography> : <Box sx={styles.grid}>
        {view.lessons.map(lesson => <LessonCard
          key={lesson.id}
          schoolPublicId={view.schoolPublicId}
          lesson={lesson}
          selected={false}
          onClick={() => view.openLesson(lesson.id, lesson.title)}
          onOpen={() => view.openLesson(lesson.id, lesson.title)}
          onRename={() => view.openRename(lesson.id)}
          onDelete={() => view.deleteLesson(lesson.id)}
          canManage={props.canManageLessons}
        />)}
      </Box>}
    </Box>
    {view.renameLesson && <RenameLessonDialog schoolPublicId={view.schoolPublicId} lesson={view.renameLesson} onClose={view.closeRename} />}
  </Box>;
}

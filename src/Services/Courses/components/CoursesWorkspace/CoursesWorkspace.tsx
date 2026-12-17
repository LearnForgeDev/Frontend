import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import type { CoursesWorkspaceProps } from './CoursesWorkspace.type';
import { Alert, Box, Button, InputAdornment, TextField, Typography } from '@mui/material';
import { Add, Search } from '@mui/icons-material';
import CourseEditorWorkspace from '../CourseEditorWorkspace/CourseEditorWorkspace';
import CoursesList from '../../components/CoursesList/CoursesList';
import CourseState from '../../components/CourseState/CourseState';
import { useCoursesPage } from '../../hooks/useCoursesPage';
import { PLURAL_RULES } from '../../utils/courseFormatting.const';
import { styles } from './CoursesWorkspace.styles';

function formatCourseCount(count: number) {
  const form = PLURAL_RULES.select(count);
  return `${count} ${form === 'one' ? 'курс' : form === 'few' ? 'курса' : 'курсов'}`;
}

export default function CoursesWorkspace({ schoolPublicId }: CoursesWorkspaceProps) {
  const view = useCoursesPage(schoolPublicId);
  const courseCount = view.courses.length;
  const isEditing = view.isEditorOpen && view.canManage;
  useHeader(isEditing ? null : {
    title: 'Курсы',
    padded: true,
    actions: view.canManage && <Button variant="contained" startIcon={<Add />} onClick={view.openEditor} sx={styles.primaryButton}>Создать курс</Button>,
  });
  if (isEditing) {
    return <CourseEditorWorkspace schoolPublicId={schoolPublicId} onClose={view.closeEditor} onSaved={view.onCreated} />;
  }
  return <Box sx={styles.page}>
    {view.query.isPending && <CourseState kind="loading" title="Загружаем курсы" />}
    {view.query.isError && !view.hasData && <CourseState kind="error" title="Курсы сейчас недоступны" description="Проверьте доступ к школе или попробуйте ещё раз." actionLabel="Повторить" onAction={() => void view.query.refetch()} />}
    {view.query.isError && view.hasData && <Alert severity="warning" action={<Button color="inherit" disabled={view.query.isFetching} onClick={() => void view.query.refetch()}>Повторить</Button>}>Не удалось обновить курсы. Показываем сохранённые данные.</Alert>}
    {view.hasData && <>
      {view.hasCourses && <Box sx={styles.toolbar}>
        <TextField
          size="small"
          type="search"
          placeholder="Поиск курсов"
          value={view.search}
          onChange={event => view.setSearch(event.target.value)}
          sx={styles.search}
          slotProps={{
            htmlInput: { 'aria-label': 'Поиск курсов' },
            input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> },
          }}
        />
        <Typography variant="body2" role="status" sx={styles.count}>{formatCourseCount(courseCount)}</Typography>
      </Box>}
      {!view.hasCourses && <CourseState kind="empty" title={view.canManage ? 'Создайте первый курс' : 'Вам пока не назначены курсы'} description={view.canManage ? 'Соберите путь из статей, файлов, занятий и домашних заданий.' : 'Здесь появятся курсы, на которые вас добавит преподаватель.'} actionLabel={view.canManage ? 'Создать курс' : undefined} onAction={view.canManage ? view.openEditor : undefined} />}
      {view.hasCourses && courseCount === 0 && <CourseState kind="empty" title="Ничего не найдено" description="Попробуйте другое название." actionLabel="Сбросить поиск" onAction={() => view.setSearch('')} />}
      {courseCount > 0 && <CoursesList courses={view.courses} onOpenCourse={view.openCourse} />}
    </>}
  </Box>;
}

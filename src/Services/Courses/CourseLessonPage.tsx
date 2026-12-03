import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { useSchoolId } from '@/Services/Schools/hooks/useSchoolId';
import { Alert, Box, Button, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { ClipLoader } from 'react-spinners';
import ErrorBoundary from '@/Assets/Components/ErrorBoundary/ErrorBoundary';
import CourseLessonContent from './components/CourseLessonContent/CourseLessonContent';
import { useCourseLesson } from './hooks/useCourseLesson';
import { getCoursePath } from './utils/coursePath';
import { lessonPageSx, lessonStatusSx } from './CourseLessonPage.styles';

export default function CourseLessonPage() {
  const schoolPublicId = useSchoolId();
  const { coursePublicId = '', lessonId = '' } = useParams();
  const { course, lesson, content, isLoading, isError, isRetrying, retry, timingError } = useCourseLesson(schoolPublicId, coursePublicId, lessonId);

  const navigate = useNavigate();
  useHeader({
    title: lesson?.title ?? 'Статья',
    back: { label: 'К курсу', onClick: () => navigate(getCoursePath(coursePublicId)) },
  });

  return (
    <Box sx={lessonPageSx}>
      {course && <Typography className="admin-page-description">{course.title}</Typography>}
      {lesson?.completionRule === 2 && lesson.requiredSeconds !== null && <Typography variant="body2" color="text.secondary">{lesson.isCompleted ? 'Шаг пройден' : `Открыто: ${Math.floor(lesson.elapsedSeconds / 60)} из ${Math.ceil(lesson.requiredSeconds / 60)} мин.`}</Typography>}
      {timingError && <Alert severity="warning">Не удалось сохранить время. Повторяем автоматически.</Alert>}
      {isLoading ? (
        <Box sx={lessonStatusSx} role="status"><ClipLoader color="var(--admin-primary)" />Загрузка статьи…</Box>
      ) : isError ? (
        <Alert severity="error" action={<Button color="inherit" disabled={isRetrying} onClick={() => void retry()}>Повторить</Button>}>
          Не удалось загрузить статью. Попробуйте ещё раз.
        </Alert>
      ) : !lesson ? (
        <Alert severity="info">Эта статья недоступна в курсе.</Alert>
      ) : content ? (
        <ErrorBoundary key={`${coursePublicId}/${lessonId}`}>
          <CourseLessonContent lessonId={lessonId} content={content} />
        </ErrorBoundary>
      ) : null}
    </Box>
  );
}

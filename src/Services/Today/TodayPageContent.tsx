import { Alert, Box, Button, ButtonBase, Paper, Typography } from '@mui/material';
import { getIsPhoneDevice } from '@/Assets/device.utils';
import AddIcon from '@mui/icons-material/Add';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { ClipLoader } from 'react-spinners';
import { Link } from 'react-router-dom';
import { JoinButton } from '@/Services/Scheduling/components/JoinButton/JoinButton';
import {
  formatEventFullDateTime,
} from '@/Services/Scheduling/utils/time.utils';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import CalendarWidget from './components/CalendarWidget/CalendarWidget';
import { TODAY_PAGE_TEXT } from './TodayPage.const';
import { useTodayPage } from './hooks/useTodayPage/useTodayPage';
import * as S from './TodayPage.styles';

export default function TodayPageContent() {
  const {
    userName,
    dateLabel,
    canTeach,
    hasSchedule,
    hasLessons,
    showSchoolSummary,
    studentCount,
    isSchoolSummaryLoading,
    isSchoolSummaryError,
    isCreatingLesson,
    upcomingEvent,
    events, now, retrySchedule,
    recentLessons,
    isScheduleLoading,
    isScheduleError,
    isLessonsLoading,
    isLessonsError,
    createLesson,
    scheduleLesson,
    openEvent,
    openLessons,
    openLesson,
  } = useTodayPage();

  useHeader({ title: TODAY_PAGE_TEXT.title + (userName ? ', ' + userName : ''), padded: true,
    actions: canTeach && (hasSchedule || hasLessons) && <Box sx={S.actionsSx}>
      {hasSchedule && <Button variant="outlined" startIcon={<CalendarMonthIcon />} data-testid="today-schedule-create" onClick={scheduleLesson}>
        {TODAY_PAGE_TEXT.scheduleLesson}
      </Button>}
      {hasLessons && !getIsPhoneDevice() && <Button variant="contained" startIcon={<AddIcon />} disabled={isCreatingLesson}
        data-testid="today-lesson-create" onClick={() => void createLesson()}>
        {isCreatingLesson ? <ClipLoader size={18} color="#ffffff" /> : TODAY_PAGE_TEXT.createLesson}
      </Button>}
    </Box> });
  return (
    <Box sx={S.pageSx}>
      <Typography sx={S.dateSx}>{dateLabel}</Typography>
      {!hasSchedule && !hasLessons && !showSchoolSummary && (
        <Button component={Link} to="/app/payments" variant="outlined" sx={{ alignSelf: 'flex-start' }}>
          Оплата сервисов
        </Button>
      )}
      {hasSchedule && <Paper component="section" elevation={0} sx={S.heroSx}>
        <Box sx={S.heroContentSx}>
          <Typography sx={S.eyebrowSx}>{TODAY_PAGE_TEXT.nextLesson}</Typography>
          {isScheduleError ? (
            <Typography component="h2" sx={S.heroTitleSx}>
              {TODAY_PAGE_TEXT.scheduleError}
            </Typography>
          ) : isScheduleLoading ? (
            <Box sx={S.stateSx}>
              <ClipLoader size={28} color="#ffffff" />
            </Box>
          ) : upcomingEvent ? (
            <>
              <Typography component="h2" sx={S.heroTitleSx}>
                {upcomingEvent.title}
              </Typography>
              <Typography sx={S.heroMetaSx}>
                {formatEventFullDateTime(upcomingEvent.start, upcomingEvent.end)}
              </Typography>
            </>
          ) : (
            <Typography component="h2" sx={S.heroTitleSx}>
              {TODAY_PAGE_TEXT.noUpcomingLessons}
            </Typography>
          )}
        </Box>

        {upcomingEvent && !isScheduleLoading && !isScheduleError && (
          <Box sx={S.heroActionsSx}>
            <JoinButton event={upcomingEvent} size="medium" />
            <Button
              variant="outlined"
              endIcon={<ArrowForwardIcon />}
              onClick={() => openEvent(upcomingEvent.id)}
              sx={S.heroSecondaryButtonSx}
            >
              {TODAY_PAGE_TEXT.openCalendar}
            </Button>
          </Box>
        )}
      </Paper>}

      {showSchoolSummary && (
        <Paper component="section" elevation={0} sx={S.schoolSummarySx}>
          <Typography component="h2" sx={S.schoolSummaryHeadingSx}>
            {TODAY_PAGE_TEXT.schoolSummary}
          </Typography>

          {isSchoolSummaryError ? (
            <Typography color="error">{TODAY_PAGE_TEXT.schoolSummaryError}</Typography>
          ) : isSchoolSummaryLoading ? (
            <ClipLoader size={22} color="var(--admin-primary)" />
          ) : (
            <ButtonBase component={Link} to="../students" relative="path" sx={S.schoolSummaryMetricSx}>
              <Typography component="span" sx={S.schoolSummaryValueSx}>{studentCount}</Typography>
              <Typography component="span" sx={S.schoolSummaryLabelSx}>
                {TODAY_PAGE_TEXT.studentsCount}
              </Typography>
            </ButtonBase>
          )}
        </Paper>
      )}

      <Box sx={hasSchedule && hasLessons ? S.contentGridSx : undefined}>
        {hasSchedule && <CalendarWidget events={events} now={now} isLoading={isScheduleLoading} isError={isScheduleError}
          onRetry={retrySchedule} onCreate={canTeach ? scheduleLesson : undefined} />}

        {hasLessons && <Paper component="section" elevation={0} sx={S.sectionSx}>
          <Box sx={S.sectionHeaderSx}>
            <Typography component="h2" sx={S.sectionTitleSx}>
              {TODAY_PAGE_TEXT.recentLessons}
            </Typography>
            <Button onClick={openLessons} sx={S.textActionSx}>
              {TODAY_PAGE_TEXT.openAllLessons}
            </Button>
          </Box>

          {isLessonsError ? (
            <Alert severity="error">{TODAY_PAGE_TEXT.lessonsError}</Alert>
          ) : isLessonsLoading ? (
            <Box sx={S.stateSx}>
              <ClipLoader size={28} color="var(--admin-primary)" />
            </Box>
          ) : recentLessons.length === 0 ? (
            <Typography sx={S.stateSx}>{TODAY_PAGE_TEXT.emptyLessons}</Typography>
          ) : (
            <Box sx={S.listSx}>
              {recentLessons.map((lesson) => (
                <Button
                  key={lesson.id} data-testid={`today-lesson-${lesson.id}`}
                  endIcon={<ArrowForwardIcon />}
                  onClick={() => openLesson(lesson.id, lesson.title)}
                  sx={S.lessonButtonSx}
                >
                  <Box sx={S.itemTextSx}>
                    <Typography sx={S.itemTitleSx}>{lesson.title}</Typography>
                    {lesson.description && (
                      <Typography sx={S.itemDescriptionSx}>
                        {lesson.description}
                      </Typography>
                    )}
                  </Box>
                </Button>
              ))}
            </Box>
          )}
        </Paper>}
      </Box>
    </Box>
  );
}

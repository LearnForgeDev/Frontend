import { Alert, Box, Button, Skeleton, Stack, Typography } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import { Link } from 'react-router-dom';
import { getAgendaEvents } from '@/Services/Scheduling/utils/agenda.utils';
import { formatEventTimeRange } from '@/Services/Scheduling/utils/time.utils';
import { widgetIntervals } from '@/Services/Scheduling/utils/widgetIntervals.utils';
import { JoinButton } from '@/Services/Scheduling/components/JoinButton/JoinButton';
import { TODAY_PAGE_TEXT } from '../../TodayPage.const';
import type { CalendarWidgetProps } from './CalendarWidget.type';

export default function CalendarWidget({ events, now, isLoading, isError, onRetry, onCreate }: CalendarWidgetProps) {
  const intervals = widgetIntervals(events, now);
  const start = intervals.reduce((hour, item) => Math.min(hour, Math.floor(item.start)), 9);
  const end = intervals.reduce((hour, item) => Math.max(hour, Math.ceil(item.end)), 22);
  const hours = end - start;
  const dailyEvents = getAgendaEvents(events, now);
  const next = dailyEvents.find(event => Date.parse(event.end) > now.getTime());
  const joinEvent = isError || isLoading ? undefined : next;

  return (
    <Stack component="section" sx={{ minWidth: 0, border: '1px solid var(--app-border)', borderRadius: 3, bgcolor: 'var(--app-surface)' }}>
      <Stack
        component={Link}
        to="../schedule"
        relative="path"
        state={{ calendarDate: now.getTime(), calendarView: 'day' }}
        aria-labelledby="today-schedule-title"
        spacing={1.5}
        sx={{
          flexGrow: 1,
          p: 2,
          color: 'inherit',
          textDecoration: 'none',
          borderRadius: 'inherit',
          '&:hover #today-schedule-title': { textDecoration: 'underline' },
          '&:focus-visible': { outline: '3px solid var(--app-primary)', outlineOffset: 2 },
        }}
      >
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Typography component="h2" variant="subtitle1" id="today-schedule-title" sx={{ fontWeight: 700 }}>
            {TODAY_PAGE_TEXT.todaySchedule}
          </Typography>
          <ArrowForwardIcon fontSize="small" sx={{ color: 'var(--app-primary)' }} />
        </Stack>
        {isError ? <Alert severity="error">{TODAY_PAGE_TEXT.scheduleError}</Alert>
          : isLoading ? <Skeleton variant="rounded" height={224} aria-label="Загрузка расписания" /> : (
            <Box sx={{ display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)' }}>
              <Box aria-hidden="true" sx={{
                position: 'relative', minHeight: 224,
                bgcolor: 'var(--app-surface-subtle)',
                backgroundImage: 'linear-gradient(to bottom, var(--app-border) 1px, transparent 1px)',
                backgroundSize: `100% ${100 / hours}%`,
              }}>
                {intervals.map(item => (
                  <Box key={item.start} sx={{
                    position: 'absolute', top: `${100 * (item.start - start) / hours}%`, width: '100%',
                    height: `${100 * (item.end - item.start) / hours}%`, minHeight: 2,
                    bgcolor: 'var(--admin-primary-soft)', backgroundImage: item.events.length > 1
                      ? 'repeating-linear-gradient(45deg, transparent 0 3px,var(--app-primary) 3px 6px)' : undefined,
                  }} />
                ))}
              </Box>
              <Stack sx={{ p: 2, alignItems: 'center', textAlign: 'center', justifyContent: 'center', gap: 1 }}>
                <CalendarTodayRounded sx={{ color: 'var(--app-danger)' }} />
                {next ? (
                  <>
                    <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{next.title}</Typography>
                    <Typography>{formatEventTimeRange(next.start, next.end)}</Typography>
                  </>
                ) : <Typography variant="h6">
                  {dailyEvents.length ? 'Сегодня занятий больше нет' : TODAY_PAGE_TEXT.emptySchedule}
                </Typography>}
              </Stack>
            </Box>
          )}
      </Stack>
      {(isError || joinEvent || onCreate) && (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, px: 2, pb: 2 }}>
          {isError && <Button onClick={onRetry}>Повторить</Button>}
          {joinEvent && <JoinButton event={joinEvent} />}
          {onCreate && <Button onClick={onCreate}>Создать занятие</Button>}
        </Stack>
      )}
    </Stack>
  );
}

import { useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Skeleton, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import type { ScheduleEvent } from '@/Services/Scheduling/Scheduling.type';
import { getWeekDays } from '@/Services/Scheduling/utils/layout.utils';
import { getAgendaEvents } from '@/Services/Scheduling/utils/agenda.utils';
import { formatEventTimeRange, getHourSlots } from '@/Services/Scheduling/utils/time.utils';
import { formatSchedulePeriod } from '@/Services/Scheduling/utils/period.utils';
import { widgetIntervals } from '@/Services/Scheduling/utils/widgetIntervals.utils';
import { JoinButton } from '@/Services/Scheduling/components/JoinButton/JoinButton';
import type { CalendarWidgetProps } from './CalendarWidget.type';

export default function CalendarWidget({ events, now, isLoading, isError, onRetry, onOpenEvent, onOpenCalendar, onCreate }: CalendarWidgetProps) {
  const [view, setView] = useState<'day' | 'week'>('day');
  const [weekOffset, setWeekOffset] = useState(0);
  const [overlap, setOverlap] = useState<ScheduleEvent[]>([]);
  const week = view === 'week';
  const date = new Date(now);
  if (week) {
    date.setDate(date.getDate() + weekOffset * 7);
  }
  const days = week ? getWeekDays(date) : [date];
  const columns = days.map(day => widgetIntervals(events, day));
  const intervals = columns.flat();
  const start = intervals.reduce((hour, item) => Math.min(hour, Math.floor(item.start)), 9);
  const end = intervals.reduce((hour, item) => Math.max(hour, Math.ceil(item.end)), 22);
  const hours = getHourSlots(start, end - 1);
  const dailyEvents = getAgendaEvents(events, now);
  const next = dailyEvents.find(event => Date.parse(event.end) > now.getTime());
  const open = (items: ScheduleEvent[]) => {
    if (items.length === 1) {
      onOpenEvent(items[0].id);
    } else {
      setOverlap(items);
    }
  };
  return <Stack component="section" aria-label="Расписание на сегодня" spacing={1.5}
    sx={{ p: 2, minWidth: 0, border: '1px solid var(--app-border)', borderRadius: 3, bgcolor: 'var(--app-surface)' }}>
    <ToggleButtonGroup exclusive fullWidth size="small" value={view} aria-label="Вид календарного виджета" onChange={(_, value) => value && setView(value)}>
      <ToggleButton value="day">День</ToggleButton><ToggleButton value="week">Неделя</ToggleButton>
    </ToggleButtonGroup>
    {isError ? <Alert severity="error" action={<Button onClick={onRetry}>Повторить</Button>}>Не удалось загрузить расписание.</Alert>
      : isLoading ? <Skeleton variant="rounded" height={240} aria-label="Загрузка расписания" /> : <>
        {week && <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton aria-label="Предыдущая неделя" onClick={() => setWeekOffset(weekOffset - 1)}><ChevronLeftRounded /></IconButton>
          <Button onClick={() => setWeekOffset(0)}>Сегодня</Button>
          <IconButton aria-label="Следующая неделя" onClick={() => setWeekOffset(weekOffset + 1)}><ChevronRightRounded /></IconButton>
        </Stack>}
        {week && <Typography variant="caption" aria-live="polite">{formatSchedulePeriod(date, 'week')}</Typography>}
        <Box sx={{ display: 'grid', gridTemplateColumns: week ? '24px repeat(7,minmax(0,1fr))' : '28px minmax(0,1fr)', gap: '2px' }}>
          {week && <><span />{days.map(day => <Typography key={day.getTime()} variant="caption" align="center">
            {day.toLocaleDateString('ru-RU', { weekday: 'short' })} {day.getDate()}
          </Typography>)}</>}
          {week && <Box sx={{ display: 'grid', gridTemplateRows: `repeat(${hours.length},1fr)`, textAlign: 'right', pr: 0.5 }}>
            {hours.map(hour => <Typography variant="caption" key={hour}>{hour}</Typography>)}
          </Box>}
          {columns.map((column, i) => <Box key={days[i].getTime()} sx={{ position: 'relative', minHeight: 224,
            bgcolor: 'var(--app-surface-subtle)', backgroundImage: 'linear-gradient(to bottom, var(--app-border) 1px, transparent 1px)',
            backgroundSize: `100% ${100 / hours.length}%` }}>
            {column.map(item => <Box component="button" type="button" key={item.start}
              aria-label={item.events.map(event => event.title + ' ' + formatEventTimeRange(event.start, event.end)).join(', ')}
              onClick={() => open(item.events)} sx={{
                position: 'absolute', top: `${100 * (item.start - start) / hours.length}%`, left: 0, width: '100%',
                height: `${100 * (item.end - item.start) / hours.length}%`, minHeight: 2, p: 0, border: 0, cursor: 'pointer',
                bgcolor: 'var(--admin-primary-soft)', backgroundImage: item.events.length > 1
                  ? 'repeating-linear-gradient(45deg, transparent 0 3px,var(--app-primary) 3px 6px)' : undefined,
              }} />)}
          </Box>)}
          {!week && <Stack sx={{ p: 2, alignItems: 'center', textAlign: 'center', justifyContent: 'center', gap: 1 }}>
            <CalendarTodayRounded sx={{ color: 'var(--app-danger)' }} />
            {next ? <><Button onClick={() => onOpenEvent(next.id)}>{next.title}</Button>
              <Typography>{formatEventTimeRange(next.start, next.end)}</Typography><JoinButton event={next} /></>
              : <Typography variant="h6">{dailyEvents.length ? 'Сегодня занятий больше нет' : 'На сегодня занятий нет.'}</Typography>}
          </Stack>}
        </Box>
      </>}
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: 'auto' }}>
      <Button variant="outlined" onClick={() => onOpenCalendar(date, view)}>Открыть расписание</Button>
      {onCreate && <Button onClick={onCreate}>Создать занятие</Button>}
    </Stack>
    <Dialog open={overlap.length > 0} onClose={() => setOverlap([])} aria-labelledby="overlapping-classes">
      <DialogTitle id="overlapping-classes">Занятия в это время</DialogTitle>
      <DialogContent><Stack>{overlap.map(event => <Button key={event.id} onClick={() => {
          setOverlap([]);
          onOpenEvent(event.id);
        }}>
        {event.title} · {formatEventTimeRange(event.start, event.end)}</Button>)}</Stack></DialogContent>
      <DialogActions><Button onClick={() => setOverlap([])}>Закрыть</Button></DialogActions>
    </Dialog>
  </Stack>;
}

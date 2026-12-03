import { useState } from 'react';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { MONTH_NAMES_NOMINATIVE, WEEKDAY_SHORT_NAMES } from '../../Scheduling.const';
import { getMonthCalendarGrid, isSameDay, isToday } from '../../utils/time.utils';
import type { MiniCalendarProps } from './MiniCalendar.type';
import { styles } from './MiniCalendar.styles';

export function MiniCalendar({ selectedDate, onSelectDate }: MiniCalendarProps) {
  const [offset, setOffset] = useState(0);
  const month = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + offset, 1);
  return <Box sx={styles.root} aria-label="Выбор даты">
    <Box sx={styles.header}>
      <IconButton aria-label="Предыдущий месяц" onClick={() => setOffset(offset - 1)}><ChevronLeftIcon /></IconButton>
      <Typography sx={styles.monthTitle} aria-live="polite">{MONTH_NAMES_NOMINATIVE[month.getMonth()]} {month.getFullYear()}</Typography>
      <IconButton aria-label="Следующий месяц" onClick={() => setOffset(offset + 1)}><ChevronRightIcon /></IconButton>
    </Box>
    <Box sx={styles.grid}>
      {WEEKDAY_SHORT_NAMES.map(day => <Box key={day} sx={styles.weekday}>{day}</Box>)}
      {getMonthCalendarGrid(month.getFullYear(), month.getMonth()).flat().map(({ date, isCurrentMonth }) =>
        <ButtonBase key={date.getTime()} aria-label={date.toLocaleDateString('ru-RU', { dateStyle: 'full' })}
          aria-pressed={isSameDay(selectedDate, date)} aria-current={isToday(date) ? 'date' : undefined}
          sx={styles.dayButton(isCurrentMonth, isToday(date), isSameDay(selectedDate, date))}
          onClick={() => {
            setOffset(0);
            onSelectDate(date);
          }}>{date.getDate()}</ButtonBase>)}
    </Box>
  </Box>;
}

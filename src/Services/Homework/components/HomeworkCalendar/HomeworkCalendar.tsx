import { useState } from 'react';
import { Box, Button, ButtonBase, IconButton } from '@mui/material';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { WEEKDAY_SHORT_NAMES } from '@/Services/Scheduling/Scheduling.const';
import { formatLocalDateInput, formatMonthYearTitle, getMonthCalendarGrid, isoToLocalDateInput, isSameDay } from '@/Services/Scheduling/utils/time.utils';
import type { HomeworkCalendarProps } from './HomeworkCalendar.type';
import { styles } from './HomeworkCalendar.styles';

function groupByDay(homeworks: HomeworkCalendarProps['homeworks']) {
  const groups = new Map<string, HomeworkCalendarProps['homeworks']>();
  for (const homework of homeworks) {
    const key = homework.deadlineUtc ? isoToLocalDateInput(homework.deadlineUtc) || 'invalid' : 'undated';
    const items = groups.get(key) ?? [];
    items.push(homework);
    groups.set(key, items);
  }
  return groups;
}

function heading(day: string, today: Date) {
  if (day === 'invalid' || day === 'undated') {
    return { title: day === 'invalid' ? 'Срок недоступен' : 'Без срока' };
  }

  const date = new Date(`${day}T12:00:00`);
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const relative = isSameDay(date, today) ? 'Сегодня' : isSameDay(date, tomorrow) ? 'Завтра' : null;
  const fullDate = date.toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'long', year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  });
  const weekday = WEEKDAY_SHORT_NAMES[(date.getDay() + 6) % 7];
  return { title: relative ?? fullDate, subtitle: relative ? `${weekday}, ${fullDate}` : weekday };
}

export function HomeworkCalendar({ homeworks, today, selected, onSelect, renderItem }: HomeworkCalendarProps) {
  const groups = groupByDay(homeworks);
  const [month, setMonth] = useState(today);

  const moveMonth = (delta: number) => {
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));
    onSelect('');
  };
  const cells = getMonthCalendarGrid(month.getFullYear(), month.getMonth()).flat();

  return <Box sx={styles.root}>
    <Box component="section" aria-label="Календарь сроков сдачи" sx={styles.calendar}>
      <Box sx={styles.month}>
        <Box component="h2" aria-live="polite" sx={styles.name}>{formatMonthYearTitle(month, 'agenda')}</Box>
        <IconButton aria-label="Предыдущий месяц" onClick={() => moveMonth(-1)}><ChevronLeftRoundedIcon fontSize="small" /></IconButton>
        <IconButton aria-label="Следующий месяц" onClick={() => moveMonth(1)}><ChevronRightRoundedIcon fontSize="small" /></IconButton>
      </Box>
      <Box sx={styles.grid}>
        {WEEKDAY_SHORT_NAMES.map(day => <Box key={day} sx={styles.weekday}>{day}</Box>)}
        {cells.map(({ date, isCurrentMonth }) => {
          const key = formatLocalDateInput(date);
          if (!isCurrentMonth) {
            return <span key={key} />;
          }

          return <ButtonBase key={key} sx={styles.day} disabled={!groups.has(key)}
            aria-label={date.toLocaleDateString('ru-RU', { dateStyle: 'full' })}
            aria-pressed={selected === key} aria-current={isSameDay(date, today) ? 'date' : undefined}
            onClick={() => onSelect(selected === key ? '' : key)}>{date.getDate()}</ButtonBase>;
        })}
      </Box>
      {selected && <Button fullWidth onClick={() => onSelect('')} sx={styles.clear}>Все сроки</Button>}
    </Box>
    <Box sx={styles.agenda}>
      {Array.from(groups, ([day, items]) => {
        if (selected && day !== selected) {
          return null;
        }
        const { title, subtitle } = heading(day, today);
        return <section key={day}>
          <Box sx={styles.label}>
            <Box component="h2" sx={styles.name}>{title}</Box>
            {subtitle && <span>{subtitle}</span>}
            <Box component="span" sx={styles.count}>{items.length}</Box>
          </Box>
          <Box component="ul" aria-label={title} sx={styles.items}>{items.map(renderItem)}</Box>
        </section>;
      })}
    </Box>
  </Box>;
}

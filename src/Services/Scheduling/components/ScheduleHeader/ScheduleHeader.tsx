import { useRef, useState } from 'react';
import { Box, Button, IconButton, MenuItem, Popover, TextField, Typography, useMediaQuery, useTheme } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { useSchedulingContext } from '@/Storage/SchedulingContext/SchedulingContext';
import type { ScheduleView } from '@/Storage/SchedulingContext/SchedulingContext';
import { ViewToggle } from '../ScheduleGrid/ViewToggle';
import { MiniCalendar } from '../MiniCalendar/MiniCalendar';
import { useScheduleNavigation } from '../../hooks/useScheduleNavigation/useScheduleNavigation';
import type { ScheduleHeaderProps } from './ScheduleHeader.type';
import { styles } from './ScheduleHeader.styles';

export function ScheduleHeader({ canManage, onCreate }: ScheduleHeaderProps) {
  const narrow = useMediaQuery(useTheme().breakpoints.down('md'));
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const previousButton = useRef<HTMLButtonElement>(null);
  const { view, setView, selectedDate, setSelectedDate } = useSchedulingContext();
  const navigation = useScheduleNavigation();
  const create = canManage && <Button variant="contained" data-testid="schedule-create" aria-label="Новое занятие"
    onClick={onCreate} startIcon={<AddRoundedIcon />} sx={styles.createButton}>
    <Box component="span" sx={styles.createLabel}>Создать занятие</Box>
  </Button>;
  const picker = <MiniCalendar key={selectedDate.toDateString()} selectedDate={selectedDate}
    onSelectDate={day => {
      setSelectedDate(day);
      setAnchor(null);
    }} />;
  const nav = <>
    {navigation.showToday && <Button color="inherit" data-testid="schedule-today" onClick={() => {
      previousButton.current?.focus();
      navigation.goToday();
    }}>Сегодня</Button>}
    <IconButton ref={previousButton} data-testid="schedule-previous" aria-label={navigation.previousLabel} onClick={navigation.goPrevious}><ChevronLeftRoundedIcon /></IconButton>
    <IconButton data-testid="schedule-next" aria-label={navigation.nextLabel} onClick={navigation.goNext}><ChevronRightRoundedIcon /></IconButton>
  </>;
  useHeader({ title: 'Расписание', actions: narrow ? create : <>
    <Typography component="h2" sx={styles.period} aria-live="polite">{navigation.title}</Typography>
    {nav}
    <TextField select size="small" value={view} slotProps={{ select: { inputProps: { 'aria-label': 'Вид расписания' } } }}
      onChange={event => setView(event.target.value as ScheduleView)}>
      <MenuItem value="day">День</MenuItem><MenuItem value="week">Неделя</MenuItem><MenuItem value="agenda">События</MenuItem>
    </TextField>
  </> });
  if (!narrow) {
    return <Box component="aside" aria-label="Навигация по календарю" sx={styles.sidebar}>{create}{picker}</Box>;
  }
  return <Box sx={styles.mobileBar}>
    <Box sx={styles.mobileNav}>
      <IconButton aria-label="Выбрать дату" onClick={event => setAnchor(event.currentTarget)}><CalendarMonthRoundedIcon /></IconButton>
      {nav}
    </Box>
    <Typography component="h2" sx={styles.period} aria-live="polite">{navigation.title}</Typography>
    <ViewToggle />
    <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}>{picker}</Popover>
  </Box>;
}

import { Box, useMediaQuery, useTheme } from '@mui/material';
import { useSchedulingContext } from '@/Storage/SchedulingContext/SchedulingContext';
import { SLOT_HEIGHT_PX, WEEK_GRID_INITIAL_HOUR, WEEK_GRID_START_HOUR } from '../../Scheduling.const';
import { getWeekDays } from '../../utils/layout.utils';
import { HourRail } from './HourRail';
import { DayColumn } from './DayColumn';
import { WeekAgenda } from '../WeekAgenda/WeekAgenda';
import type { GridProps } from './ScheduleGrid.type';
import { styles } from './ScheduleGrid.styles';

function setInitialWeekScroll(grid: HTMLElement | null) {
  const workspace = grid?.closest('main');
  if (workspace) {
    workspace.scrollTop = (WEEK_GRID_INITIAL_HOUR - WEEK_GRID_START_HOUR) * SLOT_HEIGHT_PX;
  }
}

export function WeekGrid(props: GridProps) {
  const { selectedDate } = useSchedulingContext();
  const theme = useTheme();
  const isNarrow = useMediaQuery(theme.breakpoints.down('md'));
  if (isNarrow) {
    return <WeekAgenda {...props} />;
  }
  return (
    <Box component="section" ref={setInitialWeekScroll} sx={styles.weekRoot} aria-label="Временная сетка недели">
      <HourRail withHeaderSpacer />
      {getWeekDays(selectedDate).map(day => <DayColumn key={day.toISOString()} date={day} {...props} />)}
    </Box>
  );
}

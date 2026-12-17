import { Box, useMediaQuery, useTheme } from '@mui/material';
import { useSchedulingContext } from '@/Storage/SchedulingContext/SchedulingContext';
import { getWeekDays } from '../../utils/layout.utils';
import { HourRail } from './HourRail';
import { DayColumn } from './DayColumn';
import { WeekAgenda } from '../WeekAgenda/WeekAgenda';
import type { GridProps } from './ScheduleGrid.type';
import { styles } from './ScheduleGrid.styles';

function resetWorkspaceScroll(grid: HTMLElement | null) {
  const workspace = grid?.closest('main');
  if (workspace) {
    workspace.scrollTop = 0;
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
    <Box component="section" ref={resetWorkspaceScroll} sx={styles.weekRoot} aria-label="Временная сетка недели">
      <HourRail withHeaderSpacer />
      {getWeekDays(selectedDate).map(day => <DayColumn key={day.toISOString()} date={day} {...props} />)}
    </Box>
  );
}

import { Alert, Box, Button, Skeleton } from '@mui/material';
import { ScheduleHeader } from './components/ScheduleHeader/ScheduleHeader';
import { EventDetailModal } from './components/EventDetailModal/EventDetailModal';
import { DeleteEventDialog } from './components/DeleteEventDialog/DeleteEventDialog';
import { WeekGrid } from './components/ScheduleGrid/WeekGrid';
import { ScheduleEventList } from './components/ScheduleEventList/ScheduleEventList';
import { CreateEventModal } from './components/CreateEventModal/CreateEventModal';
import { useSchedulePage } from './hooks/useSchedulePage/useSchedulePage';
import { ERROR_ALERT_TEXT, RETRY_BUTTON_TEXT, UNAVAILABLE_EVENT_TEXT } from './SchedulePage.const';
import { styles } from './SchedulePage.styles';

export function SchedulePageContent() {
  const page = useSchedulePage();
  return (
    <Box sx={styles.root} data-testid="schedule-workspace">
      <ScheduleHeader canManage={page.canManage} onCreate={page.openCreate} />
      <Box sx={styles.body}>
        {page.isLinkUnavailable && <Alert severity="info" onClose={page.dismissLink}>{UNAVAILABLE_EVENT_TEXT}</Alert>}
        {page.isError ? (
          <Alert severity="error" action={<Button color="inherit" onClick={() => { void page.refetch(); }}>{RETRY_BUTTON_TEXT}</Button>}>{ERROR_ALERT_TEXT}</Alert>
        ) : (
          <>
            {page.isLoading && <Skeleton variant="rectangular" sx={styles.loading} aria-label="Загрузка расписания" />}
            <Box component="section" sx={styles.calendar(page.isLoading)} aria-label="Календарь занятий" aria-busy={page.isLoading}
              data-testid={page.isLoading ? 'schedule-loading' : 'schedule-calendar'}>
              {page.view === 'week' ? <WeekGrid {...page.gridProps} /> : page.view === 'day' ? (
                <Box sx={styles.list}><ScheduleEventList events={page.agendaEvents} dateLabel={page.agendaDateLabel} onSelectEvent={page.gridProps.onSelectEvent} /></Box>
              ) : <Box sx={styles.list}><ScheduleEventList events={page.weekAgendaEvents} dateLabel="Занятия на неделю" emptyText="На эту неделю занятий нет." onSelectEvent={page.gridProps.onSelectEvent} /></Box>}
            </Box>
          </>
        )}
      </Box>
      <EventDetailModal event={page.selectedEvent} canManage={page.canManage} isDeleting={page.isDeleting} onClose={page.closeDetails} onEdit={page.openEdit} onDelete={page.requestDelete} onRetryLink={page.retryDetailsLink} />
      {page.dialog?.type === 'create' && <CreateEventModal initialDate={page.dialog.date} initialStartTime={page.dialog.startTime} initialEndTime={page.dialog.endTime} onClose={page.closeDialog} />}
      {page.dialog?.type === 'edit' && <CreateEventModal event={page.dialog.event} onClose={page.closeDialog} />}
      {page.dialog?.type === 'delete' && <DeleteEventDialog title={page.dialog.event.title} dateLabel={page.deleteDateLabel} isPending={page.isDeleting} hasError={page.deleteFailed} onCancel={page.closeDialog} onConfirm={page.confirmDelete} />}
    </Box>
  );
}

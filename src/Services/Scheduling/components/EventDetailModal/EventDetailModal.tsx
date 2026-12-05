import type { EventDetailModalProps } from './EventDetailModal.type';
export type { EventDetailModalProps } from './EventDetailModal.type';
import { Alert, Box, Button, Dialog, DialogContent, IconButton, Tooltip } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import { EventDetailPanel } from '@/Services/Scheduling/components/EventDetailPanel/EventDetailPanel';
import { buildGoogleCalendarUrl } from '@/Services/Scheduling/utils/gcalendar.utils';

import { CLOSE_ARIA_LABEL, DIALOG_ARIA_LABEL, EDIT_TOOLTIP, DELETE_TOOLTIP, GCAL_TOOLTIP } from './EventDetailModal.const';
import { styles } from './EventDetailModal.styles';

export function EventDetailModal({
  event,
  canManage,
  isDeleting,
  onClose,
  onEdit,
  onDelete,
  onRetryLink,
}: EventDetailModalProps) {
  const open = Boolean(event);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      slotProps={{ paper: { sx: styles.dialogPaper, 'aria-label': DIALOG_ARIA_LABEL } }}
    >
      <Box sx={styles.header}>
        {event && canManage && onEdit && (
          <Tooltip title={EDIT_TOOLTIP}>
            <IconButton
              size="small"
              onClick={() => onEdit(event)}
              data-testid="schedule-event-edit"
              aria-label={EDIT_TOOLTIP}
              sx={styles.actionButton}
            >
              <EditIcon />
            </IconButton>
          </Tooltip>
        )}
        {event && canManage && (
          <Tooltip title={DELETE_TOOLTIP}>
            <IconButton
              size="small"
              onClick={() => onDelete(event.id)}
              disabled={isDeleting}
              data-testid="schedule-event-delete"
              aria-label={DELETE_TOOLTIP}
              sx={styles.deleteButton}
            >
              <DeleteIcon />
            </IconButton>
          </Tooltip>
        )}
        {event && (
          <Tooltip title={GCAL_TOOLTIP}>
            <IconButton
              size="small"
              component="a"
              data-testid="schedule-google-calendar"
              href={buildGoogleCalendarUrl(event)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={GCAL_TOOLTIP}
              sx={styles.actionButton}
            >
              <CalendarTodayIcon />
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title={CLOSE_ARIA_LABEL}>
          <IconButton
            size="small"
            data-testid="schedule-event-close"
            aria-label={CLOSE_ARIA_LABEL}
            onClick={onClose}
            sx={styles.actionButton}
          >
            <CloseIcon />
          </IconButton>
        </Tooltip>
      </Box>
      <DialogContent sx={styles.content}>
        {onRetryLink && (
          <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={onRetryLink}>Повторить</Button>}>
            Не удалось создать ссылку на занятие.
          </Alert>
        )}
        <EventDetailPanel
          event={event}
          canManage={canManage}
        />
      </DialogContent>
    </Dialog>
  );
}

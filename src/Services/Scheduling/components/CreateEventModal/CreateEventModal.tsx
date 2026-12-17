import type { CreateEventModalProps } from './CreateEventModal.type';
export type { CreateEventModalProps } from './CreateEventModal.type';
import { MAX_OCCURRENCES } from '../../utils/recurrence.utils';
import { Alert, Box, Button, TextField, Typography } from '@mui/material';
import { ClipLoader } from 'react-spinners';
import { Modal } from '@/Assets/Components/Modal/Modal';
import { useEventEditor } from '../../hooks/useEventEditor/useEventEditor';

import { EventAttendeePicker } from '../EventAttendeePicker/EventAttendeePicker';
import { MODAL_TITLE_CREATE, MODAL_TITLE_EDIT, LABEL_TITLE, LABEL_DESCRIPTION, LABEL_DATE, LABEL_START_TIME, LABEL_END_TIME, BUTTON_CANCEL, BUTTON_SUBMIT_CREATE, BUTTON_SUBMIT_EDIT, STUDENTS_LOADING_TEXT, STUDENTS_ERROR_TEXT, STUDENTS_RETRY_TEXT, SAVING_TEXT, STUDENTS_LOADER_SIZE } from './CreateEventModal.const';
import { styles } from './CreateEventModal.styles';

export function CreateEventModal(props: CreateEventModalProps) {
  const editor = useEventEditor(props);
  return (
    <Modal title={editor.isEdit ? MODAL_TITLE_EDIT : MODAL_TITLE_CREATE} onClose={props.onClose} disableClose={editor.isSaving}>
      <Box component="form" sx={styles.form} onSubmit={event => {
        event.preventDefault();
        editor.submit();
      }} noValidate>
        <TextField label={LABEL_TITLE} value={editor.form.title} onChange={event => editor.setField('title', event.target.value)} slotProps={{ htmlInput: { 'data-testid': 'schedule-form-title' } }} required fullWidth disabled={editor.fieldsDisabled} autoFocus />
        <TextField label={LABEL_DESCRIPTION} value={editor.form.description} onChange={event => editor.setField('description', event.target.value)} slotProps={{ htmlInput: { 'data-testid': 'schedule-form-description' } }} multiline minRows={2} fullWidth disabled={editor.fieldsDisabled} />
        <TextField label={LABEL_DATE} type="date" value={editor.form.date} onChange={event => editor.setField('date', event.target.value)} slotProps={{ htmlInput: { 'data-testid': 'schedule-form-date' }, inputLabel: { shrink: true } }} required fullWidth disabled={editor.fieldsDisabled} />
        <Box sx={styles.row}>
          <TextField label={LABEL_START_TIME} type="time" value={editor.form.startTime} onChange={event => editor.setField('startTime', event.target.value)} slotProps={{ htmlInput: { 'data-testid': 'schedule-form-start-time' }, inputLabel: { shrink: true } }} required fullWidth disabled={editor.fieldsDisabled} />
          <TextField label={LABEL_END_TIME} type="time" value={editor.form.endTime} onChange={event => editor.setField('endTime', event.target.value)} slotProps={{ htmlInput: { 'data-testid': 'schedule-form-end-time' }, inputLabel: { shrink: true } }} required fullWidth disabled={editor.fieldsDisabled} />
        </Box>
        {!editor.isEdit && <Box sx={styles.row}>
          <TextField select label="Повтор" value={editor.form.frequency} fullWidth disabled={editor.fieldsDisabled}
            onChange={event => editor.setField('frequency', event.target.value)}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
            <option value="none">Не повторять</option>
            <option value="daily">Каждый день</option>
            <option value="weekly">Каждую неделю</option>
            <option value="biweekly">Каждые две недели</option>
            <option value="monthly">Каждый месяц</option>
          </TextField>
          {editor.repeating && <TextField label="Всего занятий" type="number" value={editor.form.count} required fullWidth
            disabled={editor.fieldsDisabled} onChange={event => editor.setField('count', event.target.value)}
            slotProps={{ htmlInput: { min: 2, max: MAX_OCCURRENCES, step: 1 } }} />}
        </Box>}
        {editor.repeating && <Typography variant="body2" color="text.secondary">
          {editor.isSaving ? `Создано ${editor.confirmed} из ${editor.form.count}` : 'Первое занятие входит в общее число. Каждое занятие можно изменить или удалить отдельно.'}
        </Typography>}
        {editor.retrySeries && <Alert severity="warning">Создание прервано. Подтверждено {editor.confirmed} из {editor.form.count}. При повторе проверим расписание и добавим только недостающие занятия.</Alert>}
        {editor.studentsLoading && <Box sx={styles.studentsStatus} role="status"><ClipLoader size={STUDENTS_LOADER_SIZE} /><Typography variant="body2" color="text.secondary">{STUDENTS_LOADING_TEXT}</Typography></Box>}
        {editor.studentsError && <Alert severity="error" action={<Button onClick={editor.retryStudents}>{STUDENTS_RETRY_TEXT}</Button>}>{STUDENTS_ERROR_TEXT}</Alert>}
        <EventAttendeePicker options={editor.attendeeOptions} selected={editor.selectedAttendees}
          disabled={editor.fieldsDisabled || editor.isAudienceUnavailable} hasStudents={editor.hasStudents}
          withoutAttendees={editor.form.withoutAttendees} onChange={editor.setAttendees}
          onSelectAll={editor.selectAllStudents} onWithoutAttendeesChange={editor.setWithoutAttendees} />
        {editor.form.error && <Typography color="error" variant="body2" role="alert">{editor.form.error}</Typography>}
        <Box sx={styles.actions}>
          <Button data-testid="schedule-form-cancel" onClick={props.onClose} disabled={editor.isSaving}>{BUTTON_CANCEL}</Button>
          <Button data-testid="schedule-form-submit" type="submit" variant="contained" disabled={editor.isSaving || editor.isAudienceUnavailable}>{editor.isSaving ? SAVING_TEXT : editor.retrySeries ? "Продолжить" : editor.isEdit ? BUTTON_SUBMIT_EDIT : BUTTON_SUBMIT_CREATE}</Button>
        </Box>
      </Box>
    </Modal>
  );
}

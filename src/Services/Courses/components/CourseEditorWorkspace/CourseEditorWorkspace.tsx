import { useId, useState } from 'react';
import { ArrowBackRounded } from '@mui/icons-material';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import { useWorkspaceExitGuard } from '@/Services/AppShell/hooks/useWorkspaceExit';
import type { CourseEditorWorkspaceProps } from './CourseEditorWorkspace.type';
import { useCourseEditor } from '../../hooks/useCourseEditor';
import { useCourseResourceCreation } from '../../hooks/useCourseResourceCreation';
import { useCourseDismissal } from '../../hooks/useCourseDismissal';
import { COURSE_DESCRIPTION_MAX_LENGTH, COURSE_TITLE_MAX_LENGTH } from '../../validation/courseValidation.const';
import CourseState from '../CourseState/CourseState';
import CourseProgramBuilder from '../CourseProgramBuilder/CourseProgramBuilder';
import CourseAccessPicker from '../CourseAccessPicker/CourseAccessPicker';
import CourseStudentPicker from '../CourseStudentPicker/CourseStudentPicker';
import { styles } from './CourseEditorWorkspace.styles';

const EDITOR_TABS = [
  { id: 'general', label: 'Основное' },
  { id: 'program', label: 'Программа' },
  { id: 'access', label: 'Доступ' },
] as const;

export default function CourseEditorWorkspace({ schoolPublicId, course, onClose, onSaved }: CourseEditorWorkspaceProps) {
  const editor = useCourseEditor(schoolPublicId, onSaved, course);
  const resourceCreation = useCourseResourceCreation(schoolPublicId, editor.refreshOptions);
  const dismissal = useCourseDismissal(editor.form, editor.isSaving, onClose);
  useWorkspaceExitGuard(dismissal.requestNavigation);
  const [tab, setTab] = useState<(typeof EDITOR_TABS)[number]['id']>(course ? 'program' : 'general');
  const id = useId();
  const title = course ? editor.form.title.trim() || course.title : 'Новый курс';
  const hasOptions = !editor.isLoading && !editor.isError;
  const saveDisabled = editor.isSaving || editor.isSaveBlocked || !hasOptions;
  const submit = () => {
    const name = editor.form.title.trim();
    if (!name || name.length > COURSE_TITLE_MAX_LENGTH || editor.form.description.trim().length > COURSE_DESCRIPTION_MAX_LENGTH) {
      setTab('general');
    }
    void editor.submit();
  };

  return (
    <Box component="form" sx={styles.form} noValidate onSubmit={event => {
      event.preventDefault();
      submit();
    }}>
      <Box component="header" sx={styles.header}>
        <Box sx={styles.frame}>
          <Box sx={styles.heading}>
            <Box sx={styles.titleGroup}>
              <Button type="button" startIcon={<ArrowBackRounded />} onClick={dismissal.requestClose} disabled={editor.isSaving} sx={styles.back}>{course ? 'К курсу' : 'Курсы'}</Button>
              <Typography component="h1" sx={styles.title}>{title}</Typography>
            </Box>
            <Box sx={styles.actions}>
              <Button type="button" sx={styles.cancel} onClick={dismissal.requestClose} disabled={editor.isSaving}>Отмена</Button>
              <Button type="submit" variant="contained" disabled={saveDisabled}>
                {editor.isSaving ? 'Сохраняем…' : course ? 'Сохранить' : 'Создать курс'}
              </Button>
            </Box>
          </Box>
          <Tabs value={tab} onChange={(_, value: (typeof EDITOR_TABS)[number]['id']) => setTab(value)} aria-label="Разделы конструктора" sx={styles.tabs}>
            {EDITOR_TABS.map(({ id: tabId, label }) => <Tab key={tabId} id={`${id}-${tabId}-tab`} aria-controls={`${id}-${tabId}-panel`} value={tabId} label={label} />)}
          </Tabs>
        </Box>
      </Box>
      <Box sx={[styles.frame, styles.body]}>
        {editor.errorMessage && <Alert severity="error">{editor.errorMessage}</Alert>}
        <Box role="tabpanel" id={`${id}-general-panel`} aria-labelledby={`${id}-general-tab`} hidden={tab !== 'general'}>
          <Box sx={styles.panel}>
            <Typography component="h2" variant="h6">Основное</Typography>
            <TextField label="Название курса" value={editor.form.title} onChange={event => editor.setField('title', event.target.value)} required fullWidth disabled={editor.isSaving} />
            <TextField label="Описание" value={editor.form.description} onChange={event => editor.setField('description', event.target.value)} multiline minRows={3} fullWidth disabled={editor.isSaving} />
          </Box>
        </Box>
        {editor.isLoading && <CourseState kind="loading" title="Загружаем статьи и учеников" />}
        {editor.isError && <CourseState kind="error" title="Не удалось загрузить состав курса" actionLabel="Повторить" onAction={editor.retry} />}
        {hasOptions && editor.hasOptionsError && <Alert severity="warning" action={<Button type="button" onClick={editor.retry}>Повторить</Button>}>
          Не удалось обновить состав курса. Показываем сохранённые данные.
        </Alert>}
        {hasOptions && <>
          <Box role="tabpanel" id={`${id}-program-panel`} aria-labelledby={`${id}-program-tab`} hidden={tab !== 'program'}>
            {editor.homeworkError && <Alert severity="warning" sx={{ mb: 2 }} action={<Button type="button" onClick={editor.retry}>Повторить</Button>}>Не удалось загрузить домашние задания. Остальные блоки доступны.</Alert>}
            <CourseProgramBuilder blocks={editor.form.blocks} resources={editor.resources} onChange={editor.setBlocks}
              eventsDescending={editor.eventsDescending} onSortEvents={editor.sortEvents}
              disabled={editor.isSaving} isRefreshingEvents={editor.isRefreshingOptions} {...resourceCreation} />
          </Box>
          <Box role="tabpanel" id={`${id}-access-panel`} aria-labelledby={`${id}-access-tab`} hidden={tab !== 'access'}>
            <Box sx={styles.panel}>
              <CourseAccessPicker mode={editor.form.accessMode} onModeChange={editor.setAccessMode} groups={editor.groupOptions} selectedGroupIds={editor.form.groupIds} onGroupsChange={editor.setGroups} disabled={editor.isSaving} />
              {editor.form.accessMode === 'selected' && <CourseStudentPicker options={editor.studentOptions} selectedIds={editor.form.studentPublicIds} onChange={editor.setStudents} disabled={editor.isSaving} />}
            </Box>
          </Box>
        </>}
      </Box>
      <Dialog open={editor.needsCompletionChoice} onClose={editor.cancelCompletionChoice} aria-labelledby={`${id}-completion`}>
        <DialogTitle id={`${id}-completion`}>Сохранить отметки о прохождении?</DialogTitle>
        <DialogContent>Условия или содержимое блоков изменились.</DialogContent>
        <DialogActions sx={styles.dialogActions}>
          <Button type="button" onClick={editor.cancelCompletionChoice} autoFocus>Продолжить редактирование</Button>
          <Button type="button" color="warning" disabled={editor.isSaving} onClick={() => void editor.submit(false)}>Сбросить прохождение</Button>
          <Button type="button" variant="contained" disabled={editor.isSaving} onClick={() => void editor.submit(true)}>Сохранить прохождение</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={dismissal.needsConfirmation} onClose={dismissal.keepEditing} aria-labelledby={`${id}-discard`}>
        <DialogTitle id={`${id}-discard`}>Закрыть без сохранения?</DialogTitle>
        <DialogActions sx={styles.dialogActions}>
          <Button type="button" onClick={dismissal.keepEditing} autoFocus>Продолжить</Button>
          <Button type="button" color="error" onClick={dismissal.discard} disabled={editor.isSaving}>Не сохранять</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

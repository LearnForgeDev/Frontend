import { Alert, Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { getIsPhoneDevice } from '@/Assets/device.utils';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { useLessonEditor } from '../../hooks/useLessonEditor/useLessonEditor';
import LessonEditorContainer from '../LessonEditorContainer/LessonEditorContainer';
import LessonEditorStatus from '../LessonEditorStatus/LessonEditorStatus';
import type { LessonWorkspaceProps } from './LessonWorkspace.type';

function Status({ view }: { view: ReturnType<typeof useLessonEditor> }) {
  const navigate = useNavigate();
  useHeader({ title: view.lesson?.title ?? 'Статья', back: { label: 'К статьям', onClick: () => navigate('/app/lessons') } });
  return <LessonEditorStatus {...view} />;
}

export default function LessonWorkspace({ lessonId, requestedEditMode }: LessonWorkspaceProps) {
  const view = useLessonEditor({ lessonId });
  const { capabilities } = useCurrentSchool();
  const phone = getIsPhoneDevice();
  const blocked = requestedEditMode && capabilities.canTeach && phone;
  const editing = requestedEditMode && capabilities.canTeach && !phone;
  return <Box className="lesson-id-page">
    {view.isLoading || view.isError || view.isUnavailable || !view.lesson || !view.editorState ? <Status view={view} /> : <>
      {blocked && <Alert severity="info">На телефоне статью можно только читать. Для редактирования откройте её на планшете или компьютере.</Alert>}
      <LessonEditorContainer key={view.schoolPublicId + ':' + lessonId + ':' + editing} schoolPublicId={view.schoolPublicId} lesson={view.lesson} document={view.editorState} isEditMode={editing} />
    </>}
  </Box>;
}

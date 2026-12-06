import dynamic from 'next/dynamic';
import { useId, useState } from 'react';
import { Alert, Button, useMediaQuery } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { ClipLoader } from 'react-spinners';
import { getIsPhoneDevice } from '@/Assets/device.utils';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';
import { useLessonEditing } from '../../hooks/useLessonEditing';
import { isLessonDocumentEmpty } from '../../hooks/useLessonEditor/useLessonEditor.utils';
import ArticlePreviewPanel from '../ArticlePreviewPanel/ArticlePreviewPanel';
import RenameLessonDialog from '../RenameLessonDialog/RenameLessonDialog';
import type { LessonEditorContainerProps } from './LessonEditorContainer.type';

const TextEditor = dynamic(() => import('../TextEditor/TextEditor'), {
  ssr: false,
  loading: ({ error }) => {
    if (error) {
      throw error;
    }
    return <ClipLoader color="var(--app-primary)" aria-label="Загрузка редактора" />;
  },
});

export default function LessonEditorContainer({ schoolPublicId, lesson, document, isEditMode }: LessonEditorContainerProps) {
  const view = useLessonEditing(schoolPublicId, lesson, isEditMode, document);
  const navigate = useNavigate();
  const { capabilities } = useCurrentSchool();
  const wide = useMediaQuery('(min-width:1000px)');
  const [showCard, setShowCard] = useState<boolean>();
  const [uploading, setUploading] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const cardPanelId = useId();
  const panelOpen = isEditMode && (showCard ?? wide);
  useHeader({
    title: lesson.title, back: { label: 'К статьям', onClick: () => navigate('/app/lessons') },
    actions: <>
      {capabilities.canTeach && !getIsPhoneDevice() && <Button size="small" data-testid="lesson-rename" disabled={view.isSaving} onClick={() => setRenaming(true)}>Переименовать</Button>}
      {isEditMode && <>
        <Button size="small" disabled={uploading} aria-expanded={panelOpen} aria-controls={cardPanelId} onClick={() => setShowCard(!panelOpen)}>Карточка статьи</Button>
        <Button data-testid="editor-save" variant="contained" disabled={uploading || view.isSaving || view.hasConflict} onClick={() => void view.saveDocument()}>
          {view.isSaving ? 'Публикуем…' : view.status === 'error' ? 'Повторить сохранение' : 'Опубликовать'}
        </Button>
      </>}
    </>,
  });
  return <>
    {view.hasConflict && <Alert severity="warning" action={<Button color="inherit" onClick={view.loadCurrentVersion}>Загрузить версию с сервера</Button>}>
      Статья изменена на сервере. Скопируйте нужные изменения: загрузка актуальной версии удалит этот черновик.
    </Alert>}
    {view.storageFailed && <Alert severity="warning">Не удалось сохранить черновик на устройстве. Сохраните статью перед выходом.</Alert>}
    <div className={panelOpen ? 'article-workspace with-preview' : 'article-workspace'}>
      <div className="article-document">
        {!isEditMode && isLessonDocumentEmpty(document) ? <Alert severity="info">В статье пока нет содержимого.</Alert> : <TextEditor
          id={lesson.id} isEditMode={isEditMode} editorState={view.initialDocument}
          isSaving={view.isSaving} onDraft={view.recordDraft} />}
        {isEditMode && <div className="article-save-status" role={view.status === 'error' ? 'alert' : 'status'}>
          {view.isSaving ? 'Сохраняем на сервере…' : view.status === 'error' ? 'Не удалось сохранить. Черновик остаётся в редакторе.' : view.status === 'draft' ? 'Есть несохранённые изменения' : 'Сохранено на сервере'}
        </div>}
      </div>
      {isEditMode && <div id={cardPanelId} inert={!panelOpen} className="article-panel-wrap">
        <ArticlePreviewPanel title={lesson.title} lessonId={lesson.id} school={schoolPublicId} document={view.current} disabled={uploading || view.isSaving} onChoose={view.chooseCover} onUploadPending={setUploading} />
      </div>}
    </div>
    {renaming && <RenameLessonDialog schoolPublicId={schoolPublicId} lesson={lesson} onClose={() => setRenaming(false)} />}
  </>;
}

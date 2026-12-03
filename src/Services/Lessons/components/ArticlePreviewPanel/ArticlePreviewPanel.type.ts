import type { ArticleCover, ArticleDocument } from '../../articlePreview.content.type';

export interface ArticlePreviewPanelProps {
  title: string;
  school: string;
  lessonId: string;
  document: ArticleDocument;
  disabled: boolean;
  onChoose: (choice?: ArticleCover) => void;
  onUploadPending: (pending: boolean) => void;
}

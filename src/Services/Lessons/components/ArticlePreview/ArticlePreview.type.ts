import type { ReactNode } from 'react';
import type { ArticlePreview } from '../../articlePreview.content.type';

export interface ArticlePreviewProps {
  title: string;
  school: string;
  lessonId: string;
  preview?: ArticlePreview | null;
  actions?: ReactNode;
}

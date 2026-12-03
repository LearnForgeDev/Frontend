import type { ArticlePreview } from '../../articlePreview.content.type';


export interface FileManagerProps {
  onOpenLesson?: (id: string, title: string) => void;
}
export interface LessonFolder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt?: string;
  color?: string;
}

export interface Lesson {
  id: string;
  publicId: string;
  title: string;
  description?: string;
  preview?: ArticlePreview | null;
  lessonJsonFile?: {
    publicId: string;
    fileName: string;
    storageKey: string;
  };
  authorId?: number;
  updatedAt?: string;
  status?: string;
  content?: unknown;
  folderId?: string | null;
}

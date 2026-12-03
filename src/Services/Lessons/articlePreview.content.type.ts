import type { SerializedDocument } from '@lexical/file';

export type ArticleCover = { mode: 'upload' | 'image' | 'passage'; value: string };
export type ArticleDocument = SerializedDocument & { card?: ArticleCover };
export interface ArticlePreview {
  image?: string | null;
  excerpt: string;
  passage?: string | null;
}

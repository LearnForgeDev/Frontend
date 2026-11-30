import { describe, expect, it } from 'vitest';
import { getArticlePreview } from './articlePreview.content';
import type { ArticleDocument } from './articlePreview.content.type';

const document = { editorState: { root: { children: [
  { type: 'paragraph', children: [{ type: 'text', text: 'Теорема ' }, { type: 'link', children: [{ type: 'text', text: 'Пифагора' }] }] },
  { type: 'paragraph', children: [{ type: 'image', src: 'https://example.test/one.png' }, { type: 'image', src: 'https://example.test/two.png' }] },
] } } } as unknown as ArticleDocument;

describe('article preview', () => {
  it('resolves automatic, selected image, and selected passage covers from the live document', () => {
    expect(getArticlePreview(document, 'school').preview).toMatchObject({ image: 'https://example.test/one.png', excerpt: 'Теорема Пифагора' });
    expect(getArticlePreview(document, 'school', { mode: 'image', value: 'https://example.test/two.png' }).preview.image).toBe('https://example.test/two.png');
    expect(getArticlePreview(document, 'school', { mode: 'passage', value: 'Пифагора' }).preview).toMatchObject({ passage: 'Пифагора', image: undefined });
    expect(getArticlePreview(document, 'school', { mode: 'passage', value: 'Исчезнувший текст' }).preview.image).toBe('https://example.test/one.png');
  });
});

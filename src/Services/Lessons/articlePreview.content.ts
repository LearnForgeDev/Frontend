import type { ArticleCover, ArticleDocument, ArticlePreview } from './articlePreview.content.type';

export function isFileId(value: string) {
  return /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
}

function imageSource(src: string, school: string) {
  try {
    if (!src || src.length > 2048) {
      return undefined;
    }
    const url = src.startsWith('/api/ApiFiles/') ? new URL(src, 'https://local.invalid') : new URL(src);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
      return undefined;
    }
    if (url.pathname.toLowerCase().startsWith('/api/apifiles/')) {
      const match = /^\/api\/ApiFiles\/([^/]+)\/([^/]+)\/content$/i.exec(url.pathname);
      return match && match[1]?.toLowerCase() === school.toLowerCase() && match[2] && isFileId(match[2]) ? match[2].toLowerCase() : undefined;
    }
    return src;
  } catch {
    return undefined;
  }
}

export function clipPassage(text: string, length: number) {
  const end = /[\uD800-\uDBFF]/.test(text.charAt(length - 1)) ? length - 1 : length;
  return text.length > length ? text.slice(0, end).trimEnd() + '…' : text;
}

export function getArticlePreview(document: ArticleDocument, school: string, cover?: ArticleCover) {
  const seen = new Set<string>();
  const images: { src: string; image: string; name: string }[] = [];
  const passages: string[] = [];
  function visit(value: unknown): string {
    if (!value || typeof value !== 'object') {
      return '';
    }
    const node = value as Record<string, unknown>;
    if (node.type === 'image' && typeof node.src === 'string') {
      const image = imageSource(node.src, school);
      if (image && !seen.has(image)) {
        seen.add(image);
        images.push({ src: node.src, image, name: typeof node.altText === 'string' && node.altText !== 'Image' ? node.altText : '' });
      }
    }
    if (node.type === 'text' && typeof node.text === 'string') {
      return node.text;
    }
    if (node.type === 'linebreak') {
      return ' ';
    }
    return Array.isArray(node.children) ? node.children.map(visit).join('') : '';
  }
  for (const block of document.editorState.root.children) {
    const passage = visit(block).replace(/\s+/g, ' ').trim();
    if (passage) {
      passages.push(passage);
    }
  }
  const text = passages.join(' ');
  const passage = cover?.mode === 'passage' && cover.value && cover.value.length <= 240 && text.includes(cover.value) ? cover.value : undefined;
  const image = cover?.mode === 'upload' && isFileId(cover.value) ? cover.value
    : images.find(item => cover?.mode === 'image' && item.src === cover.value)?.image ?? images[0]?.image;
  const preview: ArticlePreview = { image: passage ? undefined : image, excerpt: clipPassage(text, 180), passage };
  return { preview, images, passages };
}

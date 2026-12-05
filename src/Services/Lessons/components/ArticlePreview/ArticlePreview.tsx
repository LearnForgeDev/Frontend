import { useState } from 'react';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import { useQuery } from '@tanstack/react-query';
import { lessonsEndpoints } from '@/Endpoints';
import { usePreviewMedia } from '@/Services/Schools/FilesPage/hooks/usePreviewMedia';
import { isFileId } from '../../articlePreview.content';
import type { ArticlePreviewProps } from './ArticlePreview.type';

function FileImage({ blob, failed }: { blob: Blob; failed: () => void }) {
  const { mediaRef } = usePreviewMedia<HTMLImageElement>(blob);
  return <img ref={mediaRef} onError={failed} alt="" />;
}

function CoverImage({ image, school, lessonId }: { image: string; school: string; lessonId: string }) {
  const internal = isFileId(image);
  const [failed, setFailed] = useState(false);
  const query = useQuery({
    queryKey: ['article-cover', school, lessonId, image],
    queryFn: ({ signal }) => lessonsEndpoints.getCover(school, lessonId, image, signal),
    enabled: internal && Boolean(school),
    staleTime: 120_000,
    retry: false,
  });
  if (failed || (internal && !query.data)) {
    return null;
  }
  return internal && query.data ? <FileImage blob={query.data} failed={() => setFailed(true)} />
    : <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

export default function ArticlePreview({ title, school, lessonId, preview, actions }: ArticlePreviewProps) {
  const quote = preview?.passage || preview?.excerpt;
  return <div className="article-preview">
    <div className="article-preview-cover" aria-hidden={!preview?.passage}>
      {quote ? <span>{'«' + quote + '»'}</span> : <ArticleOutlinedIcon sx={{ fontSize: 44, opacity: .6 }} />}
      {preview?.image && <CoverImage key={school + ':' + preview.image} image={preview.image} school={school} lessonId={lessonId} />}
    </div>
    <div className="article-preview-body">
      <div className="article-preview-heading"><h3>{title}</h3>{actions}</div>
      {preview?.excerpt && <p>{preview.excerpt}</p>}
    </div>
  </div>;
}

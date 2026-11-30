import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, FormControl, FormLabel, Radio, FormControlLabel, RadioGroup } from '@mui/material';
import { lessonsEndpoints } from '@/Endpoints';
import { clipPassage, getArticlePreview } from '../../articlePreview.content';
import ArticlePreview from '../ArticlePreview/ArticlePreview';
import type { ArticlePreviewPanelProps } from './ArticlePreviewPanel.type';

export default function ArticlePreviewPanel({ title, school, lessonId, document: article, disabled, onChoose, onUploadPending }: ArticlePreviewPanelProps) {
  const { card } = article;
  const { preview, images, passages } = useMemo(() => getArticlePreview(article, school, card), [article, school, card]);
  const [picker, setPicker] = useState<'image' | 'passage'>();
  const [uploadMode, setUploadMode] = useState(card?.mode === 'upload');
  const [error, setError] = useState('');
  const [selection, setSelection] = useState('');
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    const trackSelection = () => {
      const current = window.getSelection();
      if (current && !current.isCollapsed && current.anchorNode?.parentElement?.closest('[data-testid="lesson-editor"]') && current.focusNode?.parentElement?.closest('[data-testid="lesson-editor"]')) {
        setSelection(current.toString().replace(/\s+/g, ' ').trim().slice(0, 240));
      }
    };
    document.addEventListener('selectionchange', trackSelection);
    return () => {
      active.current = false;
      document.removeEventListener('selectionchange', trackSelection);
    };
  }, []);
  const upload = async (file?: File) => {
    if (!file) {
      return;
    }
    setError('');
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Выберите изображение JPEG, PNG, GIF или WebP размером до 10 МБ.');
      return;
    }
    onUploadPending(true);
    try {
      const uploaded = await lessonsEndpoints.uploadCover(school, lessonId, file);
      if (active.current) {
        onChoose({ mode: 'upload', value: uploaded.publicId });
      }
    } catch {
      if (active.current) {
        setError('Не удалось загрузить обложку. Попробуйте ещё раз.');
      }
    } finally {
      if (active.current) {
        onUploadPending(false);
      }
    }
  };
  const selectedPassage = selection && passages.join(' ').includes(selection) ? [selection] : [];
  const quotes = [...new Set([...selectedPassage, ...passages.map(text => text.slice(0, 240))])];
  return <aside className="article-preview-panel" aria-label="Карточка статьи">
    <h2>Карточка статьи</h2>
    <div className="article-preview-example"><ArticlePreview title={title} school={school} lessonId={lessonId} preview={preview} /></div>
    <FormControl disabled={disabled}>
      <FormLabel id="cover-source">Источник обложки</FormLabel>
      <RadioGroup row aria-labelledby="cover-source" value={uploadMode ? 'upload' : 'article'} onChange={(_, value) => {
        setUploadMode(value === 'upload');
        setPicker(undefined);
        setError('');
        if (value === 'article') {
          onChoose(undefined);
        }
      }}>
        <FormControlLabel value="article" control={<Radio size="small" />} label="Из статьи" />
        <FormControlLabel value="upload" control={<Radio size="small" />} label="Загрузить" />
      </RadioGroup>
    </FormControl>
    {uploadMode ? <Button component="label" variant="outlined" disabled={disabled}>Загрузить изображение
      <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" hidden disabled={disabled} onChange={event => {
        void upload(event.target.files?.[0]);
        event.target.value = '';
      }} />
    </Button> : <div className="article-cover-actions">
      <Button variant="outlined" disabled={disabled || !images.length} onClick={() => setPicker('image')}>Выбрать изображение</Button>
      <Button variant="outlined" disabled={disabled || !quotes.length} onClick={() => setPicker('passage')}>Выбрать фрагмент</Button>
    </div>}
    {picker && !uploadMode && <label className="article-cover-picker">{picker === 'image' ? 'Изображение из статьи' : 'Фрагмент статьи'}
      <select disabled={disabled} value={card?.mode === picker ? card.value : ''} onChange={event => {
        if (event.target.value) {
          onChoose({ mode: picker, value: event.target.value });
          setPicker(undefined);
        }
      }}>
        <option value="">Выберите из списка</option>
        {picker === 'image' ? images.map((image, index) => <option key={image.src} value={image.src}>{image.name || 'Изображение ' + (index + 1)}</option>)
          : quotes.map(text => <option key={text} value={text}>{clipPassage(text, 80)}</option>)}
      </select>
    </label>}
    {card && <Button disabled={disabled} size="small" onClick={() => {
      onChoose(undefined);
      setUploadMode(false);
      setPicker(undefined);
    }}>Подобрать автоматически</Button>}
    {error && <Alert severity="error">{error}</Alert>}
  </aside>;
}

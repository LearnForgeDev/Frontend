import { useEffect, useId, useRef, useState } from 'react';
import { Box, Button, IconButton, Stack, TextField, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import { boundRectangle, imagePoint, imageRectangle } from './ImageAnnotations.utils';
import type { ImageAnnotationsProps, ImagePoint, ImagePointerEvent, ImageRectangle } from './ImageAnnotations.type';

const MIN_DRAG_PX = 6;

function isDrag(origin: ImagePoint, event: ImagePointerEvent) {
  return Math.hypot(event.clientX - origin.x, event.clientY - origin.y) >= MIN_DRAG_PX;
}

export default function ImageAnnotations({ src, alt, filePublicId, annotations, onChange, readOnly = false }: ImageAnnotationsProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rectangle, setRectangle] = useState<ImageRectangle | null>(null);
  const start = useRef<{ point: ImagePoint; client: ImagePoint; pointerId: number } | null>(null);
  const commentInput = useRef<HTMLTextAreaElement>(null);
  const focusComment = useRef(false);
  const baseId = useId();
  const editable = !readOnly && Boolean(onChange);
  const visible = annotations.filter(annotation => annotation.filePublicId === filePublicId);
  const selected = visible.find(annotation => annotation.publicId === selectedId);

  useEffect(() => {
    if (focusComment.current && commentInput.current) {
      commentInput.current.focus();
      focusComment.current = false;
    }
  }, [selectedId]);

  function updateSelected(patch: Partial<ImageRectangle> & { text?: string }) {
    if (!selected || !editable) {
      return;
    }
    const geometry = boundRectangle({ ...selected, ...patch });
    onChange?.(annotations.map(annotation => annotation.publicId === selected.publicId ? { ...annotation, ...patch, ...geometry } : annotation));
  }

  function addRegion(geometry: ImageRectangle) {
    const publicId = crypto.randomUUID();
    focusComment.current = true;
    onChange?.([...annotations, { publicId, filePublicId, ...geometry, text: '' }]);
    setSelectedId(publicId);
  }

  function point(event: ImagePointerEvent) {
    return imagePoint({ x: event.clientX, y: event.clientY }, event.currentTarget.getBoundingClientRect());
  }

  function pointerDown(event: ImagePointerEvent) {
    if (!editable || event.button !== 0 || event.isPrimary === false || start.current) {
      return;
    }
    if (event.target instanceof HTMLImageElement || event.target === event.currentTarget) {
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    start.current = { point: point(event), client: { x: event.clientX, y: event.clientY }, pointerId: event.pointerId };
  }

  function pointerMove(event: ImagePointerEvent) {
    if (!editable || !start.current || start.current.pointerId !== event.pointerId) {
      return;
    }
    if (!isDrag(start.current.client, event)) {
      setRectangle(null);
      return;
    }
    if (!event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    setRectangle(imageRectangle(start.current.point, point(event)));
  }

  function pointerUp(event: ImagePointerEvent) {
    const origin = start.current;
    if (!origin || origin.pointerId !== event.pointerId) {
      return;
    }
    cancelDrawing();
    if (editable && isDrag(origin.client, event)) {
      addRegion(imageRectangle(origin.point, point(event)));
    }
  }

  function cancelDrawing() {
    start.current = null;
    setRectangle(null);
  }

  function pointerAbort(event: ImagePointerEvent) {
    if (start.current && start.current.pointerId === event.pointerId) {
      cancelDrawing();
    }
  }

  return <Stack spacing={1.5}>
    {editable && <Typography variant="body2" color="text.secondary" id={`${baseId}-instructions`}>
      Выделите область прямо на фото. С клавиатуры нажмите Enter или пробел.
    </Typography>}
    <Box
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerCancel={pointerAbort}
      onPointerLeave={event => {
        if (!event.currentTarget.hasPointerCapture?.(event.pointerId)) {
          pointerAbort(event);
        }
      }}
      onLostPointerCapture={event => {
        if (event.target === event.currentTarget) {
          pointerAbort(event);
        }
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && start.current) {
          event.preventDefault();
          cancelDrawing();
        }
        if (editable && !start.current && !event.repeat && event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          addRegion({ x: 0.1, y: 0.1, width: 0.25, height: 0.15 });
        }
      }}
      role={editable ? 'group' : undefined}
      aria-label={editable ? `Разметка фото ${alt}` : undefined}
      tabIndex={editable ? 0 : undefined}
      aria-describedby={editable ? `${baseId}-instructions` : undefined}
      sx={{ position: 'relative', alignSelf: 'flex-start', display: 'inline-block', maxWidth: '100%', lineHeight: 0, touchAction: editable ? 'none' : 'auto', cursor: editable ? 'crosshair' : 'auto', userSelect: editable ? 'none' : undefined, '&:focus-visible': { outline: '3px solid', outlineColor: 'primary.main', outlineOffset: 2 } }}
    >
      <Box component="img" src={src} alt={alt} draggable={false} sx={{ display: 'block', maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain' }} />
      {visible.map((annotation, index) => <Box
        component="button"
        type="button"
        key={annotation.publicId}
        aria-label={`Область ${index + 1}: ${annotation.text || 'без комментария'}`}
        aria-pressed={selectedId === annotation.publicId}
        aria-controls={`${baseId}-comment-${index}`}
        onFocus={() => setSelectedId(annotation.publicId)}
        onClick={() => setSelectedId(annotation.publicId)}
        sx={{ position: 'absolute', left: `${annotation.x * 100}%`, top: `${annotation.y * 100}%`, width: `${annotation.width * 100}%`, height: `${annotation.height * 100}%`, padding: 0, border: '2px solid', borderColor: selectedId === annotation.publicId ? 'secondary.main' : 'primary.main', borderRadius: 0.5, backgroundColor: selectedId === annotation.publicId ? 'rgba(16, 100, 210, 0.16)' : 'transparent', cursor: 'pointer', '&:focus-visible': { outline: '3px solid', outlineColor: 'secondary.main', outlineOffset: 2 } }}
      >
        <Box component="span" sx={{ position: 'absolute', top: -1, left: -1, bgcolor: 'primary.main', color: 'primary.contrastText', minWidth: 22, height: 22, display: 'grid', placeItems: 'center', borderRadius: '0 0 4px 0', lineHeight: 1, fontWeight: 700 }}>{index + 1}</Box>
      </Box>)}
      {editable && rectangle && <Box sx={{ pointerEvents: 'none', position: 'absolute', left: `${rectangle.x * 100}%`, top: `${rectangle.y * 100}%`, width: `${rectangle.width * 100}%`, height: `${rectangle.height * 100}%`, border: '2px dashed', borderColor: 'primary.main' }} />}
    </Box>
    {visible.length > 0 && <Stack component="ol" spacing={1} sx={{ m: 0, pl: 3 }} aria-label="Комментарии к областям">
      {visible.map((annotation, index) => <Box component="li" key={annotation.publicId}>
        <Button id={`${baseId}-comment-${index}`} size="small" sx={{ textAlign: 'left', justifyContent: 'flex-start', overflowWrap: 'anywhere' }} onClick={() => setSelectedId(annotation.publicId)} aria-pressed={selectedId === annotation.publicId}>
          {annotation.text || 'Добавьте комментарий'}
        </Button>
      </Box>)}
    </Stack>}
    {editable && selected && <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <TextField inputRef={commentInput} fullWidth multiline minRows={2} label="Комментарий к области" value={selected.text} onChange={event => updateSelected({ text: event.target.value })} helperText="К каждой отметке нужен комментарий." />
        <IconButton aria-label="Удалить область" onClick={() => {
          onChange?.(annotations.filter(annotation => annotation.publicId !== selected.publicId));
          setSelectedId(null);
        }}><DeleteOutlineIcon /></IconButton>
      </Stack>
      <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
        {(['x', 'y', 'width', 'height'] satisfies (keyof ImageRectangle)[]).map((field, index) => <TextField
          key={field}
          size="small"
          type="number"
          label={['Слева, %', 'Сверху, %', 'Ширина, %', 'Высота, %'][index]}
          value={Math.round(selected[field] * 100)}
          slotProps={{ htmlInput: { min: field === 'width' || field === 'height' ? 1 : 0, max: 100, step: 1 } }}
          sx={{ width: 120 }}
          onChange={event => {
            const value = Number(event.target.value);
            if (Number.isFinite(value)) {
              updateSelected({ [field]: value / 100 });
            }
          }}
        />)}
      </Stack>
    </Stack>}
  </Stack>;
}

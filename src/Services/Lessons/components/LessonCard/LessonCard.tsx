import type { LessonCardProps } from './LessonCard.type';
export type { LessonCardProps } from './LessonCard.type';
import type { MouseEvent, KeyboardEvent } from 'react';
import { useState } from 'react';
import { Card, IconButton, type SxProps, type Theme } from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import ArticlePreview from '../ArticlePreview/ArticlePreview';

import ContextMenu from '@/Services/Lessons/components/ContextMenu/ContextMenu';
import { styles } from './LessonCard.styles';

export default function LessonCard({
  lesson,
  schoolPublicId,
  selected,
  onClick,
  onOpen,
  onRename,
  onMove,
  onDelete,
  canManage = false,
}: LessonCardProps) {
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);

  const handleKebabClick = (e: MouseEvent) => {
    e.stopPropagation();
    setMenuAnchor(e.currentTarget as HTMLElement);
  };

  const handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    setMenuAnchor(e.currentTarget as HTMLElement);
  };

  const handleCloseMenu = () => {
    setMenuAnchor(null);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onOpen();
    }
  };

  const cardStyle = selected
    ? ({ ...styles.card, ...styles.cardSelected } as SxProps<Theme>)
    : styles.card;

  return (
    <>
      <Card
        role="button"
        tabIndex={0}
        aria-label={`Статья: ${lesson.title}`}
        sx={cardStyle}
        data-testid={`lesson-${lesson.id}`}
        onClick={onClick}
        onDoubleClick={onOpen}
        onContextMenu={canManage ? handleContextMenu : undefined}
        onKeyDown={handleKeyDown}
      >
        <ArticlePreview title={lesson.title} lessonId={lesson.id} school={schoolPublicId ?? ''} preview={lesson.preview ?? { excerpt: lesson.description ?? '' }} actions={canManage && (
          <IconButton aria-label="Опции статьи" size="small" data-testid="lesson-options" onClick={handleKebabClick}>
            <MoreVertIcon fontSize="small" />
          </IconButton>
        )} />
      </Card>

      {canManage && (
        <ContextMenu
          anchorEl={menuAnchor}
          onClose={handleCloseMenu}
          onOpen={onOpen}
          onRename={onRename}
          onMove={onMove}
          onDelete={onDelete}
        />
      )}
    </>
  );
}

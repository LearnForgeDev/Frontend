import { alpha, Box } from '@mui/material';
import type { HomeworkArtProps } from './HomeworkArt.type';

const topics = [
  { pattern: /парабол|квадратн[а-я]+\s+(уравнени|функци)/i, image: 'parabola', tile: '#e5eeff', grid: '#4c74e6' },
  { pattern: /треугольник|(объ[её]м|высота|сечение)\s+(правильной\s+)?пирамиды/i, image: 'pyramid', tile: '#ffeed9', grid: '#de9134' },
  { pattern: /вероятност|комбинаторик|независимые события/i, image: 'dice', tile: '#dcf4eb', grid: '#169479' },
  { pattern: /тригонометр|синус(?!ит)|тангенс|окружность и углы/i, image: 'wave', tile: '#f0e8ff', grid: '#935ae6' },
  { pattern: /процент|кругов[а-я]+\s+диаграмм/i, image: 'pie', tile: '#ffe6ec', grid: '#d74d7b' },
  { pattern: /многогранник|параллелепипед|векторы в пространстве|(объ[её]м|сечение)\s+куба/i, image: 'cube', tile: '#dbf3fb', grid: '#2f87c0' },
];
const notebook = { image: 'notebook', tile: '#e5eeff', grid: '#4c74e6' };

export function HomeworkArt({ title, cover = false }: HomeworkArtProps) {
  const { image, tile, grid } = topics.find(topic => topic.pattern.test(title)) ?? notebook;
  const line = alpha(grid, cover ? 0.13 : 0.09);
  const size = { xs: 48, sm: 58 };

  return <Box aria-hidden="true" sx={{
    display: 'flex',
    alignItems: 'center',
    justifyContent: cover ? 'flex-end' : 'center',
    position: 'relative',
    overflow: 'hidden',
    flexShrink: 0,
    boxSizing: 'border-box',
    width: cover ? '100%' : size,
    height: cover ? 118 : size,
    borderRadius: cover ? 0 : { xs: '11px', sm: '13px' },
    paddingRight: cover ? 'clamp(8px, 5%, 24px)' : 0,
    backgroundColor: tile,
    backgroundImage: `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(${line} 1px, transparent 1px)`,
    backgroundSize: cover ? '20px 20px' : '12px 12px',
    backgroundPosition: 'center',
    '&::before': cover ? {
      content: '""',
      position: 'absolute',
      top: -104,
      right: -20,
      width: 232,
      height: 232,
      borderRadius: '50%',
      border: `1px solid ${grid}`,
      opacity: 0.2,
      boxShadow: `0 0 0 15px ${tile}, 0 0 0 16px ${grid}, 0 0 0 31px ${tile}, 0 0 0 32px ${grid}`,
    } : undefined,
    '& img': cover ? { width: 'min(112px, 38%)', transform: 'rotate(-7deg)' } : { width: '92%' },
  }}>
    <img src={`/homework/${image}.svg`} alt="" loading="lazy" />
  </Box>;
}

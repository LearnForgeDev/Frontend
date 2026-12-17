import { useId } from 'react';
import type { CourseCardProps } from './CourseCard.type';
import { Box, ButtonBase, LinearProgress, Typography } from '@mui/material';
import { ChevronRight, MenuBookOutlined } from '@mui/icons-material';

import { formatBlockCount, getCourseProgressLabel } from '../../utils/courseFormatting';
import { styles } from './CourseCard.styles';

export default function CourseCard({ course, onOpen }: CourseCardProps) {
  const id = useId();
  const descriptionId = `${id}-description`;
  const programId = `${id}-program`;
  return (
    <Box component="li" sx={styles.item}>
      <ButtonBase
        onClick={onOpen}
        sx={styles.action}
        aria-label={`Открыть курс «${course.title}»`}
        aria-describedby={course.description ? `${descriptionId} ${programId}` : programId}
      >
        <Box component="span" sx={styles.icon}><MenuBookOutlined fontSize="small" /></Box>
        <Box component="span" sx={styles.details}>
          <Typography component="span" sx={styles.title}>{course.title}</Typography>
          {course.description && <Typography id={descriptionId} component="span" variant="body2" sx={styles.description}>{course.description}</Typography>}
        </Box>
        <Box id={programId} component="span" sx={styles.program}>
          <Typography component="span" variant="body2" sx={styles.count}>{formatBlockCount(course.itemCount)}</Typography>
          {course.completedLessonCount !== null && <>
            <Typography component="span" variant="caption">{getCourseProgressLabel(course)}</Typography>
            <LinearProgress variant="determinate" value={course.progressPercent ?? 0} sx={styles.progressBar} aria-label="Прогресс курса" />
          </>}
        </Box>
        <ChevronRight sx={styles.chevron} />
      </ButtonBase>
    </Box>
  );
}

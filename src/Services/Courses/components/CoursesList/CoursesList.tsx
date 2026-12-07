import type { CoursesListProps } from './CoursesList.type';
import { Box } from '@mui/material';

import CourseCard from '../CourseCard/CourseCard';
import { styles } from './CoursesList.styles';

export default function CoursesList({ courses, onOpenCourse }: CoursesListProps) {
  return (
    <Box sx={styles.library}>
      <Box sx={styles.header} aria-hidden="true">
        <Box component="span" sx={styles.courseColumn}>Курс</Box>
        <span>Программа</span>
      </Box>
      <Box component="ul" role="list" aria-label="Курсы школы" sx={styles.list}>
        {courses.map(course => <CourseCard key={course.publicId} course={course} onOpen={() => onOpenCourse(course.publicId)} />)}
      </Box>
    </Box>
  );
}

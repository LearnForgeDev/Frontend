import type { CourseResourceOption } from '../../Courses.type';

export interface CourseProgramPickerProps {
  resources: CourseResourceOption[];
  disabled: boolean;
  onAdd: (input: CourseResourceOption['reference']) => void;
  onClose: () => void;
  onCreateArticle?: () => void;
  isCreatingArticle?: boolean;
}

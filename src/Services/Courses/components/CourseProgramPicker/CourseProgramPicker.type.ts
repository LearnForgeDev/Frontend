import type { CourseResourceActions, CourseResourceOption } from '../../Courses.type';

export interface CourseProgramPickerProps extends CourseResourceActions {
  resources: CourseResourceOption[];
  disabled: boolean;
  onAdd: (input: CourseResourceOption['reference']) => void;
  onClose: () => void;
}

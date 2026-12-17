import type { CourseBlock, CourseResourceActions, CourseResourceOption } from '../../Courses.type';

export interface CourseProgramBuilderProps extends CourseResourceActions {
  blocks: CourseBlock[];
  resources: CourseResourceOption[];
  disabled: boolean;
  onChange: (blocks: CourseBlock[]) => void;
}

export interface CourseBlockFieldsProps {
  input: CourseResourceOption['reference'];
  disabled: boolean;
  onChange: (input: CourseResourceOption['reference']) => void;
}

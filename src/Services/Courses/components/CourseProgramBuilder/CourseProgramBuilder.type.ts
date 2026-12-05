import type { CourseBlock, CourseResourceOption } from '../../Courses.type';

export interface CourseProgramBuilderProps {
  blocks: CourseBlock[];
  resources: CourseResourceOption[];
  disabled: boolean;
  onChange: (blocks: CourseBlock[]) => void;
  onCreateArticle?: () => void;
  isCreatingArticle?: boolean;
}

export interface CourseBlockFieldsProps {
  input: CourseResourceOption['reference'];
  disabled: boolean;
  onChange: (input: CourseResourceOption['reference']) => void;
}

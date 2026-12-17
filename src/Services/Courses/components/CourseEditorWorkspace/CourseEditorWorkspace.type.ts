import type { CourseDetail } from '../../Courses.type';

export interface CourseEditorWorkspaceProps {
  schoolPublicId: string;
  course?: CourseDetail;
  onClose: () => void;
  onSaved: (course: CourseDetail) => void;
}

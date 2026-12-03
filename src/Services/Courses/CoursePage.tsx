import { useSchoolId } from '@/Services/Schools/hooks/useSchoolId';
import { useParams } from 'react-router-dom';
import CourseWorkspace from './components/CourseWorkspace/CourseWorkspace';

export default function CoursePage() {
  const schoolPublicId = useSchoolId();
  const { coursePublicId = '' } = useParams();
  return <CourseWorkspace key={`${schoolPublicId}/${coursePublicId}`} schoolPublicId={schoolPublicId} coursePublicId={coursePublicId} />;
}

import { useSchoolId } from '@/Services/Schools/hooks/useSchoolId';
import CoursesWorkspace from './components/CoursesWorkspace/CoursesWorkspace';

export default function CoursesPage() {
  const schoolPublicId = useSchoolId();
  return <CoursesWorkspace key={schoolPublicId} schoolPublicId={schoolPublicId} />;
}

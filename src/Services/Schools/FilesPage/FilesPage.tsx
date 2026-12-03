import { useSchoolId } from '@/Services/Schools/hooks/useSchoolId';
import FilesWorkspace from './components/FilesWorkspace';

export default function FilesPage() {
  const schoolPublicId = useSchoolId();
  return <FilesWorkspace key={schoolPublicId} schoolPublicId={schoolPublicId} />;
}

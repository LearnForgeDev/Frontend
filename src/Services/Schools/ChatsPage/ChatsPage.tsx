import { useSchoolId } from '@/Services/Schools/hooks/useSchoolId';
import ChatsWorkspace from './components/ChatsWorkspace/ChatsWorkspace';

export default function ChatsPage() {
  const schoolPublicId = useSchoolId();
  return <ChatsWorkspace key={schoolPublicId} schoolPublicId={schoolPublicId} />;
}

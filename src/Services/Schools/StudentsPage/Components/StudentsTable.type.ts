import type { ManagedStudentGroup } from '@/Endpoints/students/students.contract.type';
import type { useStudentGroups } from '../../hooks/useStudentGroups';

export type StudentsTableProps = {
  schoolPublicId: string;
  search?: string;
  filters?: string[];
  groups?: ManagedStudentGroup[];
  onToggleMembership?: ReturnType<typeof useStudentGroups>['toggleMembership'];
  isGroupWriting?: boolean;
  onGroupMenuRemoved: () => void;
  onOpenChat: (studentPublicId: string) => void;
};

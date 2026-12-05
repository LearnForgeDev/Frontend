import type { ReactNode } from 'react';
import type { ManagedStudentGroup } from '@/Endpoints/students/students.contract.type';

export type StudentGroupMenuProps = {
  studentName: string;
  groups: ManagedStudentGroup[];
  assigned: ManagedStudentGroup[];
  isWriting: boolean;
  onToggle: (group: ManagedStudentGroup) => Promise<boolean>;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

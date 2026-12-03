import type { ManagedStudentGroup } from '@/Endpoints/students/students.contract.type';

export interface RosterGroupFilterProps {
  groups?: ManagedStudentGroup[];
  selected: string[];
  onChange: (selection: string[]) => void;
  onManage: () => void;
}

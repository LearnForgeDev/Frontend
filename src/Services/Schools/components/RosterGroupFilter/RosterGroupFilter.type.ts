import type { useStudentGroups } from '../../hooks/useStudentGroups';

export interface RosterGroupFilterProps {
  directory: ReturnType<typeof useStudentGroups>;
  selected: string[];
  onChange: (selection: string[]) => void;
  onManage?: () => void;
}

import type { ManagedStudentGroup } from '@/Endpoints/students/students.contract.type';

export type StudentGroupChange =
  | { kind: 'create'; group: ManagedStudentGroup }
  | { kind: 'edit'; group: ManagedStudentGroup; original: ManagedStudentGroup };
